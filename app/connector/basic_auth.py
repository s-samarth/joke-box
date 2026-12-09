"""Clients that sign in to /token and /revoke with HTTP Basic only.

A client registered for client_secret_basic may send its id only in the Authorization header
(RFC 6749 section 2.3.1), and Gemini's web app does. The MCP SDK reads client_id from the form
body alone, so it answered "Missing client_id" and Gemini said "Account linking is required".
This copies the id from the header into the body when the body has none. The SDK still checks
the secret in the header against the stored one, so nothing is trusted that wasn't before.
"""

import base64
import binascii
from urllib.parse import parse_qsl, unquote, urlencode

from starlette.responses import Response
from starlette.types import ASGIApp, Message, Receive, Scope, Send

FORM = b"application/x-www-form-urlencoded"
# A token request is a few hundred bytes.
MAX_BODY = 64 * 1024


def basic_client_id(scope: Scope) -> str | None:
    """The client id in an Authorization: Basic header, or None if there isn't a usable one."""
    headers = dict(scope.get("headers") or [])
    auth = headers.get(b"authorization", b"").decode("latin-1")
    if auth[:6].lower() != "basic ":
        return None
    try:
        decoded = base64.b64decode(auth[6:].strip(), validate=True).decode()
    except (binascii.Error, UnicodeDecodeError):
        return None
    client_id, sep, _ = decoded.partition(":")
    return unquote(client_id) if sep and client_id else None


def with_client_id(body: bytes, client_id: str) -> bytes:
    """The form body, with client_id added if it has none."""
    fields = parse_qsl(body.decode("latin-1"), keep_blank_values=True)
    if any(key == "client_id" and value for key, value in fields):
        return body
    return urlencode([*fields, ("client_id", client_id)]).encode()


async def read_body(receive: Receive) -> bytes | None:
    """The whole request body, or None if it runs past MAX_BODY."""
    body = b""
    while True:
        message = await receive()
        body += bytes(message.get("body", b""))
        if len(body) > MAX_BODY:
            return None
        if not message.get("more_body", False):
            return body


def accept_basic_client_id(app: ASGIApp) -> ASGIApp:
    """Wraps an OAuth endpoint so a Basic-only client id reaches the SDK in the form body."""

    async def wrapped(scope: Scope, receive: Receive, send: Send) -> None:
        client_id = basic_client_id(scope) if scope["type"] == "http" else None
        content_type = dict(scope.get("headers") or []).get(b"content-type", b"")
        if client_id is None or not content_type.startswith(FORM):
            await app(scope, receive, send)
            return
        body = await read_body(receive)
        if body is None:
            await Response("Request body too large", status_code=413)(scope, receive, send)
            return
        body = with_client_id(body, client_id)
        headers = [(k, v) for k, v in scope["headers"] if k != b"content-length"]
        headers.append((b"content-length", str(len(body)).encode()))
        sent = False

        async def replay() -> Message:
            nonlocal sent
            if sent:
                return await receive()
            sent = True
            return {"type": "http.request", "body": body, "more_body": False}

        await app({**scope, "headers": headers}, replay, send)

    return wrapped

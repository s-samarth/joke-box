"""Asking /authorize for more than a client registered for.

Gemini's web app registers without a scope (so it gets the default, read) and then asks
/authorize for every scope the metadata lists, "read shows". The MCP SDK refuses the whole
request with invalid_scope, so Gemini never reached the consent page and said "Account linking
is required". RFC 6749 section 3.3 lets the server grant less than asked: this drops the scopes
the client didn't register for, so Gemini signs in with read only. Logging shows stays with
set-review, which registers for it.
"""

from urllib.parse import parse_qsl, urlencode

from starlette.types import ASGIApp, Receive, Scope, Send

from app.connector.oauth import Provider


def fitted(requested: str, registered: str | None) -> str:
    """The requested scopes the client registered for, or all it registered if none are."""
    allowed = (registered or "").split()
    kept = [s for s in requested.split() if s in allowed]
    return " ".join(kept) if kept else " ".join(allowed)


def fit_requested_scope(app: ASGIApp, provider: Provider) -> ASGIApp:
    """Wraps GET /authorize so a scope beyond the client's registration is narrowed, not refused."""

    async def wrapped(scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["method"] != "GET":
            await app(scope, receive, send)
            return
        params = parse_qsl(scope.get("query_string", b"").decode(), keep_blank_values=True)
        query = dict(params)
        requested, client_id = query.get("scope"), query.get("client_id")
        client = await provider.get_client(client_id) if requested and client_id else None
        if client is None or requested is None or client.scope is None:
            await app(scope, receive, send)
            return
        narrowed = fitted(requested, client.scope)
        if narrowed == requested:
            await app(scope, receive, send)
            return
        params = [(k, narrowed if k == "scope" else v) for k, v in params]
        await app({**scope, "query_string": urlencode(params).encode()}, receive, send)

    return wrapped

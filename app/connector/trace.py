"""TEMPORARY: one log line per connector request, to see where Gemini's sign-in stops.
Logs shapes and errors only: no secrets, codes, tokens, verifiers or state. Remove once Gemini
connects (see docs/api.md)."""

import json
from urllib.parse import parse_qsl, urlparse

from starlette.types import ASGIApp, Message, Receive, Scope, Send

SHOWN = {
    "grant_type", "redirect_uri", "scope", "resource", "response_type",
    "code_challenge_method", "token_endpoint_auth_method", "redirect_uris", "grant_types",
    "response_types", "client_name", "decision",
}  # fmt: skip
PRESENT = {"client_id", "client_secret", "code", "code_verifier", "refresh_token", "state"}


def fields(pairs: list[tuple[str, object]]) -> dict[str, object]:
    """Values worth seeing, and only whether the private ones were sent."""
    out: dict[str, object] = {}
    for key, value in pairs:
        if key in SHOWN:
            out[key] = value
        elif key in PRESENT:
            out[key] = "<sent>" if value else "<empty>"
        else:
            out[key] = "<other>"
    return out


def body_fields(body: bytes, content_type: str) -> dict[str, object]:
    try:
        if "json" in content_type:
            data = json.loads(body or b"{}")
            return fields(list(data.items())) if isinstance(data, dict) else {"json": "<not obj>"}
        return fields(list(parse_qsl(body.decode("latin-1"), keep_blank_values=True)))
    except (ValueError, UnicodeDecodeError):
        return {"body": "<unreadable>"}


def traced(app: ASGIApp) -> ASGIApp:
    async def wrapped(scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await app(scope, receive, send)
            return
        headers = {k.decode("latin-1"): v.decode("latin-1") for k, v in scope["headers"]}
        chunks: list[bytes] = []
        out: dict[str, object] = {"status": None}

        async def recv() -> Message:
            message = await receive()
            if message["type"] == "http.request" and sum(map(len, chunks)) < 16384:
                chunks.append(message.get("body", b""))
            return message

        async def snd(message: Message) -> None:
            if message["type"] == "http.response.start":
                out["status"] = message["status"]
                for k, v in message.get("headers", []):
                    if k.lower() == b"location":
                        loc = urlparse(v.decode("latin-1"))
                        query = parse_qsl(loc.query)
                        out["location"] = f"{loc.netloc}{loc.path}"
                        out["location_query"] = {
                            k2: (v2 if k2 in ("error", "error_description", "iss") else "<sent>")
                            for k2, v2 in query
                        }
                    if k.lower() == b"www-authenticate":
                        out["www_authenticate"] = v.decode("latin-1")[:200]
            elif message["type"] == "http.response.body" and int(str(out["status"] or 0)) >= 400:
                out.setdefault("error_body", message.get("body", b"")[:300].decode("latin-1"))
            await send(message)

        try:
            await app(scope, recv, snd)
        finally:
            path = scope["path"]
            line: dict[str, object] = {
                "method": scope["method"],
                "path": path,
                "ua": headers.get("user-agent", "")[:80],
                "auth": headers.get("authorization", "").split(" ")[0],
                "query": fields(parse_qsl(scope.get("query_string", b"").decode("latin-1"))),
                **out,
            }
            if path != "/mcp" and chunks:
                line["body"] = body_fields(b"".join(chunks), headers.get("content-type", ""))
            print("CONNECTOR-TRACE " + json.dumps(line, default=str), flush=True)

    return wrapped

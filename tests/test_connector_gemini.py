"""Gemini's web app, step by step as it was seen signing in on 2026-12-09: it registers six
callbacks with no scope, then asks /authorize for "read shows". It must reach the consent
page and come away able to read, but never to log shows. Everything here is made up."""

import secrets
from urllib.parse import parse_qs, urlparse

from fastapi.testclient import TestClient

from app.connector.scope_fit import fitted
from app.main import app
from tests.conftest import signed_in
from tests.connector_auth import challenge_for, hidden, rpc

ID = "user_bound_custom-mcp-fake123"
CALLBACKS = [
    f"https://oauth-redirect{env}.googleusercontent.com/{kind}/{ID}"
    for kind in ("r", "a")
    for env in ("-sandbox", "-test", "")
]
CALLBACK = CALLBACKS[2]


def test_gemini_signs_in_with_read_only() -> None:
    browser = signed_in("dev@example.com")
    registration = {
        "client_name": "Google",
        "redirect_uris": CALLBACKS,
        "response_types": ["code"],
        "grant_types": ["authorization_code", "refresh_token"],
        "token_endpoint_auth_method": "client_secret_post",
    }
    client = browser.post("/register", json=registration).json()
    verifier = secrets.token_urlsafe(48)
    params = {
        "response_type": "code",
        "client_id": client["client_id"],
        "redirect_uri": CALLBACK,
        "scope": "read shows",
        "resource": "https://jokebox.example/mcp",
        "code_challenge": challenge_for(verifier),
        "code_challenge_method": "S256",
        "state": "fake-state",
    }
    consent = browser.get("/authorize", params=params, follow_redirects=False)
    assert "/oauth/consent" in consent.headers["location"], consent.headers["location"]
    html = browser.get(consent.headers["location"]).text
    form = {"request": hidden(html, "request"), "check": hidden(html, "check"), "decision": "allow"}
    back = browser.post("/oauth/consent", data=form, follow_redirects=False).headers["location"]
    assert back.startswith(CALLBACK + "?")
    swap = {
        "grant_type": "authorization_code",
        "code": parse_qs(urlparse(back).query)["code"][0],
        "redirect_uri": CALLBACK,
        "client_id": client["client_id"],
        "client_secret": client["client_secret"],
        "code_verifier": verifier,
    }
    tokens = browser.post("/token", data=swap)
    assert tokens.status_code == 200, tokens.text
    assert tokens.json()["scope"] == "read"
    with TestClient(app) as mcp:
        assert rpc(mcp, tokens.json()["access_token"], "tools/list").status_code == 200


def test_scopes_are_narrowed_to_the_registration() -> None:
    assert fitted("read shows", "read") == "read"
    assert fitted("read shows", "read shows") == "read shows"
    assert fitted("shows", "read") == "read"
    assert fitted("read", "read shows") == "read"

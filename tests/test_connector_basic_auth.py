"""Gemini's web app registers for client_secret_basic and sends its client id only in the
Authorization header at /token. It must still get tokens, refresh them and read.
Everything here is made up."""

import base64
import secrets
from typing import Any
from urllib.parse import parse_qs, urlparse

from fastapi.testclient import TestClient

from app.main import app
from tests.conftest import signed_in
from tests.connector_auth import challenge_for, hidden, rpc

CALLBACK = "https://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-fake123"


def basic(client_id: str, secret: str) -> dict[str, str]:
    raw = base64.b64encode(f"{client_id}:{secret}".encode()).decode()
    return {"Authorization": f"Basic {raw}"}


def register(client: TestClient) -> Any:
    body = {
        "redirect_uris": [CALLBACK],
        "client_name": "Gemini",
        "token_endpoint_auth_method": "client_secret_basic",
    }
    response = client.post("/register", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def code_for(browser: TestClient, client_id: str, verifier: str) -> str:
    params = {
        "response_type": "code",
        "client_id": client_id,
        "redirect_uri": CALLBACK,
        "code_challenge": challenge_for(verifier),
        "code_challenge_method": "S256",
        "state": "fake-state",
    }
    consent = browser.get("/authorize", params=params, follow_redirects=False)
    html = browser.get(consent.headers["location"]).text
    form = {"request": hidden(html, "request"), "check": hidden(html, "check"), "decision": "allow"}
    back = browser.post("/oauth/consent", data=form, follow_redirects=False).headers["location"]
    return parse_qs(urlparse(back).query)["code"][0]


def test_basic_only_client_gets_tokens_refreshes_and_reads() -> None:
    browser = signed_in("dev@example.com")
    client = register(browser)
    auth = basic(client["client_id"], client["client_secret"])
    verifier = secrets.token_urlsafe(48)
    code = code_for(browser, client["client_id"], verifier)
    form = {
        "grant_type": "authorization_code",
        "code": code,
        "redirect_uri": CALLBACK,
        "code_verifier": verifier,
    }
    tokens = browser.post("/token", data=form, headers=auth)
    assert tokens.status_code == 200, tokens.text
    refresh = {"grant_type": "refresh_token", "refresh_token": tokens.json()["refresh_token"]}
    renewed = browser.post("/token", data=refresh, headers=auth)
    assert renewed.status_code == 200, renewed.text
    with TestClient(app) as mcp:
        listed = rpc(mcp, renewed.json()["access_token"], "tools/list")
    assert listed.status_code == 200


def test_basic_with_the_wrong_secret_is_still_refused() -> None:
    browser = signed_in("dev@example.com")
    client = register(browser)
    verifier = secrets.token_urlsafe(48)
    code = code_for(browser, client["client_id"], verifier)
    form = {
        "grant_type": "authorization_code",
        "code": code,
        "redirect_uri": CALLBACK,
        "code_verifier": verifier,
    }
    refused = browser.post("/token", data=form, headers=basic(client["client_id"], "fake"))
    assert refused.status_code == 401
    assert refused.json()["error"] == "invalid_client"

"""Signing an AI app (Claude, ChatGPT, Cursor...) in to JokeBox: registration, consent, codes,
refresh, and disconnecting.
Everything here is made up."""

import secrets
from datetime import timedelta
from urllib.parse import unquote

from fastapi.testclient import TestClient
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.auth.routes import safe_next
from app.connector.tokens import GRACE, digest
from app.main import app
from app.models import ConnectorToken
from app.models.base import utcnow
from tests.conftest import signed_in
from tests.connector_auth import allow, authorize, connect, register, rpc, swap_code


def test_cursor_desktop_registers_both_callbacks() -> None:
    """Cursor's desktop dynamic registration sends its web callback and localhost together."""
    client = TestClient(app)
    body = {
        "redirect_uris": [
            "https://www.cursor.com/agents/mcp/oauth/callback",
            "http://localhost:8787/callback",
        ],
        "client_name": "Cursor",
        "token_endpoint_auth_method": "none",
    }
    assert client.post("/register", json=body).status_code == 201
    other = {**body, "redirect_uris": ["https://not-cursor.example/oauth/callback"]}
    refused = client.post("/register", json=other)
    assert refused.status_code == 400
    assert refused.json()["error"] == "invalid_redirect_uri"


def test_ai_apps_and_loopback_callbacks_can_register() -> None:
    client = TestClient(app)
    assert register(client).status_code == 201
    for url in (
        "http://localhost:33418/callback",
        "http://127.0.0.1:1455/auth/callback",
        "https://chatgpt.com/connector_platform_oauth_redirect",
        "https://vscode.dev/redirect",
        "cursor://anysphere.cursor-mcp/oauth/callback",
    ):
        assert register(client, url).status_code == 201, url
    gemini = [
        f"https://oauth-redirect{env}.googleusercontent.com/{kind}/user_bound_custom-mcp-fake123"
        for env in ("", "-test", "-sandbox")
        for kind in ("r", "a")
    ]
    body = {"redirect_uris": gemini, "client_name": "Gemini", "token_endpoint_auth_method": "none"}
    assert client.post("/register", json=body).status_code == 201
    for url in (
        "https://fake-attacker.example/callback",
        "http://fake-attacker.example/callback",
        "https://chatgpt.com.fake-attacker.example/connector_platform_oauth_redirect",
        "javascript:alert(1)",
        "data:text/html,hi",
        "file:///etc/passwd",
        "https://oauth-redirect.googleusercontent.com/elsewhere",
        "https://oauth-redirect.googleusercontent.com/r/fake/extra",
        "https://oauth-redirect.googleusercontent.com/r/fake?next=https://fake-attacker.example",
        "https://oauth-redirect.googleusercontent.com.fake-attacker.example/r/fake",
        "http://oauth-redirect.googleusercontent.com/r/fake",
        "https://oauth-redirect-fake.googleusercontent.com/r/fake",
        "https://oauth-redirect.googleusercontent.com/b/fake",
    ):
        refused = register(client, url)
        assert refused.status_code == 400, url
        assert refused.json()["error"] == "invalid_redirect_uri"


def test_consent_asks_you_to_sign_in_first() -> None:
    stranger = TestClient(app)
    client_id = register(stranger).json()["client_id"]
    consent = authorize(stranger, client_id, secrets.token_urlsafe(48))
    response = stranger.get(consent, follow_redirects=False)
    assert response.status_code == 303
    assert response.headers["location"].startswith("/auth/dev-login?next=%2Foauth%2Fconsent")
    signed = stranger.get(response.headers["location"], follow_redirects=False)
    assert signed.headers["location"].startswith("/oauth/consent?request=")


def test_the_page_says_who_and_what() -> None:
    browser = signed_in("dev@example.com")
    client_id = register(browser).json()["client_id"]
    page = browser.get(authorize(browser, client_id, secrets.token_urlsafe(48))).text
    assert "Let Claude read your JokeBox?" in page
    assert "dev@example.com" in page
    assert "send you back to <strong>claude.ai</strong>" in page
    assert "can't change or delete anything" in page


def test_full_flow_gives_tokens_once() -> None:
    browser = signed_in("dev@example.com")
    client_id = register(browser).json()["client_id"]
    verifier = secrets.token_urlsafe(48)
    answer = allow(browser, authorize(browser, client_id, verifier, state="fake-state"))
    assert answer["state"] == ["fake-state"]
    code = answer["code"][0]
    tokens = swap_code(browser, client_id, code, verifier)
    assert tokens.status_code == 200
    assert tokens.json()["token_type"].lower() == "bearer"
    assert tokens.json()["expires_in"] == 3600
    reused = swap_code(browser, client_id, code, verifier)
    assert reused.status_code == 400
    assert reused.json()["error"] == "invalid_grant"


def test_the_code_needs_the_right_verifier() -> None:
    browser = signed_in("dev@example.com")
    client_id = register(browser).json()["client_id"]
    code = allow(browser, authorize(browser, client_id, secrets.token_urlsafe(48)))["code"][0]
    wrong = swap_code(browser, client_id, code, secrets.token_urlsafe(48))
    assert wrong.status_code == 400


def test_dont_allow_sends_claude_access_denied() -> None:
    browser = signed_in("dev@example.com")
    client_id = register(browser).json()["client_id"]
    consent = authorize(browser, client_id, secrets.token_urlsafe(48))
    assert allow(browser, consent, decision="deny")["error"] == ["access_denied"]


def test_altered_links_and_forged_forms_are_refused() -> None:
    browser = signed_in("dev@example.com")
    assert browser.get("/oauth/consent?request=fake").status_code == 400
    client_id = register(browser).json()["client_id"]
    consent = authorize(browser, client_id, secrets.token_urlsafe(48))
    request_token = unquote(consent.split("request=", 1)[1])
    forged = {"request": request_token, "check": "fake", "decision": "allow"}
    assert browser.post("/oauth/consent", data=forged).status_code == 400


def refresh(client: TestClient, client_id: str, token: str) -> object:
    form = {"grant_type": "refresh_token", "refresh_token": token, "client_id": client_id}
    return client.post("/token", data=form)


def test_refresh_tokens_rotate_with_a_minute_to_retry(db: Session) -> None:
    """A used refresh token works for a minute more, in case the reply with the new one was
    lost on the way; after that only the newest works."""
    browser = signed_in("dev@example.com")
    first = connect(browser)
    client_id, old = first["client_id"], first["refresh_token"]
    assert refresh(browser, client_id, old).status_code == 200  # type: ignore[attr-defined]
    used = db.scalar(select(ConnectorToken).where(ConnectorToken.token_hash == digest(old)))
    assert used is not None and used.expires_at <= utcnow() + GRACE
    retry = refresh(browser, client_id, old)
    assert retry.status_code == 200  # type: ignore[attr-defined]
    db.refresh(used)
    assert used.expires_at <= utcnow() + GRACE  # a retry doesn't stretch the minute

    used.expires_at = utcnow() - timedelta(seconds=1)  # a minute on
    db.commit()
    assert refresh(browser, client_id, old).status_code == 400  # type: ignore[attr-defined]
    newest = retry.json()["refresh_token"]  # type: ignore[attr-defined]
    assert refresh(browser, client_id, newest).status_code == 200  # type: ignore[attr-defined]


def test_disconnect_and_expiry_stop_access(db: Session) -> None:
    browser = signed_in("dev@example.com")
    with TestClient(app) as mcp:
        tokens = connect(browser)
        assert rpc(mcp, tokens["access_token"], "tools/list").status_code == 200
        [connection] = browser.get("/api/connections").json()
        assert connection["name"] == "Claude"
        assert browser.delete(f"/api/connections/{connection['client_id']}").status_code == 204
        assert browser.get("/api/connections").json() == []
        assert rpc(mcp, tokens["access_token"], "tools/list").status_code == 401

        later = connect(browser)
        db.execute(update(ConnectorToken).values(expires_at=utcnow() - timedelta(seconds=1)))
        db.commit()
        assert rpc(mcp, later["access_token"], "tools/list").status_code == 401


def test_someone_else_cannot_disconnect_your_claude() -> None:
    dev, alice = signed_in("dev@example.com"), signed_in("alice@example.com")
    tokens = connect(dev)
    alice.delete(f"/api/connections/{tokens['client_id']}")
    assert len(dev.get("/api/connections").json()) == 1


def test_sign_in_only_returns_to_this_site() -> None:
    assert safe_next("/oauth/consent?request=x") == "/oauth/consent?request=x"
    for bad in ("https://fake.example", "//fake.example", "/\\fake.example", "", None):
        assert safe_next(bad) == "/"

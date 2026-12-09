"""Signing in with Google: the way the comic really signs in (the other tests use the local-only
dev sign-in). Google itself is stood in for, so these check what JokeBox does with its answer:
only a verified, invited email gets in, and the page you were heading to is kept, but only if
it's on this site. All accounts here are made up."""

from typing import Any

import pytest
from authlib.integrations.starlette_client import OAuthError
from fastapi.responses import RedirectResponse
from fastapi.testclient import TestClient

from app.auth import routes
from app.config import Settings
from app.main import app

GOOGLE = "https://accounts.example/o/oauth2/auth"


def person(email: str = "Alice@Example.com", verified: bool = True) -> dict[str, Any]:
    return {"sub": "google-123", "email": email, "email_verified": verified, "name": "Fake Alice"}


@pytest.fixture
def google(monkeypatch: pytest.MonkeyPatch) -> dict[str, Any]:
    """Google, answering with `answer["userinfo"]` (or failing, with `answer["error"]`)."""
    answer: dict[str, Any] = {"userinfo": person()}
    invited = Settings(google_client_id="fake-client", allowed_emails="alice@example.com")
    monkeypatch.setattr(routes, "settings", invited)

    async def authorize_redirect(_request: Any, redirect_uri: str, **_: Any) -> RedirectResponse:
        answer["redirect_uri"] = redirect_uri
        return RedirectResponse(GOOGLE, status_code=302)

    async def authorize_access_token(_request: Any) -> dict[str, Any]:
        if "error" in answer:
            raise OAuthError(error=answer["error"])
        return {"userinfo": answer["userinfo"]}

    monkeypatch.setattr(routes.oauth.google, "authorize_redirect", authorize_redirect)
    monkeypatch.setattr(routes.oauth.google, "authorize_access_token", authorize_access_token)
    return answer


def sign_in(client: TestClient, next: str = "") -> str:
    """Start at the sign-in button, come back from Google, and say where JokeBox sends you."""
    start = client.get("/auth/google/login", params={"next": next}, follow_redirects=False)
    assert start.headers["location"] == GOOGLE
    back = client.get("/auth/google/callback", follow_redirects=False)
    assert back.status_code == 303
    return str(back.headers["location"])


def test_an_invited_verified_account_gets_in_and_lands_where_it_was_going(
    google: dict[str, Any],
) -> None:
    client = TestClient(app, headers={"X-Requested-With": "jokebox"})
    assert sign_in(client, next="/sets?view=stage") == "/sets?view=stage"
    me = client.get("/api/me")
    assert me.status_code == 200
    assert me.json()["email"] == "alice@example.com"  # stored in lower case
    assert google["redirect_uri"].endswith("/auth/google/callback")


@pytest.mark.parametrize("target", ["https://evil.example/", "//evil.example/", "/\\evil.example"])
def test_after_sign_in_it_never_sends_you_to_another_site(
    google: dict[str, Any], target: str
) -> None:
    assert sign_in(TestClient(app), next=target) == "/"


@pytest.mark.parametrize(
    "who",
    [person(email="stranger@example.com"), person(verified=False)],
    ids=["not invited", "unverified"],
)
def test_an_uninvited_or_unverified_account_is_turned_away(
    google: dict[str, Any], who: dict[str, Any]
) -> None:
    google["userinfo"] = who
    client = TestClient(app, headers={"X-Requested-With": "jokebox"})
    assert sign_in(client) == "/login?error=not_invited"
    assert client.get("/api/me").status_code == 401


def test_a_failed_google_answer_sends_you_back_to_sign_in(google: dict[str, Any]) -> None:
    google["error"] = "access_denied"
    client = TestClient(app, headers={"X-Requested-With": "jokebox"})
    assert sign_in(client) == "/login?error=failed"
    assert client.get("/api/me").status_code == 401


def test_without_google_set_up_the_button_says_so(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(routes, "settings", Settings(google_client_id=""))
    assert TestClient(app).get("/auth/google/login", follow_redirects=False).status_code == 503


def test_signing_out_ends_the_session(google: dict[str, Any]) -> None:
    client = TestClient(app, headers={"X-Requested-With": "jokebox"})
    sign_in(client)
    assert client.post("/auth/logout").json() == {"ok": True}
    assert client.get("/api/me").status_code == 401

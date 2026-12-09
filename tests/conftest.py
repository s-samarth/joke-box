"""Test setup: a fresh database per test and signed-in clients.

Uses TEST_DATABASE_URL when set (CI runs Postgres), otherwise a temporary SQLite file.
"""

import os
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.connector import identity
from app.db import SessionLocal, build_engine, get_db
from app.main import app
from app.models import Base


@pytest.fixture(scope="session")
def schema_engine(tmp_path_factory: pytest.TempPathFactory) -> Iterator[Engine]:
    """One schema for the whole run: building ~45 tables per test was most of CI's time."""
    url = (
        os.environ.get("TEST_DATABASE_URL") or f"sqlite:///{tmp_path_factory.mktemp('db')}/test.db"
    )
    engine = build_engine(url)
    if engine.dialect.name == "postgresql":  # pooled: a new connection per session is slow
        engine.dispose()
        engine = create_engine(url, pool_pre_ping=True)
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield engine
    Base.metadata.drop_all(engine)
    engine.dispose()


def empty_every_table(engine: Engine) -> None:
    """Leave every table empty, as a freshly built schema would be (ids are UUIDs, so no
    counters to reset). DELETE beats TRUNCATE here: ten times faster on tables this small."""
    with engine.begin() as conn:
        for table in reversed(Base.metadata.sorted_tables):
            conn.execute(table.delete())


@pytest.fixture
def session_factory(schema_engine: Engine) -> Iterator[sessionmaker[Session]]:
    empty_every_table(schema_engine)
    yield sessionmaker(bind=schema_engine, expire_on_commit=False)


@pytest.fixture
def db(session_factory: sessionmaker[Session]) -> Iterator[Session]:
    with session_factory() as session:
        yield session


@pytest.fixture(autouse=True)
def override_db(session_factory: sessionmaker[Session]) -> Iterator[None]:
    def _get_db() -> Iterator[Session]:
        with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = _get_db
    identity.use_sessions(session_factory)  # the connector opens its own sessions
    yield
    app.dependency_overrides.clear()
    identity.use_sessions(SessionLocal)


def signed_in(email: str) -> TestClient:
    """A client signed in through the local-only dev login, sending the CSRF header."""
    client = TestClient(app, headers={"X-Requested-With": "jokebox"})
    response = client.get("/auth/dev-login", params={"email": email}, follow_redirects=False)
    assert response.status_code == 303
    return client


@pytest.fixture
def alice() -> TestClient:
    return signed_in("alice@example.com")


@pytest.fixture
def bob() -> TestClient:
    return signed_in("bob@example.com")


def random_topic_id(client: TestClient) -> str:
    topics = client.get("/api/topics").json()
    return str(next(t["id"] for t in topics if t["is_system"]))


@pytest.fixture
def queries(session_factory: sessionmaker[Session]) -> Iterator[list[str]]:
    """Every SELECT the app sends while the test runs."""
    seen: list[str] = []
    engine = session_factory.kw["bind"]

    def record(_conn, _cursor, statement, *_args):  # type: ignore[no-untyped-def]
        if statement.lstrip().upper().startswith("SELECT"):
            seen.append(statement)

    event.listen(engine, "before_cursor_execute", record)
    yield seen
    event.remove(engine, "before_cursor_execute", record)

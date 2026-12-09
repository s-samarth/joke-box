"""No one reaches another person's material, through any route (AGENTS.md: every query is scoped
to the signed-in user).

Alice has one of everything. Bob then calls every route that names a row, with Alice's ids (and,
for saves, Alice's own copy of the row as the body), and reads every list. Nothing Bob gets back
may carry an id of Alice's he didn't send, and none of Alice's rows may change. A new route
fails here until its id parameter is added to `PARAM_TABLES`.
"""

import json
import re
from collections.abc import Iterator
from itertools import product
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Table, select
from sqlalchemy.orm import Session

from app.models import Base, User
from app.services.trash import KINDS
from tests.api_contract import stored
from tests.conftest import signed_in
from tests.connector_world import full_jokebox

PARAM_TABLES = {
    "analysis_id": ["analyses"],
    "area_id": ["craft_areas"],
    "brainstorm_id": ["brainstorms"],
    "client_id": ["connector_clients"],
    "cluster_id": ["clusters"],
    "item_id": ["watch_items"],
    "joke_id": ["jokes"],
    "kind_id": ["craft_kinds"],
    "log_id": ["performance_logs"],
    "note_id": ["craft_notes", "voice_notes"],
    "noticing_id": ["noticings"],
    "observation_id": ["observations"],
    "premise_id": ["premises"],
    "session_id": ["writing_sessions"],
    "setlist_id": ["setlists"],
    "status_id": ["statuses"],
    "story_id": ["arena_stories"],
    "sub_id": ["subtopics"],
    "tag_id": ["set_tags"],
    "topic_id": ["topics", "observation_topics"],
    "type_id": ["joke_types"],
    "venue_id": ["venues"],
    "version_id": ["brainstorm_versions"],
}
LINKS = ["observations", "premises", "jokes"]  # what a noticing or observation links to
UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
Rows = dict[str, dict[str, tuple[Any, ...]]]


def table_of_kind(kind: str) -> str:
    return KINDS[kind].__tablename__ if kind in KINDS else kind


def everything(db: Session) -> Rows:
    """Every row in the database, by table and id (or whole row, for link tables)."""
    db.expire_all()
    rows: Rows = {}
    for table in Base.metadata.sorted_tables:
        found = db.execute(select(table)).all()
        rows[table.name] = {
            str(r._mapping["id"]) if "id" in table.c else str(r): tuple(r) for r in found
        }
    db.rollback()  # end the read, so it doesn't hold a lock the app's writes would wait on
    return rows


def owner_of(table: Table, row: tuple[Any, ...]) -> Any:
    """Whose row this is, where the row says so (link tables don't: they count as Alice's)."""
    names = list(table.c.keys())
    if table.name == "users":
        return row[names.index("id")]
    return row[names.index("user_id")] if "user_id" in names else None


def ids_of(rows: Rows, table: str, but: set[str]) -> list[str]:
    """Up to two of a table's ids, none of them Bob's."""
    return [i for i in rows[table] if i not in but][:2]


def calls(rows: Rows, bobs: set[str]) -> Iterator[tuple[str, str]]:
    """Every method and path to try: each route that names a row, filled in with Alice's ids."""
    for name, route in stored()["routes"].items():
        method, path = name.split(" ", 1)
        params = [p for p in route.get("path", {}) if p != "kind"]
        if not params:
            continue
        kinds = (LINKS if "/links/" in path else sorted(KINDS)) if "{kind}" in path else [""]
        for kind in kinds:
            choices = []
            for p in params:
                missing = p not in PARAM_TABLES and p not in ("row_id", "target_id")
                assert not missing, f"Add {p} ({name}) to PARAM_TABLES"
                tables = PARAM_TABLES.get(p) or [table_of_kind(kind)]
                named = [t for t in tables if t.replace("_", "-") in path]  # /api/voice-notes/...
                tables = named or tables
                choices.append([i for t in tables if t in rows for i in ids_of(rows, t, bobs)])
            for ids in product(*choices):
                filled = path.replace("{kind}", kind)
                for p, i in zip(params, ids, strict=True):
                    filled = filled.replace("{" + p + "}", i)
                yield method, filled


def as_seen_by(client: TestClient) -> dict[str, Any]:
    """Every row a person's lists show them, by id: what their app would send back in a save."""
    seen: dict[str, Any] = {}
    for name in stored()["routes"]:
        method, path = name.split(" ", 1)
        if method == "GET" and path.startswith("/api/") and "{" not in path:
            body = client.get(path).json()
            for row in body if isinstance(body, list) else []:
                if isinstance(row, dict) and "id" in row:
                    seen[str(row["id"])] = row
    return seen


@pytest.fixture
def alice(db: Session) -> Iterator[TestClient]:
    """Alice, with one of everything (the connector's test world)."""
    world = full_jokebox(db)
    next(world)
    yield signed_in("dev@example.com")
    world.close()


def test_no_route_lets_one_person_reach_anothers_material(alice: TestClient, db: Session) -> None:
    jokes = alice.get("/api/jokes").json()
    alice.delete(f"/api/jokes/{jokes[-1]['id']}")  # something in her Trash too
    alices_copy = as_seen_by(alice)
    bob = signed_in("bob@example.com")
    bob_id = db.scalars(select(User.id).where(User.email == "bob@example.com")).one()
    before = everything(db)
    tables = {t.name: t for t in Base.metadata.sorted_tables}
    bobs = {
        i for t, rs in before.items() for i, r in rs.items() if owner_of(tables[t], r) == bob_id
    }
    alices = {i for rs in before.values() for i in rs if UUID.fullmatch(i)} - bobs

    tried, sent_ever = 0, set[str]()
    for method, path in calls(before, bobs):
        body = alices_copy.get(path.rsplit("/", 1)[-1], {}) if method in ("PUT", "PATCH") else None
        answer = bob.request(method, path, json=body)
        sent = set(UUID.findall(path + json.dumps(body)))
        sent_ever |= sent  # Bob may make a row of his own under an id he sends
        leaked = (set(UUID.findall(answer.text)) & alices) - sent
        assert not leaked, f"{method} {path} showed Bob Alice's {sorted(leaked)}"
        tried += 1
    assert tried > 100, "the sweep tried too little to mean anything"

    for page in [p for p in stored()["routes"] if p.startswith("GET /api/") and "{" not in p]:
        leaked = set(UUID.findall(bob.get(page.split(" ", 1)[1]).text)) & alices - sent_ever
        assert not leaked, f"{page} listed Alice's {sorted(leaked)} for Bob"

    after = everything(db)
    for name, rows in before.items():
        for key, row in rows.items():
            if owner_of(tables[name], row) != bob_id:
                assert after[name].get(key) == row, f"Bob changed Alice's {name} row {key}"

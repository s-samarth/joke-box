"""The server side of the parity cases (web/src/test/parity/README.md): rules worked out both
here and in the browser, checked against one list of cases that `parity.test.ts` reads too. A
rule changed on one side only fails here or there."""

import json
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.connector.status_change import changes, status_sides
from app.models import Joke, JokeCluster, Status, User
from app.schemas.set_beats import BeatIn, SetFieldIn
from app.services.clusters import settle
from app.services.set_beats import beat_seconds, items_from
from tests.conftest import random_topic_id

CASES = Path(__file__).parent.parent / "web" / "src" / "test" / "parity"


def load(name: str) -> dict[str, Any]:
    return dict(json.loads((CASES / name).read_text()))


STATUS = load("status-changes.json")
ORDER = load("running-order.json")
LEADS = load("cluster-leads.json")


def named(cases: list[dict[str, Any]]) -> Any:
    return pytest.mark.parametrize("case", cases, ids=[c["name"] for c in cases])


@named(STATUS["cases"])
def test_turns_and_shifts(case: dict[str, Any]) -> None:
    fields = [SetFieldIn.model_validate(f) for f in STATUS["fields"][case["fields"]]]
    persona = case.get("persona", [None] * len(case["labels"]))
    beats = [
        BeatIn(id=f"b{i}", labels={k: v for k, v in (("status", s), ("persona", p)) if v})
        for i, (s, p) in enumerate(zip(case["labels"], persona, strict=True))
    ]
    assert changes(beats, status_sides(fields)) == case["expect"]


@named(ORDER["cases"])
def test_the_running_order(case: dict[str, Any]) -> None:
    beats = [BeatIn.model_validate(b) for b in case["beats"]]
    items = [{"joke_id": str(i.joke_id), "optional": i.optional} for i in items_from(beats)]
    assert items == case["items"]
    assert beat_seconds(beats) == case["seconds"]


def moment(text: str) -> datetime:
    return datetime.fromisoformat(text).replace(tzinfo=UTC)


def status_named(db: Session, user: User, name: str) -> Status:
    found = db.scalar(select(Status).where(Status.user_id == user.id, Status.name == name))
    if found is None:
        found = Status(user_id=user.id, name=name)
        db.add(found)
    return found


@named(LEADS["cases"])
def test_the_lead_of_a_cluster(case: dict[str, Any], alice: TestClient, db: Session) -> None:
    user = db.scalars(select(User).where(User.email == "alice@example.com")).one()
    topic = uuid.UUID(random_topic_id(alice))
    lead = uuid.UUID(case["lead"]) if case["lead"] else None
    cluster = JokeCluster(user_id=user.id, lead_joke_id=lead)
    db.add(cluster)
    db.flush()
    for v in case["versions"]:
        db.add(
            Joke(
                id=uuid.UUID(v["id"]),
                user_id=user.id,
                topic_id=topic,
                setup=f"Fake setup {v['id'][-2:]}",
                strength=v["strength"],
                status=status_named(db, user, v["status"]),
                cluster_id=cluster.id,
                created_at=moment(v["created_at"]),
                updated_at=moment(v["updated_at"]),
            )
        )
    db.flush()
    settle(db, user, cluster.id)
    assert str(cluster.lead_joke_id) == case["expect"]

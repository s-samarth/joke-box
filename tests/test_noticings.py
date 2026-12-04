"""Noticings: a page you keep adding to, with optional title and topics, a star, and a log."""

import uuid

from fastapi.testclient import TestClient
from sqlalchemy import update
from sqlalchemy.orm import Session

from app.models import NoticingLog
from app.models.base import utcnow
from tests.conftest import random_topic_id


def put(client: TestClient, noticing_id: str, **fields: object):  # type: ignore[no-untyped-def]
    body = {"body": "Fake: the lift says capacity 8", **fields}
    return client.put(f"/api/noticings/{noticing_id}", json=body)


def new_topic(client: TestClient, name: str) -> str:
    return str(client.post("/api/topics", json={"name": name}).json()["id"])


def log(client: TestClient, noticing_id: str) -> list[dict[str, str]]:
    return client.get(f"/api/noticings/{noticing_id}/log").json()  # type: ignore[no-any-return]


def test_only_words_are_needed(alice: TestClient) -> None:
    made = put(alice, str(uuid.uuid4())).json()
    assert (made["title"], made["topic_ids"], made["starred"]) == ("", [], False)
    assert put(alice, str(uuid.uuid4()), body="  ").status_code == 422
    assert put(alice, str(uuid.uuid4()), body="", title="Fake title only").status_code == 200


def test_topics_none_or_many(alice: TestClient) -> None:
    lifts, offices = new_topic(alice, "Fake lifts"), new_topic(alice, "Fake offices")
    made = put(alice, str(uuid.uuid4()), topic_ids=[lifts, offices, lifts]).json()
    assert made["topic_ids"] == [lifts, offices]


def test_a_field_left_out_keeps_whats_stored(alice: TestClient) -> None:
    noticing_id, topic = str(uuid.uuid4()), random_topic_id(alice)
    put(alice, noticing_id, title="Fake lift", topic_ids=[topic], starred=True)
    kept = put(alice, noticing_id, body="Fake: the lift says capacity 8. Again.").json()
    assert (kept["title"], kept["topic_ids"], kept["starred"]) == ("Fake lift", [topic], True)
    cleared = put(alice, noticing_id, title="", topic_ids=[], starred=False).json()
    assert (cleared["title"], cleared["topic_ids"], cleared["starred"]) == ("", [], False)


def test_a_deleted_topic_drops_out_and_someone_elses_is_refused(
    alice: TestClient, bob: TestClient
) -> None:
    gone = str(uuid.uuid4())
    assert put(alice, str(uuid.uuid4()), topic_ids=[gone]).json()["topic_ids"] == []
    theirs = random_topic_id(bob)
    assert put(alice, str(uuid.uuid4()), topic_ids=[theirs]).status_code == 404


def test_the_log_keeps_what_changed_one_entry_per_sitting(alice: TestClient, db: Session) -> None:
    noticing_id = str(uuid.uuid4())
    put(alice, noticing_id, body="Fake one")
    put(alice, noticing_id, body="Fake one\nFake two")  # same sitting as creating it
    assert [e["kind"] for e in log(alice, noticing_id)] == ["created"]
    put(alice, noticing_id, body="Fake ONE\nFake two")
    put(alice, noticing_id, body="Fake ONE\nFake two", title="Fake title")
    entries = log(alice, noticing_id)
    assert [e["kind"] for e in entries] == ["title", "edited", "created"]
    assert entries[1]["body"] == "Fake ONE\nFake two"
    # A later sitting is its own entry.
    last_year = utcnow().replace(year=2025)
    db.execute(update(NoticingLog).values(updated_at=last_year))
    db.commit()
    put(alice, noticing_id, body="Fake ONE\nFake two\nFake three")
    assert log(alice, noticing_id)[0]["kind"] == "added"


def test_a_save_that_changes_nothing_logs_nothing(alice: TestClient) -> None:
    noticing_id = str(uuid.uuid4())
    put(alice, noticing_id)
    version = put(alice, noticing_id, starred=True).json()["version"]
    assert put(alice, noticing_id, starred=True).json()["version"] == version
    assert len(log(alice, noticing_id)) == 1


def test_an_edit_from_an_older_version_clashes(alice: TestClient) -> None:
    noticing_id = str(uuid.uuid4())
    put(alice, noticing_id)
    put(alice, noticing_id, body="Fake from the phone", base_version=1)
    assert put(alice, noticing_id, body="Fake from the laptop", base_version=1).status_code == 409


def test_links_say_what_came_from_it(alice: TestClient) -> None:
    noticing_id, target = str(uuid.uuid4()), str(uuid.uuid4())
    version = put(alice, noticing_id).json()["version"]
    path = f"/api/noticings/{noticing_id}/links/premises/{target}"
    assert alice.put(path).status_code == 204
    assert alice.put(path).status_code == 204  # a retry changes nothing
    stored = alice.get("/api/noticings").json()[0]
    assert (stored["premise_ids"], stored["version"]) == ([target], version)
    assert alice.delete(path).status_code == 204
    assert alice.get("/api/noticings").json()[0]["premise_ids"] == []


def test_deleted_noticings_go_to_the_trash(alice: TestClient, bob: TestClient) -> None:
    noticing_id = str(uuid.uuid4())
    put(alice, noticing_id, title="Fake trashed")
    assert bob.get("/api/noticings").json() == []
    assert bob.get(f"/api/noticings/{noticing_id}/log").status_code == 404
    assert alice.delete(f"/api/noticings/{noticing_id}").status_code == 204
    assert alice.get("/api/noticings").json() == []
    trash = alice.get("/api/trash").json()
    assert any(row["title"] == "Fake trashed" for row in trash)
    assert put(alice, noticing_id).status_code == 410

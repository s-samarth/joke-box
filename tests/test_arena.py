"""The Topical Jokes Arena: headlines with attempts and notes, which are never jokes."""

import uuid

from fastapi.testclient import TestClient


def item(kind: str = "joke", text: str = "Fake attempt", **fields: object) -> dict[str, object]:
    return {"id": str(uuid.uuid4()), "kind": kind, "text": text, **fields}


def put(client: TestClient, story_id: str, **fields: object):  # type: ignore[no-untyped-def]
    return client.put(f"/api/arena/{story_id}", json=fields)


def new_story(client: TestClient, **fields: object) -> dict[str, object]:
    made = put(client, str(uuid.uuid4()), headline="Fake: city installs a honk meter", **fields)
    assert made.status_code == 200, made.text
    return made.json()  # type: ignore[no-any-return]


def test_a_story_needs_a_headline(alice: TestClient) -> None:
    assert put(alice, str(uuid.uuid4())).status_code == 422
    assert put(alice, str(uuid.uuid4()), headline="  ").status_code == 422
    made = new_story(alice)
    assert (made["link"], made["items"], made["version"]) == ("", [], 1)


def test_items_keep_their_order_and_fit_their_kind(alice: TestClient) -> None:
    second, first = item(text="Fake two", keep=True), item(text="Fake one", cut=True, keep=True)
    note = item("note", "Fake fact", keep=True, check="open", joke_id=str(uuid.uuid4()))
    made = new_story(alice, items=[second, first, note])
    texts = [i["text"] for i in made["items"]]
    assert texts == ["Fake two", "Fake one", "Fake fact"]
    kept, cut, fact = made["items"]
    assert (kept["keep"], kept["check"]) == (True, None)
    assert (cut["cut"], cut["keep"]) == (True, False)  # cut wins over keep
    assert (fact["check"], fact["keep"], fact["joke_id"]) == ("open", False, None)


def test_a_field_left_out_keeps_whats_stored(alice: TestClient) -> None:
    made = new_story(alice, link="https://example.com/fake", items=[item()])
    story_id = str(made["id"])
    kept = put(alice, story_id, headline="Fake: renamed").json()
    assert (kept["link"], len(kept["items"])) == ("https://example.com/fake", 1)
    cleared = put(alice, story_id, link="", items=[]).json()
    assert (cleared["headline"], cleared["link"], cleared["items"]) == ("Fake: renamed", "", [])


def test_items_with_the_same_id_are_refused(alice: TestClient) -> None:
    twin = item()
    assert put(alice, str(uuid.uuid4()), headline="Fake", items=[twin, twin]).status_code == 422


def test_an_edit_from_an_older_version_clashes(alice: TestClient) -> None:
    made = new_story(alice)
    story_id = str(made["id"])
    assert put(alice, story_id, items=[item()], base_version=1).json()["version"] == 2
    assert put(alice, story_id, items=[], base_version=1).status_code == 409
    # The same save again changes nothing, so it can't clash.
    assert put(alice, story_id, headline=made["headline"], base_version=1).status_code == 200


def test_attempts_are_not_jokes(alice: TestClient) -> None:
    before = len(alice.get("/api/jokes").json())
    new_story(alice, items=[item(), item(keep=True)])
    assert len(alice.get("/api/jokes").json()) == before


def test_only_your_own_stories(alice: TestClient, bob: TestClient) -> None:
    made = new_story(alice)
    assert bob.get("/api/arena").json() == []
    assert put(bob, str(made["id"]), headline="Fake theft").status_code == 404


def test_trash_and_back(alice: TestClient) -> None:
    made = new_story(alice, items=[item(), item("note")])
    story_id = str(made["id"])
    assert alice.delete(f"/api/arena/{story_id}").status_code == 204
    assert alice.get("/api/arena").json() == []
    trashed = [t for t in alice.get("/api/trash").json() if t["kind"] == "arena"]
    assert (trashed[0]["title"], trashed[0]["detail"]) == (made["headline"], "1 attempt")
    assert put(alice, story_id, headline="Fake late save").status_code == 410
    assert alice.post(f"/api/trash/arena/{story_id}/restore").status_code in (200, 204)
    assert len(alice.get("/api/arena").json()) == 1

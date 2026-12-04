"""Made-up noticings for the screenshots: some titled, some starred, none or several topics, one
grown over a few sittings, and one that already became an observation and a premise. Called by
screenshot_extras.py; all invented."""

import uuid
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi.testclient import TestClient

# (title, body, topic names, starred, days ago)
NOTICINGS = [
    ("Lift etiquette",
     "Everyone in the lift stares at the floor numbers like they're watching a cricket score.\n\n"
     "Nobody presses the button again, but everyone wants to.",
     ["Observational"], True, 1),
    ("", "The pressure cooker whistle is the only alarm in the house anyone obeys.",
     ["Food"], False, 2),
    ("Group chats",
     "Family group: forty good morning flowers, zero replies to the actual question.",
     ["Technology", "Observational"], True, 4),
    ("", "The delivery app says 'arriving in 2 mins' for twenty minutes.", [], False, 6),
    ("Gym", "People at the gym wipe the machine before using it, never after.", [], False, 9),
    ("", "My plant is thriving since I stopped trying.", [], False, 13),
]  # fmt: skip
GROWS = "\n\nAlso: the person nearest the buttons becomes the lift operator for life."


def ago(days: float) -> str:
    return (datetime.now(UTC) - timedelta(days=days)).replace(hour=11, minute=5).isoformat()


def add(c: TestClient, ok: Callable[[Any], Any]) -> None:
    topics = {t["name"]: t["id"] for t in ok(c.get("/api/topics"))}
    ids = []
    for title, body, names, starred, days in NOTICINGS:
        ids.append(str(uuid.uuid4()))
        ok(c.put(f"/api/noticings/{ids[-1]}", json={
            "title": title, "body": body, "topic_ids": [topics[n] for n in names if n in topics],
            "starred": starred, "created_at": ago(days),
        }))  # fmt: skip
    grown = ok(c.get("/api/noticings"))
    first = next(n for n in grown if n["id"] == ids[0])
    ok(c.put(f"/api/noticings/{ids[0]}", json={
        "body": first["body"] + GROWS, "base_version": first["version"],
    }))  # fmt: skip
    [observation, *_] = ok(c.get("/api/observations"))
    [premise, *_] = ok(c.get("/api/premises"))
    ok(c.put(f"/api/noticings/{ids[2]}/links/observations/{observation['id']}"))
    ok(c.put(f"/api/noticings/{ids[2]}/links/premises/{premise['id']}"))

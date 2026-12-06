"""Made-up Arena headlines for the screenshots: one written today with ranked attempts, keepers,
a cut one and notes (one a fact still to check), one from two days ago with a promoted attempt,
and an older one. Called by screenshot_extras.py; all invented."""

import uuid
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi.testclient import TestClient

HONK = "City installs a 'honk meter' that keeps signals red longer when drivers honk"
# (kind, text, extra fields)
HONK_ITEMS = [
    ("joke", "Day one results: the signal has been red since Tuesday.", {"keep": True}),
    ("joke", "A signal that gets angrier the more you shout at it. Congratulations, the city "
     "has built my father.", {"keep": True}),
    ("joke", "Honking is down 40%, officials say. Mostly because everyone is still waiting at "
     "the first signal.", {}),
    ("joke", "Finally, a traffic light that takes feedback.", {}),
    ("joke", "Drivers have already found the workaround: honking politely.", {"cut": True}),
    ("note", "handles: honk / signal. honk: horn, goose, wedding baraat, auto driver, "
     "pressure cooker. signal: red, Wi-Fi bars, mixed signals, traffic cop", {}),
    ("note", "Is the 40% drop from the city or from one news channel? Check before posting.",
     {"check": "open"}),
    ("note", "Point: the city fixed the noise, not the traffic.", {}),
]  # fmt: skip
CAFE = "Café starts charging a ₹50 'silence fee' to laptop users who don't order a second coffee"
CAFE_ITEMS = [
    ("joke", "₹50 for silence. In this city that's cheaper than a flat, and you get more of it.",
     {"keep": True}),
    ("joke", "So the fee is for sitting, and silence was just the branding.", {}),
    ("joke", "Next month: ₹100 for typing loudly on a mechanical keyboard.", {}),
    ("note", "The fee is waived if you buy a muffin. Checked on the café's own page.",
     {"check": "done"}),
]  # fmt: skip
TRAIN = "Railway's AI ticket checker fines its own developer on his first day"
TRAIN_ITEMS = [
    ("joke", "First AI in India to do its job on day one. The developer has been suspended "
     "for setting a bad example.", {}),
    ("joke", "It checked his ticket, found a bug, and fined him for travelling without testing.",
     {}),
]  # fmt: skip


def ago(days: float) -> str:
    return (datetime.now(UTC) - timedelta(days=days)).isoformat()


def items(rows: list[tuple[str, str, dict[str, Any]]]) -> list[dict[str, Any]]:
    return [{"id": str(uuid.uuid4()), "kind": k, "text": t, **f} for k, t, f in rows]


def add(c: TestClient, ok: Callable[[Any], Any]) -> None:
    cafe = items(CAFE_ITEMS)
    [joke, *_] = ok(c.get("/api/jokes"))
    cafe[0]["joke_id"] = joke["id"]  # promoted: it's in Jokes now
    stories = [(TRAIN, TRAIN_ITEMS, 8), (CAFE, CAFE_ITEMS, 2), (HONK, HONK_ITEMS, 0)]
    for headline, rows, days in stories:
        body = {"headline": headline, "items": cafe if rows is CAFE_ITEMS else items(rows)}
        ok(c.put(f"/api/arena/{uuid.uuid4()}", json=body | {"created_at": ago(days)}))

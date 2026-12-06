"""The Topical Jokes Arena for the connector: headlines, with the attempts and notes under them.

Attempts are tries at a topical joke, not jokes; they're never in search_jokes. One the comic
promoted names its joke in `joke_id`.
"""

from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.connector.notebook import live_links
from app.connector.text import clip, ist_date, matches, next_offset, page
from app.models import ArenaStory, User


def attempts(items: list[dict[str, Any]], jokes: set[str]) -> list[dict[str, Any]]:
    """The attempts in the comic's ranked order, cut ones last, each with its rank (cut: null)."""
    tries = [i for i in items if i.get("kind") == "joke"]
    ordered = [i for i in tries if not i.get("cut")] + [i for i in tries if i.get("cut")]
    return [
        {
            "rank": None if i.get("cut") else n + 1,
            "text": clip(i.get("text"), 2000),
            "kept": bool(i.get("keep")),
            "cut": bool(i.get("cut")),
            "joke_id": i["joke_id"] if i.get("joke_id") in jokes else None,
        }
        for n, i in enumerate(ordered)
    ]


def notes(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The notes, in the comic's order. `fact_check` is null, "open" (to check) or "done"."""
    return [
        {"text": clip(i.get("text"), 2000), "fact_check": i.get("check")}
        for i in items
        if i.get("kind") == "note"
    ]


def search_arena(
    db: Session, user: User, query: str = "", limit: int = 25, offset: int = 0
) -> dict[str, Any]:
    """Arena stories, newest first, matched on the headline, attempts and notes."""
    rows = db.scalars(
        select(ArenaStory)
        .where(ArenaStory.user_id == user.id)
        .order_by(ArenaStory.created_at.desc())
    )
    found = [
        s
        for s in rows
        if matches(query, s.headline, s.link, *(i.get("text") for i in s.items or []))
    ]
    shown, total = page(found, limit, offset=offset)
    _, jokes = live_links(db, user)
    return {
        "total": total,
        "next_offset": next_offset(offset, shown, total),
        "stories": [
            {
                "id": str(s.id),
                "headline": s.headline,
                "link": s.link,
                "written": ist_date(s.created_at),
                "changed": ist_date(s.updated_at),
                "attempts": attempts(s.items or [], jokes),
                "notes": notes(s.items or []),
            }
            for s in shown
        ],
    }

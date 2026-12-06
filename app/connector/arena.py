"""The Topical Jokes Arena for the connector: headlines, with the attempts and notes under them.

Attempts are the comic's topical jokes on a headline (called jokes in the app), not library
jokes; they're never in search_jokes.
"""

from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.connector.text import clip, ist_date, matches, next_offset, page
from app.models import ArenaStory, User


def attempts(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The jokes in the comic's ranked order, best first, each with its rank."""
    tries = [i for i in items if i.get("kind") == "joke"]
    return [
        {
            "rank": n + 1,
            "title": i.get("title") or "",
            "text": clip(i.get("text"), 4000),
            "kept": bool(i.get("keep")),
        }
        for n, i in enumerate(tries)
    ]


def notes(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The notes, in the comic's order. `fact_check` is null, "open" (to check) or "done"."""
    return [
        {
            "title": i.get("title") or "",
            "text": clip(i.get("text"), 4000),
            "fact_check": i.get("check"),
        }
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
        if matches(
            query,
            s.headline,
            s.link,
            *(f"{i.get('title', '')} {i.get('text', '')}" for i in s.items or []),
        )
    ]
    shown, total = page(found, limit, offset=offset)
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
                "attempts": attempts(s.items or []),
                "notes": notes(s.items or []),
            }
            for s in shown
        ],
    }

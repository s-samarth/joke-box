"""The Topical Jokes Arena: a headline and the jokes and notes written under it.

The jokes here are topical tries at that headline, not library jokes: they never appear in
Jokes, sets, the joke count or the writing pulse, and nothing here touches the jokes table.

A note is anything else written under the headline: an association, a fact, something to check.
Notes are never ranked or chosen between; a note can be marked as a fact to check, and ticked.

The story is saved whole (like a page), so its items live in one JSON list. Their order is the
ranking: jokes in the order shown, notes in theirs.
"""

from typing import Any

from sqlalchemy import JSON, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, OwnedMixin
from app.models.trash import Trashable


class ArenaStory(Trashable, OwnedMixin, Base):
    """One headline and what was written under it. Each item is a dict, checked on the way in
    by schemas/arena.py: `id`, `kind` ("joke" or "note"), `title` (optional), `text`, and for
    a joke `keep` (starred), for a note `check` (null, "open" or "done")."""

    __tablename__ = "arena_stories"

    headline: Mapped[str] = mapped_column(String(300))
    link: Mapped[str] = mapped_column(String(1000), default="", server_default="")
    items: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, server_default="[]")
    # Goes up by one on every save that changes it; an edit from an older version is a conflict.
    version: Mapped[int] = mapped_column(Integer, default=1, server_default="1")

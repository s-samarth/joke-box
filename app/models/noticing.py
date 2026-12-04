"""Noticings: the raw thing you caught, before it's an observation.

A noticing is a page, like a note in Apple Notes: an optional title, the words (which you keep
adding to), any number of topics from the shared list (or none), and a star for the ones with
energy. Nothing about it is judged: no strength, no status. What came from it (observations,
premises, jokes) is kept as id lists, like an observation's links.

Every save that changes the words or the title is written to its log (NoticingLog), like a
commit log, so the page itself stays clean while what changed and when is never lost.
"""

import uuid

from sqlalchemy import JSON, Boolean, ForeignKey, Integer, String, Text, Uuid, false
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, OwnedMixin
from app.models.trash import Trashable


class Noticing(Trashable, OwnedMixin, Base):
    """One page of something you noticed. Topic ids point at the joke topics; a topic deleted
    since simply drops out of view, as a deleted link does."""

    __tablename__ = "noticings"

    title: Mapped[str] = mapped_column(String(200), default="", server_default="")
    body: Mapped[str] = mapped_column(Text, default="", server_default="")
    topic_ids: Mapped[list[str]] = mapped_column(JSON, default=list, server_default="[]")
    starred: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    # What came from it. Changing these doesn't move `version`.
    observation_ids: Mapped[list[str]] = mapped_column(JSON, default=list, server_default="[]")
    premise_ids: Mapped[list[str]] = mapped_column(JSON, default=list, server_default="[]")
    joke_ids: Mapped[list[str]] = mapped_column(JSON, default=list, server_default="[]")
    # Goes up by one on every save that changes it; a save edited from an older version is a
    # conflict, as with observations.
    version: Mapped[int] = mapped_column(Integer, default=1, server_default="1")


class NoticingLog(OwnedMixin, Base):
    """One entry in a noticing's log: what the page held after a change, and what kind of change
    it was. Saves of the same kind within a few minutes update the latest entry instead of adding
    one, so autosaving while you type gives one entry per sitting, not one per pause.

    `kind` is created, added (words put on the end), edited (words changed elsewhere) or title.
    `created_at` is when that sitting began and `updated_at` its last save."""

    __tablename__ = "noticing_log"

    noticing_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("noticings.id", ondelete="CASCADE"), index=True
    )
    kind: Mapped[str] = mapped_column(String(10))
    title: Mapped[str] = mapped_column(String(200), default="")
    body: Mapped[str] = mapped_column(Text, default="")

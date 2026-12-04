"""Request and response shapes for noticings and their log."""

import uuid
from datetime import datetime
from typing import Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.limits import INT_MAX

MAX_BODY = 100_000
MAX_TOPICS = 50


class NoticingIn(BaseModel):
    """A noticing as the app sends it. A field left out keeps what's stored, so a save queued by
    an older app never clears what a newer one added; `body` is always sent."""

    body: str = Field(max_length=MAX_BODY)
    title: str | None = Field(default=None, max_length=200)
    # Any number of joke topics, or none (the default). Left out, what's stored stays.
    topic_ids: list[uuid.UUID] | None = Field(default=None, max_length=MAX_TOPICS)
    starred: bool | None = None
    # Kept only when the noticing is created: something written offline keeps its time.
    created_at: datetime | None = None
    # The version this edit started from. Omitted (a new one, an older app), nothing is checked.
    base_version: int | None = Field(default=None, le=INT_MAX)

    @model_validator(mode="after")
    def has_words(self) -> Self:
        if not self.body.strip() and not (self.title or "").strip():
            raise ValueError("A noticing needs some words")
        return self


class NoticingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    body: str
    topic_ids: list[uuid.UUID]
    starred: bool
    observation_ids: list[uuid.UUID]
    premise_ids: list[uuid.UUID]
    joke_ids: list[uuid.UUID]
    version: int
    created_at: datetime
    updated_at: datetime


class NoticingLogOut(BaseModel):
    """One sitting of changes: what kind, and the title and words as they stood after it."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    kind: str
    title: str
    body: str
    created_at: datetime
    updated_at: datetime

"""Request and response shapes for the Topical Jokes Arena: a story (headline) and its items."""

import uuid
from datetime import datetime
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.limits import INT_MAX

MAX_ITEMS = 300
MAX_TEXT = 20_000
MAX_TITLE = 200


class ArenaItem(BaseModel):
    """A joke (`kind` "joke", a topical try, not a library joke) or a note under the headline.
    Each has an optional title and its words. A joke can be starred (`keep`); a note can be a
    fact to check (`check` "open", then "done"). Fields that don't fit the kind are cleared.

    `title` left out (a save queued by an app from before titles) keeps the stored title."""

    id: uuid.UUID
    kind: Literal["joke", "note"]
    title: str | None = Field(default=None, max_length=MAX_TITLE)
    text: str = Field(default="", max_length=MAX_TEXT)
    keep: bool = False
    check: Literal["open", "done"] | None = None

    @model_validator(mode="after")
    def fits_its_kind(self) -> Self:
        if self.kind == "note":
            self.keep = False
        else:
            self.check = None
        return self


class ArenaItemOut(ArenaItem):
    title: str = ""


class ArenaIn(BaseModel):
    """A story as the app sends it. A field left out keeps what's stored, so a save queued by an
    older app never clears what a newer one added. A new story needs a headline."""

    headline: str | None = Field(default=None, max_length=300)
    link: str | None = Field(default=None, max_length=1000)
    items: list[ArenaItem] | None = Field(default=None, max_length=MAX_ITEMS)
    # Kept only when the story is created: something written offline keeps its time.
    created_at: datetime | None = None
    # The version this edit started from. Omitted (a new one, an older app), nothing is checked.
    base_version: int | None = Field(default=None, le=INT_MAX)

    @model_validator(mode="after")
    def unique_items(self) -> Self:
        if self.headline is not None and not self.headline.strip():
            raise ValueError("A story needs a headline")
        if self.items is not None and len({i.id for i in self.items}) != len(self.items):
            raise ValueError("Two items share an id")
        return self


class ArenaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    headline: str
    link: str
    items: list[ArenaItemOut]
    version: int
    created_at: datetime
    updated_at: datetime

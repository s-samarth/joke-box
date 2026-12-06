"""Request and response shapes for the Topical Jokes Arena: a story (headline) and its items."""

import uuid
from datetime import datetime
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.limits import INT_MAX

MAX_ITEMS = 300
MAX_TEXT = 10_000


class ArenaItem(BaseModel):
    """An attempt (`kind` "joke") or a note under the headline. Attempts can be kept, cut or
    promoted to a joke (`joke_id`); a note can be a fact to check (`check` "open", then "done").
    Fields that don't fit the kind are cleared, so a note never carries a rank or a keep."""

    id: uuid.UUID
    kind: Literal["joke", "note"]
    text: str = Field(default="", max_length=MAX_TEXT)
    keep: bool = False
    cut: bool = False
    joke_id: uuid.UUID | None = None
    check: Literal["open", "done"] | None = None

    @model_validator(mode="after")
    def fits_its_kind(self) -> Self:
        if self.kind == "note":
            self.keep, self.cut, self.joke_id = False, False, None
        else:
            self.check = None
            if self.cut:
                self.keep = False  # cut and kept at once can't both be true; cut wins
        return self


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
    items: list[ArenaItem]
    version: int
    created_at: datetime
    updated_at: datetime

"""The Topical Jokes Arena: headlines with the attempts and notes written under them.

Attempts are not jokes: nothing here touches the jokes table. Promoting an attempt is done by
the app, which creates the joke through /api/jokes and then saves its id on the attempt.
"""

import uuid
from typing import Any

from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from app.auth.deps import CurrentUser, DbSession, find_owned
from app.models import ArenaStory
from app.models.base import written_at
from app.schemas.arena import ArenaIn, ArenaOut
from app.services.clashes import ARENA_CLASH, check_fields
from app.services.trash import move_to_trash

router = APIRouter(prefix="/api", tags=["arena"])


@router.get("/arena", response_model=list[ArenaOut])
def list_stories(user: CurrentUser, db: DbSession) -> list[ArenaStory]:
    """Every story, newest first."""
    query = (
        select(ArenaStory)
        .where(ArenaStory.user_id == user.id)
        .order_by(ArenaStory.created_at.desc())
    )
    return list(db.scalars(query))


def changes(body: ArenaIn) -> dict[str, Any]:
    """The fields this save sets. One left out (an older app) keeps what's stored."""
    fields: dict[str, Any] = {}
    if body.headline is not None:
        fields["headline"] = body.headline.strip()
    if body.link is not None:
        fields["link"] = body.link.strip()
    if body.items is not None:
        fields["items"] = [i.model_dump(mode="json") for i in body.items]
    return fields


@router.put("/arena/{story_id}", response_model=ArenaOut)
def put_story(story_id: uuid.UUID, body: ArenaIn, user: CurrentUser, db: DbSession) -> ArenaStory:
    """Create or update. The client picks the id, so a retried offline save never duplicates."""
    story = find_owned(db, ArenaStory, story_id, user)
    fields = changes(body)
    if story is None:
        if body.headline is None:
            raise HTTPException(422, "A new story needs a headline")
        story = ArenaStory(id=story_id, user_id=user.id, link="", items=[])
        if body.created_at:
            story.created_at = written_at(body.created_at)
        db.add(story)
    else:
        check_fields(story, body.base_version, fields, ARENA_CLASH)
    for name, value in fields.items():
        setattr(story, name, value)
    db.commit()
    db.refresh(story)
    return story


@router.delete("/arena/{story_id}", status_code=204)
def delete_story(story_id: uuid.UUID, user: CurrentUser, db: DbSession) -> None:
    move_to_trash(db, user, ArenaStory, story_id)

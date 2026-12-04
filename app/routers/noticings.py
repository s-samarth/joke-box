"""Noticings: the raw thing you noticed, kept as a page you keep adding to, with its log."""

import uuid
from typing import Any, Literal

from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from app.auth.deps import CurrentUser, DbSession, find_owned, get_owned
from app.models import Noticing, NoticingLog, Topic
from app.models.base import written_at
from app.schemas.noticing import NoticingIn, NoticingLogOut, NoticingOut
from app.services import gone
from app.services.clashes import NOTICING_CLASH, check_fields
from app.services.noticing_log import record
from app.services.trash import move_to_trash

router = APIRouter(prefix="/api", tags=["noticings"])


@router.get("/noticings", response_model=list[NoticingOut])
def list_noticings(user: CurrentUser, db: DbSession) -> list[Noticing]:
    query = select(Noticing).where(Noticing.user_id == user.id).order_by(Noticing.created_at.desc())
    return list(db.scalars(query))


def own_topics(db: DbSession, user: CurrentUser, ids: list[uuid.UUID]) -> list[str]:
    """The topic ids a save asks for, each once. One deleted since the save was made is dropped;
    someone else's is refused (404)."""
    kept: list[str] = []
    for topic_id in dict.fromkeys(ids):
        if gone.deleted(db, Topic, topic_id):
            continue
        get_owned(db, Topic, topic_id, user)
        kept.append(str(topic_id))
    return kept


def changes(body: NoticingIn, topic_ids: list[str] | None) -> dict[str, Any]:
    """The fields this save sets. One left out (an older app) keeps what's stored."""
    fields: dict[str, Any] = {"body": body.body}
    if body.title is not None:
        fields["title"] = body.title.strip()
    if topic_ids is not None:
        fields["topic_ids"] = topic_ids
    if body.starred is not None:
        fields["starred"] = body.starred
    return fields


@router.put("/noticings/{noticing_id}", response_model=NoticingOut)
def put_noticing(
    noticing_id: uuid.UUID, body: NoticingIn, user: CurrentUser, db: DbSession
) -> Noticing:
    """Create or update. The client picks the id, so a retried offline save never duplicates.
    Each save that changes the words or the title goes into the noticing's log."""
    noticing = find_owned(db, Noticing, noticing_id, user)
    topic_ids = own_topics(db, user, body.topic_ids) if body.topic_ids is not None else None
    fields = changes(body, topic_ids)
    before: tuple[str, str] | None = None
    if noticing is None:
        noticing = Noticing(id=noticing_id, user_id=user.id, title="", topic_ids=[])
        noticing.starred = False
        if body.created_at:
            noticing.created_at = written_at(body.created_at)
        db.add(noticing)
    else:
        before = (noticing.title, noticing.body)
        check_fields(noticing, body.base_version, fields, NOTICING_CLASH)
    for name, value in fields.items():
        setattr(noticing, name, value)
    db.flush()
    record(db, noticing, before)
    db.commit()
    db.refresh(noticing)
    return noticing


LinkKind = Literal["observations", "premises", "jokes"]
LINK_PATH = "/noticings/{noticing_id}/links/{kind}/{target_id}"
MAX_LINKS = 200


def set_link(
    db: DbSession, user: CurrentUser, ids: tuple[uuid.UUID, LinkKind, uuid.UUID], on: bool
) -> None:
    """Add or drop one link. Links aren't the noticing's words, so they don't move its version."""
    noticing_id, kind, target_id = ids
    noticing = get_owned(db, Noticing, noticing_id, user)
    column = {"observations": "observation_ids", "premises": "premise_ids", "jokes": "joke_ids"}
    links: list[str] = list(getattr(noticing, column[kind]) or [])
    target = str(target_id)
    if on == (target in links):
        return  # already as asked: a retried offline save changes nothing
    if on and len(links) >= MAX_LINKS:
        raise HTTPException(422, "That noticing has as many links as it can hold")
    setattr(noticing, column[kind], [*links, target] if on else [i for i in links if i != target])
    db.commit()


@router.put(LINK_PATH, status_code=204)
def link_noticing(
    noticing_id: uuid.UUID, kind: LinkKind, target_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> None:
    """Note that an observation, premise or joke came from this noticing."""
    set_link(db, user, (noticing_id, kind, target_id), on=True)


@router.delete(LINK_PATH, status_code=204)
def unlink_noticing(
    noticing_id: uuid.UUID, kind: LinkKind, target_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> None:
    """Forget that an observation, premise or joke came from this noticing."""
    set_link(db, user, (noticing_id, kind, target_id), on=False)


@router.get("/noticings/{noticing_id}/log", response_model=list[NoticingLogOut])
def noticing_log(noticing_id: uuid.UUID, user: CurrentUser, db: DbSession) -> list[NoticingLog]:
    """What changed on a noticing, newest first."""
    get_owned(db, Noticing, noticing_id, user)
    query = (
        select(NoticingLog)
        .where(NoticingLog.noticing_id == noticing_id, NoticingLog.user_id == user.id)
        .order_by(NoticingLog.updated_at.desc(), NoticingLog.created_at.desc())
    )
    return list(db.scalars(query))


@router.delete("/noticings/{noticing_id}", status_code=204)
def delete_noticing(noticing_id: uuid.UUID, user: CurrentUser, db: DbSession) -> None:
    move_to_trash(db, user, Noticing, noticing_id)

"""The log of a noticing: one entry per sitting of changes, like a commit log.

The page shows only the words; the log keeps what changed and when. Autosave sends a save a
moment after each pause, so saves of the same kind within SITTING update the newest entry
rather than adding one. Words put on the end are "added"; words changed anywhere else are
"edited"; a new title alone is "title".
"""

from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Noticing, NoticingLog
from app.models.base import utcnow

SITTING = timedelta(minutes=10)


def kind_of(old_title: str, old_body: str, title: str, body: str) -> str | None:
    """What a change did, or None when it changed neither the words nor the title."""
    if body != old_body:
        return "added" if body.startswith(old_body.rstrip()) else "edited"
    return "title" if title != old_title else None


def newest(db: Session, noticing: Noticing) -> NoticingLog | None:
    query = (
        select(NoticingLog)
        .where(NoticingLog.noticing_id == noticing.id)
        .order_by(NoticingLog.updated_at.desc(), NoticingLog.created_at.desc())
        .limit(1)
    )
    return db.scalar(query)


def joins(last: NoticingLog, kind: str) -> bool:
    """Does a change of this kind belong to the last entry's sitting? Adding straight after
    writing it counts as the same sitting as creating it."""
    same = last.kind == kind or (last.kind == "created" and kind == "added")
    return same and utcnow() - last.updated_at < SITTING


def record(db: Session, noticing: Noticing, before: tuple[str, str] | None) -> None:
    """Log a save. `before` is the title and words as they were, or None for a new noticing."""
    if before is None:
        kind: str | None = "created"
    else:
        kind = kind_of(*before, noticing.title, noticing.body)
    if kind is None:
        return
    last = newest(db, noticing) if before is not None else None
    if last is not None and joins(last, kind):
        last.title, last.body, last.updated_at = noticing.title, noticing.body, utcnow()
        return
    db.add(
        NoticingLog(
            user_id=noticing.user_id,
            noticing_id=noticing.id,
            kind=kind,
            title=noticing.title,
            body=noticing.body,
        )
    )

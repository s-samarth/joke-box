"""Library tools: the overview, jokes and premises."""

import uuid
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.connector.jokes import (
    NOT_SURE,
    brief,
    chain_order,
    detail,
    load_names,
    rewrite_counts,
    sets_by_joke,
    topic_name,
    user_jokes,
)
from app.connector.notebook import observations_behind
from app.connector.origins import voice_notes_behind
from app.connector.show_record import EMPTY, records
from app.connector.text import clip, matches, same_name
from app.models import (
    ArenaStory,
    CraftArea,
    CraftNote,
    Joke,
    JokeCluster,
    JokeType,
    Noticing,
    Observation,
    PerformanceLog,
    Premise,
    Setlist,
    Status,
    Topic,
    User,
)
from app.schemas.premises import OLD_NAMES


def count(db: Session, model: Any, user: User) -> int:
    return db.scalar(select(func.count()).select_from(model).where(model.user_id == user.id)) or 0


def overview(db: Session, user: User) -> dict[str, Any]:
    """What's in JokeBox, with counts, so Claude knows where to look."""
    jokes = user_jokes(db, user)
    per_topic: dict[uuid.UUID, int] = {}
    per_sub: dict[uuid.UUID, int] = {}
    for j in jokes:
        per_topic[j.topic_id] = per_topic.get(j.topic_id, 0) + 1
        if j.subtopic_id:
            per_sub[j.subtopic_id] = per_sub.get(j.subtopic_id, 0) + 1
    topics = db.scalars(select(Topic).where(Topic.user_id == user.id).order_by(Topic.position))
    areas = db.scalars(
        select(CraftArea).where(CraftArea.user_id == user.id).order_by(CraftArea.position)
    )
    notes_per_area: dict[uuid.UUID, int] = {}
    for area_id in db.scalars(select(CraftNote.area_id).where(CraftNote.user_id == user.id)):
        notes_per_area[area_id] = notes_per_area.get(area_id, 0) + 1
    return {
        "jokes": len(jokes),
        "topics": [
            {
                "name": t.name,
                "jokes": per_topic.get(t.id, 0),
                "subtopics": [{"name": s.name, "jokes": per_sub.get(s.id, 0)} for s in t.subtopics],
            }
            for t in topics
        ],
        "premises": count(db, Premise, user),
        "clusters": count(db, JokeCluster, user),
        "sets": count(db, Setlist, user),
        "shows_logged": count(db, PerformanceLog, user),
        "noticings": count(db, Noticing, user),
        "arena_stories": count(db, ArenaStory, user),
        "observations": count(db, Observation, user),
        "craft_areas": [{"name": a.name, "notes": notes_per_area.get(a.id, 0)} for a in areas],
        "statuses": list(db.scalars(select(Status.name).where(Status.user_id == user.id))),
        "types": sorted(db.scalars(select(JokeType.name).where(JokeType.user_id == user.id))),
    }


def get_jokes(db: Session, user: User, ids: list[str]) -> dict[str, Any]:
    """Full detail for up to 20 jokes. Ids that aren't yours, are in the Trash or aren't ids at
    all are listed as not found; more than 20 is refused, so none go missing unsaid."""
    if len(ids) > 20:
        raise ValueError(f"That's {len(ids)} ids: ask for at most 20 at a time.")
    names = load_names(db, user)
    jokes = {j.id: j for j in user_jokes(db, user)}
    sets, rewrites = sets_by_joke(db, user), rewrite_counts(db, user)
    wanted = [maybe_id(i) for i in ids]
    done = records(db, user, (i for i in wanted if i in jokes))
    behind, voices = observations_behind(db, user), voice_notes_behind(db, user)
    return {
        "jokes": [
            detail(jokes[i], names, jokes, sets, rewrites)
            | {"shows": done.get(i, EMPTY), "from_observations": behind.get(str(i), [])}
            | {"from_voice_notes": voices.get(str(i), [])}
            for i in wanted
            if i in jokes
        ],
        "not_found": [raw for raw, i in zip(ids, wanted, strict=True) if i not in jokes],
    }


def list_premises(
    db: Session,
    user: User,
    query: str = "",
    topic: str = "",
    status: str = "",
    min_strength: int = 1,
) -> dict[str, Any]:
    names = load_names(db, user)
    counts: dict[uuid.UUID, int] = {}
    for premise_id in db.scalars(select(Joke.premise_id).where(Joke.user_id == user.id)):
        if premise_id:
            counts[premise_id] = counts.get(premise_id, 0) + 1
    rows = db.scalars(select(Premise).where(Premise.user_id == user.id).order_by(Premise.position))
    found = [
        {
            "id": str(p.id),
            "take": p.take,
            "topic": topic_name(names, p.topic_id),
            "jokes": counts.get(p.id, 0),
            "status": p.status,
            "strength": p.strength,
            "notes": clip(p.notes, 240),
            "extra_notes": clip(p.extra_notes, 240),
            "vibe": names.personas.get(p.persona or "", NOT_SURE),
            "generic": p.generic,
        }
        for p in rows
        if matches(query, p.take, p.notes, p.extra_notes)
        and same_name(topic, topic_name(names, p.topic_id))
        and same_name(OLD_NAMES.get(status.strip().lower(), status), p.status)
        and (min_strength <= 1 or (p.strength or 0) >= min_strength)
    ]
    return {"total": len(found), "premises": found}


def get_premise(db: Session, user: User, premise_id: str) -> dict[str, Any]:
    """A premise with its full notes, the observations it came from, and every joke on it, in
    chain order."""
    premise = db.scalar(
        select(Premise).where(Premise.id == parse_id(premise_id), Premise.user_id == user.id)
    )
    if premise is None:
        raise ValueError(f"No premise with id {premise_id}")
    names = load_names(db, user)
    on_it = [j for j in user_jokes(db, user) if j.premise_id == premise.id]
    return {
        "id": str(premise.id),
        "take": premise.take,
        "notes": clip(premise.notes, 8000),
        "extra_notes": clip(premise.extra_notes, 8000),
        "topic": topic_name(names, premise.topic_id),
        "status": premise.status,
        "strength": premise.strength,
        "vibe": names.personas.get(premise.persona or "", NOT_SURE),
        "generic": premise.generic,
        "from_observations": observations_behind(db, user).get(str(premise.id), []),
        "jokes": [
            {**brief(j, names), "follows_id": str(j.follows_id) if j.follows_id else None}
            for j in chain_order(on_it)
        ],
    }


def maybe_id(value: str) -> uuid.UUID | None:
    try:
        return uuid.UUID(value.strip())
    except ValueError:
        return None


def parse_id(value: str) -> uuid.UUID:
    try:
        return uuid.UUID(value.strip())
    except ValueError:
        raise ValueError(f"{value!r} isn't a JokeBox id") from None

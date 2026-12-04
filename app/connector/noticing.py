"""Noticings for the connector: the raw things the comic caught, before they're observations."""

from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.connector.notebook import live_links
from app.connector.text import by_id, clip, ist_date, matches, next_offset, page, same_name
from app.models import Noticing, Observation, Topic, User


def search_noticings(
    db: Session,
    user: User,
    query: str = "",
    topic: str = "",
    starred: bool | None = None,
    limit: int = 25,
    offset: int = 0,
) -> dict[str, Any]:
    """Noticings, most recently changed first, by title and words, topic and star."""
    rows_of_topics = db.execute(select(Topic.id, Topic.name).where(Topic.user_id == user.id))
    topics = {str(k): v for k, v in by_id(rows_of_topics).items()}
    rows = db.scalars(
        select(Noticing).where(Noticing.user_id == user.id).order_by(Noticing.updated_at.desc())
    )

    def names(n: Noticing) -> list[str]:
        return [topics[i] for i in n.topic_ids or [] if i in topics]

    found = [
        n
        for n in rows
        if matches(query, n.title, n.body)
        and (not topic.strip() or any(same_name(topic, t) for t in names(n)))
        and (starred is None or n.starred == starred)
    ]
    shown, total = page(found, limit, offset=offset)
    premises, jokes = live_links(db, user)
    observations = db.scalars(select(Observation.id).where(Observation.user_id == user.id))
    observed = {str(i) for i in observations}
    return {
        "total": total,
        "next_offset": next_offset(offset, shown, total),
        "noticings": [
            {
                "id": str(n.id),
                "title": n.title,
                "text": clip(n.body, 4000),
                "topics": names(n),
                "starred": n.starred,
                "noticed": ist_date(n.created_at),
                "changed": ist_date(n.updated_at),
                "observation_ids": [i for i in n.observation_ids or [] if i in observed],
                "premise_ids": [i for i in n.premise_ids or [] if i in premises],
                "joke_ids": [i for i in n.joke_ids or [] if i in jokes],
            }
            for n in shown
        ],
    }

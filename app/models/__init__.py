"""All tables, imported in one place so Alembic sees every model."""

from app.models.arena import ArenaStory
from app.models.base import Base
from app.models.clusters import JokeCluster
from app.models.connector import ConnectorClient, ConnectorToken
from app.models.craft import CraftArea, CraftNote, NoteKind
from app.models.library import (
    RANDOM_TOPIC,
    Joke,
    JokeType,
    Premise,
    Status,
    Subtopic,
    Topic,
    TypeColor,
    joke_type_links,
)
from app.models.notebook import Observation, ObservationTopic, WritingSession
from app.models.noticing import Noticing, NoticingLog
from app.models.reviews import ShowReview
from app.models.set_fields import SetFieldConfig
from app.models.shows import (
    PerformanceJoke,
    PerformanceLog,
    Setlist,
    SetlistItem,
    SetTag,
    Venue,
    performance_log_topics,
    setlist_tag_links,
)
from app.models.studio import Brainstorm, BrainstormVersion
from app.models.study import Analysis, WatchItem
from app.models.user import User
from app.models.voice import VoiceNote

__all__ = [
    "RANDOM_TOPIC",
    "Analysis",
    "ArenaStory",
    "Base",
    "Joke",
    "JokeCluster",
    "JokeType",
    "Brainstorm",
    "BrainstormVersion",
    "ConnectorClient",
    "ConnectorToken",
    "CraftArea",
    "CraftNote",
    "NoteKind",
    "Noticing",
    "NoticingLog",
    "Premise",
    "Observation",
    "ObservationTopic",
    "PerformanceJoke",
    "PerformanceLog",
    "Setlist",
    "SetlistItem",
    "SetFieldConfig",
    "SetTag",
    "ShowReview",
    "Status",
    "Subtopic",
    "Topic",
    "TypeColor",
    "User",
    "Venue",
    "VoiceNote",
    "WatchItem",
    "WritingSession",
    "joke_type_links",
    "performance_log_topics",
    "setlist_tag_links",
]

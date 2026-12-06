"""The fields each connector tool returns, as the contract test expects them.

The comedy-writer skill is written against these names: change one only on purpose, together
with the tool table in docs/api.md.
"""

import uuid

# A Craft note's or an analysis's body, in parts when it's long.
LONG = {"body", "body_length", "more_from_char"}
BRIEF = {
    "id",
    "setup",
    "punchline",
    "topic",
    "subtopic",
    "premise_id",
    "status",
    "strength",
    "seconds",
    "types",
    "cluster_id",
    "lead",
}
DETAIL = BRIEF | {
    "tag_lines",
    "alt_punchlines",
    "hashtags",
    "notes",
    "premise",
    "clean_rating",
    "language",
    "vibe",
    "generic",
    "follows",
    "followed_by",
    "in_sets",
    "rewrites",
    "cluster",
    "shows",
    "from_observations",
    "from_voice_notes",
}
# A joke in a set's running order.
RUNNING = BRIEF | {
    "place",
    "role",
    "optional",
    "loose",
    "premise",
    "follows_id",
    "vibe",
    "generic",
    "premise_vibe",
}
SET = {
    "id",
    "name",
    "point",
    "status",
    "beat_count",
    "tags",
    "rating",
    "venue",
    "target_seconds",
    "runtime_seconds",
    "jokes",
    "updated",
}
PULSE = {
    "as_of",
    "too_little_yet",
    "where_everything_stands",
    "how_far_ideas_got",
    "narrowest_step",
    "month_on_month",
    "when_you_write",
    "sitting_idle",
    "worth_knowing",
}
CLUSTER = {
    "id",
    "title",
    "notes",
    "lead",
    "topic",
    "versions",
    "discarded",
    "version_ids",
    "shows",
}
# Every tool Claude is offered. A new one goes here, and gets its fields checked.
TOOLS = {
    "jokebox_overview",
    "writing_pulse",
    "search_jokes",
    "get_jokes",
    "list_clusters",
    "list_premises",
    "get_premise",
    "list_sets",
    "get_set",
    "list_shows",
    "log_show",
    "search_noticings",
    "search_arena",
    "search_observations",
    "search_voice_notes",
    "search_brainstorms",
    "get_brainstorm",
    "search_craft",
    "get_craft_notes",
    "search_analyses",
    "get_analysis",
}
BEAT = {
    "cue",
    "description",
    "seconds",
    "starts_at_seconds",
    "labels",
    "status_change",
    "shift_reason",
    "entries",
}
SET_JOKE = {"place", "joke_id", "loose", "guards", "cluster_id", "pinned_version", "bridges_after"}
# The kinds of entry in a beat, and the fields each has.
ENTRIES = {
    "premise": {
        "kind",
        "premise_id",
        "premise",
        "vibe",
        "jokes",
        "only_if_previous_premise_landed",
        "bridges_after",
    },
    "jokes_without_premise": {"kind", "title", "jokes", "bridges_after"},
    "crowd_work": {"kind", "title", "questions", "bridges_after"},
}
QUESTION = {"question", "has_reply", "replies"}


def beats_set(jokes: list[dict[str, str]], premise: str) -> dict[str, object]:
    """A set with one of every kind of entry: a premise, jokes with no premise, crowd work."""
    piece = lambda n: {"id": f"p{n}", "joke_id": jokes[n]["id"], "gate": 1}  # noqa: E731
    question = {"id": "q", "text": "Fake question", "replies": [{"id": "r", "line": "Fake"}]}
    bridge = [{"id": "br", "text": "Fake bridge"}]
    first = piece(0) | {"bridges": bridge}
    entries = [
        {"kind": "premise", "id": "e1", "premise_id": premise, "pieces": [first, piece(1)]},
        {"kind": "jokes", "id": "e2", "title": "Fake bits", "pieces": [piece(2)]},
        {"kind": "crowd", "id": "e3", "title": "Fake", "questions": [question], "bridges": bridge},
    ]
    beat = {"id": "b", "cue": "Fake", "seconds": 90, "labels": {"status": "i-lose"}}
    return {"name": "Fake beats", "point": "Fake point", "beats": [beat | {"entries": entries}]}


ARENA_STORY = {"id", "headline", "link", "written", "changed", "attempts", "notes"}
ARENA_ATTEMPT = {"rank", "text", "kept", "cut", "joke_id"}
ARENA_NOTE = {"text", "fact_check"}


def arena_story(promoted_to: str) -> dict[str, object]:
    """A headline with a cut attempt listed first, a keeper promoted to a joke, and a note."""
    item = lambda kind, **f: {"id": str(uuid.uuid4()), "kind": kind, "text": "Fake", **f}  # noqa: E731
    items = [
        item("joke", cut=True),
        item("joke", keep=True, joke_id=promoted_to),
        item("note", check="open"),
    ]
    return {"headline": "Fake: a city installs a honk meter", "items": items}

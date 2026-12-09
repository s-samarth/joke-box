"""The API keeps the shape the web app (and offline copies of it) relies on.

`tests/api_contract.json` is the agreed contract. These fail when the code drifts from it, so
every change to the API is a deliberate, reviewed change to that file. See `tests/api_contract.py`.
"""

from tests.api_contract import build, new_required, stored


def test_the_api_matches_the_agreed_contract() -> None:
    """If this fails after a change you meant, run `uv run python -m tests.api_contract`."""
    current, agreed = build(), stored()
    for part in ("routes", "sent", "models"):
        assert current[part] == agreed[part], f"The API's {part} changed: see the docstring"


def test_nothing_the_app_sends_gains_a_required_field() -> None:
    """A save queued offline by an older app doesn't send fields added since. A new field must
    be optional on the way in, with missing meaning "unchanged" (AGENTS.md)."""
    assert new_required(stored(), build()) == []


def test_the_contract_check_spots_a_new_required_field() -> None:
    """The guard above would really fire: a made-up required field on a model the app sends."""
    old = stored()
    name = old["sent"][0]
    new = {**old, "models": {**old["models"], name: {**old["models"][name]}}}
    new["models"][name]["required"] = [*old["models"][name]["required"], "made_up_field"]
    assert new_required(old, new) == [f"{name}.made_up_field"]

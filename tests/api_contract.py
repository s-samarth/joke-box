"""The API contract: every route and the shape of what it takes and returns, in a short form.

The web app (and any copy of it still open on a phone, with saves queued offline) relies on
these shapes. `tests/api_contract.json` keeps the agreed version, so a change to it shows up
in a PR's diff instead of only in the code. To accept a change on purpose:

    uv run python -m tests.api_contract

It refuses to add a required field to anything the app sends (see `new_required`), because a
save queued by an older app won't carry it. Make the field optional instead (AGENTS.md: a field
left out of a save keeps what's stored).
"""

import json
import sys
from pathlib import Path
from typing import Any

SNAPSHOT = Path(__file__).with_name("api_contract.json")
REF = "#/components/schemas/"
Schema = dict[str, Any]


def type_of(schema: Schema) -> str:
    """A JSON schema as a short type, like `string | null` or `list[JokeOut]`."""
    if "$ref" in schema:
        return str(schema["$ref"]).removeprefix(REF)
    for key in ("anyOf", "oneOf"):
        if key in schema:
            return " | ".join(type_of(s) for s in schema[key])
    if "enum" in schema:
        return " | ".join(json.dumps(v) for v in schema["enum"])
    if "const" in schema:
        return json.dumps(schema["const"])
    kind = schema.get("type", "any")
    if kind == "array":
        return f"list[{type_of(schema.get('items', {}))}]"
    if kind == "object" and isinstance(schema.get("additionalProperties"), dict):
        return f"dict[str, {type_of(schema['additionalProperties'])}]"
    return f"{kind}:{schema['format']}" if "format" in schema else str(kind)


def shape(schema: Schema) -> Schema:
    """A model's fields with their types, and which ones must be sent."""
    fields = schema.get("properties", {})
    return {
        "fields": {name: type_of(field) for name, field in sorted(fields.items())},
        "required": sorted(schema.get("required", [])),
    }


def body_schema(operation: Schema) -> Schema | None:
    content = operation.get("requestBody", {}).get("content", {})
    for media in content.values():
        return dict(media.get("schema", {}))
    return None


def response_schema(operation: Schema) -> Schema | None:
    for code, answer in sorted(operation.get("responses", {}).items()):
        if code.startswith("2"):
            for media in answer.get("content", {}).values():
                return dict(media.get("schema", {}))
    return None


def route(operation: Schema) -> Schema:
    """What one route takes (path, query, body) and gives back."""
    entry: Schema = {}
    for where in ("path", "query"):
        params = [p for p in operation.get("parameters", []) if p.get("in") == where]
        if params:
            entry[where] = {
                p["name"] + ("" if p.get("required") else "?"): type_of(p.get("schema", {}))
                for p in params
            }
    if (body := body_schema(operation)) is not None:
        entry["body"] = type_of(body)
    if (answer := response_schema(operation)) is not None:
        entry["returns"] = type_of(answer)
    return entry


def refs_in(value: Any) -> set[str]:
    """Every model a piece of schema names, at any depth."""
    if isinstance(value, dict):
        found = {str(value["$ref"]).removeprefix(REF)} if "$ref" in value else set()
        return found.union(*(refs_in(v) for v in value.values()))
    if isinstance(value, list):
        return set().union(*(refs_in(v) for v in value))
    return set()


def sent_models(spec: Schema) -> list[str]:
    """Models the app sends in a body, and every model nested inside those."""
    models = spec["components"]["schemas"]
    todo = set().union(
        *(refs_in(body_schema(op) or {}) for ops in spec["paths"].values() for op in ops.values())
    )
    seen: set[str] = set()
    while todo:
        name = todo.pop()
        if name not in seen:
            seen.add(name)
            todo |= refs_in(models.get(name, {}))
    return sorted(seen)


def build() -> Schema:
    """The contract as it stands in the code right now."""
    from app.main import app

    spec = app.openapi()
    routes = {
        f"{method.upper()} {path}": route(op)
        for path, ops in spec["paths"].items()
        for method, op in ops.items()
    }
    return {
        "routes": dict(sorted(routes.items())),
        "sent": sent_models(spec),
        "models": {name: shape(s) for name, s in sorted(spec["components"]["schemas"].items())},
    }


def new_required(old: Schema, new: Schema) -> list[str]:
    """Fields that became required on a model the app already sent before this change."""
    grown = []
    for name in old["sent"]:
        if name in new["models"] and name in old["models"]:
            before = set(old["models"][name]["required"])
            grown += [f"{name}.{f}" for f in new["models"][name]["required"] if f not in before]
    return sorted(grown)


def stored() -> Schema:
    return dict(json.loads(SNAPSHOT.read_text()))


def write(contract: Schema) -> None:
    SNAPSHOT.write_text(json.dumps(contract, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    current = build()
    grown = new_required(stored(), current) if SNAPSHOT.exists() else []
    if grown:
        sys.exit(f"Not written: these became required, which old queued saves don't send: {grown}")
    write(current)
    routes, models = len(current["routes"]), len(current["models"])
    print(f"Wrote {SNAPSHOT.name}: {routes} routes, {models} models")

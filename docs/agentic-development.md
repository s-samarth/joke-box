# Building JokeBox with coding agents

JokeBox is built almost entirely by coding agents. This page is how we keep that predictable: what
the code itself enforces, what is still left to an agent's judgment, and why. Read it before
adding a rule to AGENTS.md.

**The one decision rule:** before writing a rule for an agent to remember, ask whether a check
could enforce it instead. A type, a lint rule or a test is followed every time, costs no tokens
to re-read, and needs no one's memory. Only what no tool can decide stays as prose.

## Credits

- **Lauren Tan**: the list of techniques below, which she drew from her AI Engineer talk and
  shared on X. Her point: most of what makes agents reliable is pushing their judgment into
  determinism, with code you own and can read, and evaluating the small part that stays
  judgment. The best "factories", she wrote, are the ones you design and build yourself.
- **Samarth Saraswat** (JokeBox's author): the practices in
  [How JokeBox already worked](#how-jokebox-already-worked), which were in place before her list
  and which it confirmed. These include docs as part of every change, the read-first table, the
  offline-save rule, the budget rules for the live site, and reading a change's history before
  deleting anything.

## The techniques, and where JokeBox stands

Lauren Tan's list, grouped her way. **Have** means it's in the repo, **later** means it would help
but isn't built, and **skip** means it doesn't fit a one-person app on a free plan.

| Group | Technique | JokeBox |
|---|---|---|
| Codebase shape | Types; making illegal states unrepresentable | **Have:** mypy strict, TypeScript strict, Pydantic models with `Literal` kinds and bounds |
| | Deep modules, clear boundaries | **Have:** `app/services/` holds the logic, routers stay thin, `features/<area>/` in the web app |
| | Codemods (syntax-tree edits) | **Later**, for a rename across the app |
| | Delete dead code so agents can't copy it | **Have:** PR #236, with every removal checked against its history first |
| Static analysis | Type checking, lint, formatters | **Have:** ruff, ruff format, mypy, tsc, oxlint with warnings denied, all in CI |
| | Architecture and import rules | **Have:** the connector never loads at startup (`test_connector_lazy.py`); files stay under 200 lines (`test_file_sizes.py`) |
| | Dead code and unused exports | **Have, on demand:** vulture and knip, run once, not in CI |
| Testing | Integration and end-to-end tests | **Have:** most backend tests drive the real API on real Postgres. **Later:** browser end-to-end tests |
| | Snapshot and golden tests | **Have:** the API contract (`tests/api_contract.json`), the connector's fields (`connector_fields.py`) |
| | Differential tests (two implementations agree) | **Have:** `web/src/test/parity/`, cases run by both the server and the browser |
| | Contract tests | **Have:** the API contract and the connector contract |
| | Property-based tests, fuzzing | **Later:** set beats and save clashes are the best candidates |
| | Mutation testing | **Have, by hand:** each new check was shown to fail with its rule broken on purpose. **Later:** a tool, on demand |
| Formal methods | TLA+, Lean, Z3 | **Skip.** They prove distributed protocols. JokeBox's one real concurrency problem, offline saves clashing, is handled by versions and covered by tests |
| Runtime | Assertions, invariants | **Have:** database constraints, `alembic check`, ownership checks in `get_owned` and `find_owned` |
| | Simulation testing, record and replay | **Skip** at this size |
| | Tracing, feature flags, canaries | **Mostly skip:** each costs Vercel CPU on the free plan. Exception: a temporary request trace to find a bug, removed after (PRs #233 and #237) |
| Feedback loop | CI gates, reproducible builds | **Have:** `uv --locked`, `npm ci`, Postgres 18 in CI, migrations applied, rolled back and re-applied |
| | Fast test loop | **Have:** the schema is built once per run (CI went from about 4 minutes to 1.5) |
| | Evals for rules and skills | **Later**, for the comedy-writer skill that reads JokeBox |
| Agent judgment | Rules, skills, review | **Have:** AGENTS.md, kept for what no check can decide (below) |

## How JokeBox already worked

Samarth's practices, from before this list. Several are checks now; the rest are judgment.

- **AGENTS.md is the instructions file, and it starts with a read-first table** that sends each
  area of the code to the doc to read. `CLAUDE.md` only points to it.
- **Docs are part of the change.** A change isn't done until the docs it affects say the same
  thing, including the why: decisions with the alternatives rejected
  ([architecture.md](architecture.md)), and failure modes so the same bug never bites twice.
- **One branch and one PR per change, merged only on green CI**, with a history that says why
  each change was made, so a later agent can follow it.
- **A field left out of a save keeps what's stored.** Phones keep saves queued offline, and an
  older app doesn't send new fields. Now enforced by `test_api_contract.py`.
- **Every query is scoped to the signed-in user.** Now enforced by `test_isolation.py`.
- **Migrations are append-only**, enforced in CI: a merged migration can't change.
- **Change a rule worked out twice on both sides together.** Now enforced by the parity cases.
- **Only made-up material** in tests, seeds and screenshots, never the comic's real jokes.
- **Ask before adding a dependency**, and check its maintenance and security record first.
- **Respect the live site's budget.** Never poll it, add no keep-warm pingers, and remember that
  every merge deploys. Free-plan limits stop a feature for up to a month.
- **Debug with evidence, not guesses.** When a fix doesn't work, add a temporary trace before
  trying another guess, then remove it.
- **Read a change's history before deleting anything.** Code that looks dead can be holding up
  old offline saves or a past fix. Read its commits and PRs, check the behaviour, and remove it
  only when certain. When unsure, keep it.
- **Measure before trimming.** Coverage overlap and unused-code reports give the candidates. A
  person or agent reading each one makes the call.

## What stays agent judgment

These are left to AGENTS.md and review, because no check can decide them: whether a screen
does its job for the comic, wording and tone, which trade-off to make on the free plan, and
whether a deletion is safe once the tools have flagged it. Keep these rules short. When a
mistake repeats, first ask whether a check could catch it.

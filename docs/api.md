# API reference

A JSON API under `/api`, served from the same origin as the app. Running locally
(`APP_ENV=local`), interactive docs are at http://localhost:8000/api/docs.

## Rules that apply to every endpoint

- **Auth:** a signed `jokebox_session` cookie, set by `/auth/google/callback` (or `/auth/dev-login`
  locally). Without it, every `/api` route except `GET /health` answers **401**.
- **CSRF:** every request that isn't GET, HEAD or OPTIONS must send `X-Requested-With: jokebox`,
  or it gets **403**.
- **Ownership:** rows are always scoped to the signed-in user. Another user's id answers **404**.
- **Upserts:** most resources are created and updated with `PUT /api/<resource>/<id>`, where the
  client picks the UUID. Repeating the same request is safe.
- **Deletes** answer **204**, including when the row is already gone (so a replayed offline delete
  succeeds). Most deletes move the row to the Trash (see below); organisers are erased.
- **In the Trash:** a save to a row in the Trash answers **410**. Put it back, then retry.
- **Lists** return the whole collection. Filtering, searching, sorting and totals happen in the
  browser, so they work offline.
- **Errors:** `{"detail": "message"}`. 409 means a name clash (for example a topic name already in
  use) and 422 means a validation error. Text holding the NUL character answers 422 (Postgres
  can't store it).
- **Saves that waited:** a save naming something deleted since it was made (a topic, subtopic,
  observation kind, Craft area or kind, or a technique emptied from the Trash) isn't refused: it
  goes where the delete moved things (Random, Subtopic unknown, the note's new area) or to none.
  Renaming or merging a status or type, and moving a venue's shows and sets, move each row's
  version on, so a save from before (naming the old one) is a clash instead of bringing it back.
  Bulk moves like these keep each row's `updated_at`.

## Old names

Jokes were called bits until October 2026. Saves can wait on a phone for months, so requests
still accept the old `bit_id` and `bit_ids` for good. Responses use only the new names, and
`/api/bits` is gone. See `app/schemas/legacy.py`.

## System and auth

| Method | Path | Does |
|---|---|---|
| GET | `/health` | `{status, env, version}`. No auth, and no database query, so a pinger can't keep the database awake |
| GET | `/api/me` | The signed-in user: `id, email, display_name, avatar_url, plan, env` |
| POST | `/api/batch` | `{paths: [...]}`, up to 30 list addresses (`/api/name` or `/api/name/name`: no ids, no query). Each runs as its own GET with the caller's cookie and comes back in order as `{status, body}`, exactly as it would alone; an answer that isn't JSON, or past 3.5 MB in all, comes back as `{status: null}` for the app to fetch alone. The app sends lists asked for together this way (`web/src/api/batch.ts`), so one server copy starts instead of one per list |
| POST | `/api/dev/reseed` | Wipes the account and loads the demo data. Local only (404 otherwise) |
| GET | `/auth/google/login` | Redirects to Google (503 if `GOOGLE_CLIENT_ID` isn't set) |
| GET | `/auth/google/callback` | Finishes sign-in, then redirects to `/` or `/login?error=not_invited\|failed` |
| POST | `/auth/logout` | Clears the session |
| GET | `/auth/dev-login?email=` | Signs in without Google. Local only (404 otherwise) |

## Library

| Method | Path | Body / notes |
|---|---|---|
| GET | `/api/topics` | Topics with their subtopics (`{id, name, is_system}`), in your order; Random (`is_system`) first, and in each topic its **Subtopic unknown** (`is_system`) last |
| POST | `/api/topics` | `{name}` → 201, at the end, with its Subtopic unknown. 409 on a duplicate name |
| PUT | `/api/topics/order` | `{ids}` → 204. Your topics in this order; Random stays first. Unknown ids are skipped and ones left out keep their order after the rest |
| PATCH | `/api/topics/{id}` | `{name}`. The system topic can't be renamed |
| DELETE | `/api/topics/{id}` | Moves its jokes (into Random's Subtopic unknown), premises and show links to Random first. 400 for the system topic |
| POST | `/api/topics/{id}/subtopics` | `{name}` → 201, at the end |
| PUT | `/api/topics/{id}/subtopics/order` | `{ids}` → 204. Same rules as topics |
| PATCH | `/api/subtopics/{id}` | `{name}`. 400 for a topic's Subtopic unknown |
| DELETE | `/api/subtopics/{id}` | Its jokes move to the topic's Subtopic unknown. 400 for the Subtopic unknown itself |
| GET | `/api/types` | `[{id, name, color}]`, colour as `#rrggbb` |
| PUT | `/api/types/color` | `{name, color}`. Works before the type exists, so a new type is coloured before its joke saves |
| PATCH | `/api/types/{id}` | `{name}`. Renaming onto an existing type merges the two |
| DELETE | `/api/types/{id}` | Removed from every joke |
| GET | `/api/statuses` | Draft first (made if the account has none), then in order of `position` |
| POST | `/api/statuses` | `{name}`. Returns the existing status if the name is already used |
| PUT | `/api/statuses/order` | `{ids}`. Draft stays first whatever the order |
| PATCH | `/api/statuses/{id}` | `{name}`. Renaming onto an existing status merges the two. Draft answers 400. The jokes' `updated_at` is left alone |
| DELETE | `/api/statuses/{id}` | Its jokes, the Trash's included, go to Draft. Draft answers 400 |
| GET | `/api/jokes` | Every joke, newest first |
| GET | `/api/jokes/{id}` | One joke |
| PUT | `/api/jokes/{id}` | See below. Creates any new type or status by name, and prunes types no joke uses |
| DELETE | `/api/jokes/{id}` | To the Trash, with its live rewrites; its set places are kept, hidden, and come back with it (see [Trash](#trash)) |

**Joke body (`JokeIn`)**

```json
{
  "setup": "required, non-empty",
  "punchline": "",
  "topic_id": "uuid (yours)",
  "subtopic_id": "uuid in that topic, or null for the topic's Subtopic unknown",
  "types": ["One-Liner"],
  "status": "Draft",
  "strength": "1 to 5, or null for unrated (new jokes); left out, the rating is kept",
  "duration_seconds": 30,
  "hashtags": ["#dating"],
  "tag_lines": ["an extra punch"],
  "alt_punchlines": "optional: other punchlines for the same setup, in order (blank ones dropped); left out, kept as stored",
  "clean_rating": "clean | mild | dirty | null",
  "language": "Hinglish",
  "persona": "optional: its Vibe, an option id from your persona label field (Dominant persona side), or null for Not sure; left out, kept as stored",
  "generic": "optional: true (Generic), false (Non-generic) or null (not answered); left out, kept as stored",
  "comments": "",
  "premise_id": "optional: the premise it rests on (yours, any topic), or null",
  "follows_id": "optional: the joke this one continues from (yours), or null to unlink",
  "cluster_id": "optional: the cluster it's a version in (yours), or null to leave it; left out, it stays where it is",
  "voice_note_ids": "optional: the voice notes it came from (each once, up to 50); left out, kept as stored. Not checked, so a recording still uploading can be named",
  "created_at": "optional, kept only on create and capped at now (imports, and jokes written offline)",
  "base_version": "optional: the version this edit started from"
}
```

The answer includes `version`, which goes up by one on every save that changes the joke; a save
that changes nothing keeps it, so it never puts another device's waiting edit in a clash. With
`base_version`, a save made from an older version that would change the joke answers **409**
("This joke was changed on another device after you edited it.") rather than overwriting;
resending the same edit is fine. Without it, nothing is checked. Sets, sessions, Craft notes,
observations, premises, shows and clusters follow the same rules.

`follows_id` links a joke to the one before it. Many jokes can follow one, so chains branch into
trees. Following itself or a joke that comes after it, or someone else's joke, answers **422**.
Left out of the body (an older app), the link is kept as it is. A link to a joke in the Trash
stays; erasing that joke for good clears it.

The response (`JokeOut`) adds `id`, `created_at` and `updated_at`, and returns `types` and
`status` as names.

### Premises

| Method | Path | Body / notes |
|---|---|---|
| GET | `/api/premises` | Every premise, in your order: `{id, topic_id, take, notes, extra_notes, strength, status, persona, generic, created_at, updated_at}`. `strength` is 1 (Weak) to 5 (Killer) or null (not rated); `status` is Draft, Work in Progress, Stage Ready or Discarded |
| PUT | `/api/premises/{id}` | `{topic_id, take, notes, extra_notes?, strength?, status?, persona?, generic?, created_at?, base_version?}`. `persona` (its Vibe, an option id) and `generic` (true, false or null) left out keep what's stored. On creation the capture time is kept, even after an offline wait. `strength` and `status` left out (an app from before them) keep what's stored; a new premise starts unrated, as a Draft; a `status` outside the four answers 422, except "Testing" (its name until November 2026, still sent by an older app), which is saved as Work in Progress. Create or update by client id. `take` is required (up to 2,000 characters), `notes` and `extra_notes` up to 20,000 each; `extra_notes` left out (an app from before Notes) keeps what's stored. 422 for a topic that isn't yours. The answer includes `version`; with `base_version`, an edit made from an older version that would change it answers **409**, as for jokes. |
| DELETE | `/api/premises/{id}` | To the Trash. Its jokes stay, on no premise, and come back to it when it's put back (unless one moved to another premise meanwhile) |

A joke points at its premise with `premise_id`; a premise doesn't list its jokes.

### Clusters

| Method | Path | Body / notes |
|---|---|---|
| GET | `/api/clusters` | Every cluster: `{id, title, notes, lead_joke_id, version, created_at, updated_at}` |
| PUT | `/api/clusters/{id}` | `{title?, notes?, lead_joke_id?, base_version?}`. Create or update by client id; each field left out keeps what's stored (so picking a lead never undoes a title). The lead is put right on save: a discarded version can't lead while another can (see [data-model.md](data-model.md)). With `base_version`, an edit made from an older version that would change it answers **409** |
| DELETE | `/api/clusters/{id}` | Dissolve: its jokes (the Trash too) go back to being on their own; nothing is deleted. Already gone is 204 |

A joke joins or leaves through its own save (`cluster_id` on `PUT /api/jokes/{id}`; left out, it
stays where it is). It's a version in one cluster at most: a save moving it straight from one
cluster to another is refused (422), so it leaves the first, then joins. Its status, strength, Trash and erasing all keep the lead right, and
a cluster left with no jokes at all goes.

## Rewrites (Studio)

| Method | Path | Body / notes |
|---|---|---|
| GET | `/api/brainstorms` | Every rewrite session, with its `versions` |
| PUT | `/api/brainstorms/{id}` | `{joke_id, title, content, timer_seconds}`. Each save appends a version |
| DELETE | `/api/brainstorms/{id}` | |
| DELETE | `/api/brainstorm-versions/{id}` | Removes one saved version |

## Writing

| Method | Path | Body / notes |
|---|---|---|
| GET | `/api/observations` | Newest first. Each has `kind_id`, `topic_id`, `strength` (1 to 5, or null: not rated), and `premise_ids` and `joke_ids`: what came from it |
| PUT | `/api/observations/{id}` | `{text, extra_notes?, kind_id?, topic_id?, strength?, status?, created_at?, base_version?}`. `strength` left out keeps what's stored; null clears it. `status` is one of a premise's four (Draft to start; "Testing" is saved as Work in Progress); left out, what's stored stays. `extra_notes` is the Notes box (up to 20,000 characters); left out, what's stored stays. `topic_id` is a joke topic (`/api/topics`), `kind_id` one of the kinds below; each must be your own, and one left out keeps what's stored. A `topic_id` of null, or none on a new one, means Random: every observation has a topic. A save with no `kind_id` comes from an app made before kinds: its `topic_id` is read as the kind, and the topic stays. The text must not be blank. `created_at` is kept only on create (imports). The answer includes `version`; with `base_version`, an edit made from an older version that would change it answers **409**, as for jokes. |
| DELETE | `/api/observations/{id}` | |
| PUT | `/api/observations/{id}/links/{premises\|jokes}/{target_id}` | → 204. Notes that a premise or joke came from it. Saying it twice changes nothing, and it doesn't move `version` (links aren't the observation's words), so a link made on one device never makes an edit elsewhere look stale. The app sends it when an observation is added to notes or starts a joke or premise |
| DELETE | `/api/observations/{id}/links/{premises\|jokes}/{target_id}` | → 204. Forgets it; already gone is fine |
| GET | `/api/noticings` | Noticings, newest first: `{id, title, body, topic_ids, starred, observation_ids, premise_ids, joke_ids, version, created_at, updated_at}` |
| PUT | `/api/noticings/{id}` | `{body, title?, topic_ids?, starred?, created_at?, base_version?}`. Creates or saves one. The body or the title must have words. `topic_ids` are joke topics: none or several (up to 50), each your own (404 otherwise); one deleted since it was picked is dropped. Any field left out keeps what's stored. `created_at` is kept only on create. With `base_version`, an edit made from an older version answers **409**, as for jokes. A save that changes the words or title adds to the log (below) |
| PUT | `/api/noticings/{id}/links/{observations\|premises\|jokes}/{target_id}` | → 204. Notes that something came from it; up to 200 of each. Like an observation's links, it doesn't move `version` |
| DELETE | `/api/noticings/{id}/links/{observations\|premises\|jokes}/{target_id}` | → 204. Forgets it; already gone is fine |
| GET | `/api/noticings/{id}/log` | What changed, newest first: `[{id, kind, title, body, created_at, updated_at}]`. `kind` is `created`, `added` (`body` is the words added), `edited` (`body` is the page as it stood) or `title`. One entry per sitting: saves within ten minutes of the newest entry, of the same kind, update it |
| DELETE | `/api/noticings/{id}` | To the Trash. What came from it stays |
| GET | `/api/arena` | Arena stories (topical headlines), newest first: `{id, headline, link, items, version, created_at, updated_at}`. `items` is every joke and note in order: `{id, kind ("joke" or "note"), title, text, keep, check}`. These jokes are topical tries, not library jokes |
| PUT | `/api/arena/{id}` | `{headline?, link?, items?, created_at?, base_version?}`. Creates or saves one, whole. A new one needs a headline; a field left out keeps what's stored, and an item sent without `title` (an older app) keeps its stored title. Item ids must be unique; fields that don't fit an item's kind are cleared (a note's `keep`, a joke's `check`). Titles up to 200, words up to 20,000, up to 300 items. An edit from an older version that changes it → 409 |
| DELETE | `/api/arena/{id}` | To the Trash, with its jokes and notes |
| GET | `/api/observation-topics` | The kinds of observation: `[{id, name}]`, in your order. The path is from when these were the observations' topics |
| POST | `/api/observation-topics` | `{name}` → 201, at the end |
| PUT | `/api/observation-topics/order` | `{ids}` → 204. Same rules as topics |
| PATCH | `/api/observation-topics/{id}` | `{name}` |
| DELETE | `/api/observation-topics/{id}` | Its observations stay, as plain observations |
| GET | `/api/sessions/summaries` | Brainstorm sessions without their ink (`ink_strokes` counts it), newest first. What the app lists |
| GET | `/api/sessions/{id}` | One session with its ink, **gzip-packed** (see below). 404 if it isn't yours, is in the Trash, or doesn't exist yet |
| GET | `/api/sessions` | Every session with all its ink. Kept for older app versions only: all the ink at once outgrows the 4.5 MB response limit |
| PUT | `/api/sessions/{id}` | `{title, content, ink[], ink_pages, timer_seconds, joke_ids[], observation_ids[], technique_id?, base_version?}`, plain or gzip-packed. The technique must be your own craft note. Answers with the summary (no ink), which includes `version`. With `base_version`, an edit made from an older version that would change the session answers **409**, as for jokes; the app then keeps its edit as a new session |
| DELETE | `/api/sessions/{id}` | |

`ink` holds at most 10,000 strokes, each `{color, size, page, points: [[x, y, pressure], …]}`, with
up to 5,000 points per stroke and at most 20 pages (the app adds no more than 8; the server keeps
20 so sessions from before that still save). `x` runs to 2000 on a double-width page.

**Packed bodies** ([packed.py](../app/packed.py), [packed.ts](../web/src/api/packed.ts)): Vercel
refuses requests and responses over 4.5 MB, and a session of dense handwriting is several times
that as JSON. So a body over 64 KB is sent gzip-packed with `Content-Type:
application/x-jokebox-gzip-json` (not `Content-Encoding`, so nothing on the way unpacks or
recounts it), and `GET /api/sessions/{id}` answers the same way. Packed, about 17 pages of dense
handwriting fit. A packed body that unpacks past 64 MB is refused with 413, a damaged one with 400.

## Voice notes

| Method | Path | Body / notes |
|---|---|---|
| GET | `/api/voice-notes` | Newest first; `has_audio` says whether the upload has landed |
| PUT | `/api/voice-notes/{id}` | `{label, hashtags[], duration_seconds, created_at?}`. `created_at` is kept only on create (imports) |
| PUT | `/api/voice-notes/{id}/audio` | Raw bytes with `Content-Type: audio/*`. At most 4 MiB (413 over); 400 if empty; 415 if not audio |
| GET | `/api/voice-notes/{id}/audio` | The recording. `Cache-Control: private, max-age=31536000` |
| DELETE | `/api/voice-notes/{id}` | To the Trash; the recording is deleted only when it's erased. One whose audio never uploaded goes to the Trash the same way |

On a deployment without a Blob store, these answer **503**.

## Performing

| Method | Path | Body / notes |
|---|---|---|
| GET | `/api/venues` | Each with `shows` and `sets`: how many use it |
| POST | `/api/venues` | `{name}`. Returns the existing venue if the name is already used |
| DELETE | `/api/venues/{id}?move_to=` | 409 if shows or sets use it and `move_to` is missing; with `move_to` (another of your venues), they move there first, then the venue is deleted |
| GET | `/api/setlists` | Most recently edited first, with `items`, `venue_name`, `point`, `beats` and `status` ([sets.md](sets.md)). In `beats`, a cluster version that isn't pinned shows the cluster's current lead, and jokes in the Trash are left out. A set from before beats reads as one beat. Each item's `duration_seconds` is its joke's current runtime |
| PUT | `/api/setlists/{id}` | `{name, show_date?, target_seconds, venue_name?, rating?, tag_ids[], items: [{joke_id, duration_seconds, optional}], base_version?}`. `rating` is 1–5 or null. The answer includes `version`; with `base_version`, an edit made from an older version that would change the set answers **409**, as for jokes. The items and tags are replaced as a whole, items in the order sent. An item's `duration_seconds` is stored but not shown: sets always time a joke by the joke's own runtime. Jokes in the Trash keep their places. With `point` and `beats` (the shape is [schemas/set_beats.py](../app/schemas/set_beats.py)), the beats are stored and `items` is worked out from them (each joke once, loose as `optional`), whatever `items` says. Gates are kept within their lists and nest two levels at most (a deeper or overlapping gate folds into the one around it), the first premise of a beat can't be gated, and a premise or cluster deleted meanwhile is let go. A joke that isn't yours answers 422. `status` is Draft, Work in Progress, Stage Ready or Discarded (another answers 422); a new set is a Draft. Without `beats` (an older app), a set's stored beats and point stay as they are, and without `status`, its status |
| DELETE | `/api/setlists/{id}` | To the Trash, with its jokes in order |
| GET | `/api/set-tags` | Your set tags, in order |
| POST | `/api/set-tags` | `{name}`. Goes last. 409 if the name is taken |
| PATCH | `/api/set-tags/{id}` | `{name}`. 409 if the name is taken |
| DELETE | `/api/set-tags/{id}` | Takes it off every set; the sets stay |
| GET | `/api/set-fields` | Your label fields for beats and the top-up limit: `{fields: [{id, name, role, options: [{id, label, group}]}], top_up_seconds}`. Until you save, the defaults (Status, Dominant persona side, Tone, Voice fit; 240 seconds) |
| PUT | `/api/set-fields` | The same shape, saved whole; the last save wins. At most one field with `role` `status` and one with `persona` (422 otherwise) |
| GET | `/api/logs` | Every show, most recent first, with `venue_name`, `topic_ids`, `jokes` (`[{joke_id, result, suggested_result, note}]` in running order; jokes in the Trash left out) and `review` (`{engine_version, events: [{start, end, kind, points, joke_id}]}` for a show logged from a recording by set-review, else null) |
| PUT | `/api/logs/{id}` | `{venue_name, performed_at, duration_seconds, audience_size, rating 1–5, topic_ids[], notes, learned?, laughs?, jokes?, base_version?}`. `learned` is the "What did you learn?" box; left out (an older app), what's stored stays. The answer includes `version` and `learned`. A stale edit that would change the show returns 409. Five zeros mean counted zero laughs. Null means uncounted. Shows have no title (topics say what a show was): a `title` sent by an older app is ignored, and every save clears the old column. A joke's `suggested_result` (set-review's guess) is kept unless sent; the app never sends it, and the laugh timeline is written only through the connector's `log_show`. `laughs` is five counts of 0 or more, or null. `jokes` is up to 200 `{joke_id, result, note?}` in running order, `result` one of `bombed`, `ok`, `killed` or null, `note` a comment of up to 2,000 characters (left out, the comment there stays); each of your jokes once (repeats are dropped). Left out, the show's jokes stay as they are (saves queued by older app versions); a joke in the Trash keeps its place and result |
| DELETE | `/api/logs/{id}` | |

The venue is given by name and created if it's new; it defaults to "Unidentified Venue" (a name
of only spaces counts as none). A `topic_id` that isn't yours answers 422; a `joke_id` that isn't
yours, or no longer exists, is left out.

## Study

| Method | Path | Body / notes |
|---|---|---|
| GET | `/api/watchlist` | In order of `position` |
| PUT | `/api/watchlist/{id}` | `{title, comedian, category, description, url, position, contrast, logic_density, has_a_point, watched}`. Scores are 0–10 or null |
| DELETE | `/api/watchlist/{id}` | |
| GET | `/api/craft-areas` | In your order. Makes the starting areas if you have none |
| POST | `/api/craft-areas` | `{name, description, color, screens[]}`; `color` is a preset name or `#rrggbb`. Goes last. 409 if the name is taken |
| PATCH | `/api/craft-areas/{id}` | Same body; rename, recolour, change screens |
| PUT | `/api/craft-areas/order` | `{ids[]}` in the order you want |
| PUT | `/api/craft-areas/{id}/notes/order` | `{ids[]}`: the area's notes in the order you want, in one request. Ids not in the area are skipped; notes left out keep their order, after. Versions don't change, so a reorder never clashes with an edit. 404 for someone else's area |
| DELETE | `/api/craft-areas/{id}?move_to=<id>` | Its notes move to `move_to` (or your first other area). 400 for your last area |
| GET | `/api/craft-kinds` | In order. Makes the starting four if you have none |
| POST | `/api/craft-kinds` | `{name, behaviour}`. Goes last. 409 if the name is taken |
| PATCH | `/api/craft-kinds/{id}` | Same body; changing the behaviour changes how its notes behave |
| DELETE | `/api/craft-kinds/{id}?move_to=<id>` | Its notes move to `move_to` (or your first other kind). 400 for your last kind |
| GET | `/api/craft-notes` | In order of `position`. Each note carries its kind's `behaviour` |
| PUT | `/api/craft-notes/{id}` | `{title, body, kind_id, area_id, hashtags, source, url, position, performance_log_id?, analysis_id?, created_at?, base_version?}`. The kind, area, show and analysis must be yours. `created_at` is kept only when the note is created. The answer includes `version`; with `base_version`, an edit made from an older version that would change it answers **409**, as for jokes. |
| DELETE | `/api/craft-notes/{id}` | |
| GET | `/api/analyses` | |
| PUT | `/api/analyses/{id}` | `{title, url, body, watch_item_id?}`. The URL must be http(s) or empty |
| DELETE | `/api/analyses/{id}` | |

## Trash

Jokes, rewrites, premises, noticings, Arena headlines, observations, brainstorms, voice notes, sets, shows, analyses,
watchlist routines and craft notes wait here 30 days after they're deleted. `{kind}` is one of
`jokes`, `rewrites`, `premises`, `noticings`, `arena`, `observations`, `brainstorms`, `voice-notes`, `sets`, `shows`,
`analyses`, `watchlist`, `craft-notes`.

| Method | Path | Body / notes |
|---|---|---|
| GET | `/api/trash` | `[{kind, id, title, detail, when, deleted_at, erase_at}]`, by kind, newest first. Erases anything older than 30 days first. A joke's rewrites aren't listed on their own; `detail` says how many go with it |
| POST | `/api/trash/{kind}/{id}/restore` | Puts it back (a joke with its rewrites, and into its sets; a premise with the jokes that rested on it). 404 once erased. 204 if it's not in the Trash |
| DELETE | `/api/trash/{kind}/{id}` | Erases it now (and a voice note's audio). Only acts on things in the Trash |
| DELETE | `/api/trash` | Empties the Trash |

## AI connector (MCP)

`/mcp` is an [MCP](https://modelcontextprotocol.io) server, so any MCP app (Claude, ChatGPT,
Cursor, VS Code, Gemini CLI, Codex) can read your JokeBox while
you write with it. Its instructions tell Claude what a cluster is, and to count one as a single
piece of material. It's in [app/connector/](../app/connector/) and uses the official `mcp` Python
SDK over streamable HTTP, stateless, with JSON replies: each request stands alone, which suits
serverless functions. Only `POST /mcp` is answered (a `GET` gets 405), and the server offers no
subscriptions: both would be streams that a stateless server never writes to, held open until
the function timed out.

**Sign-in** is standard MCP OAuth 2.1 (discovery, dynamic registration, PKCE), built on the SDK's OAuth
endpoints with JokeBox's own storage ([oauth.py](../app/connector/oauth.py),
[tokens.py](../app/connector/tokens.py)):

| Path | What it does |
|---|---|
| `GET /.well-known/oauth-protected-resource/mcp` | Says `/mcp` is protected and that JokeBox itself issues the tokens |
| `GET /.well-known/oauth-authorization-server` | The endpoints below, PKCE `S256`, scopes `read` (the default) and `shows` (logging shows; only set-review asks for it, and the consent page then says it can log shows) |
| `POST /register` | Dynamic client registration. Accepted callbacks: the web apps' own (Claude's `https://claude.ai/api/mcp/auth_callback` and the same on claude.com, ChatGPT's `https://chatgpt.com/connector_platform_oauth_redirect` and `https://platform.openai.com/apps-manage/oauth`, VS Code's `https://vscode.dev/redirect`, Cursor's `https://www.cursor.com/agents/mcp/oauth/callback`, and Gemini's six per-account callbacks, `https://oauth-redirect{,-test,-sandbox}.googleusercontent.com/{r,a}/user_bound_custom-mcp-<id>`: those three hosts over https with a single `/r/` or `/a/` segment, no query. Gemini registers all six at once, and one refused callback refuses the whole registration), loopback addresses (`http://localhost:*`, `127.0.0.1`, `[::1]`, for Claude Code, Gemini CLI, Codex CLI) and an app's own URL scheme such as `cursor://` (RFC 8252). Any other `https`/`http` address, and `javascript:`, `data:`, `file:` and the like, are anything else is `400 invalid_redirect_uri`. A registration over 4,096 characters, or a `client_name` over 100, is `400 invalid_client_metadata`: anyone can register, so the size is capped before it's stored |
| `GET /authorize` | Checks the request, then sends the browser to the consent page. A scope the client didn't register for is dropped, not refused (RFC 6749 §3.3): Gemini registers with no scope (so `read`) and then asks for `read shows`, everything the metadata lists. It signs in with `read`; `shows` stays with set-review, which registers for it (`scope_fit.py`) |
| `GET/POST /oauth/consent` | Sign in (Google, or the dev sign-in locally) and Allow or Don't allow. The page names the app and where it will send you back (its site, or its scheme like `cursor://`), since an app picks its own name. The request travels in the address, signed and good for 10 minutes; the form is tied to you and the request |
| `POST /token` | Code for tokens (PKCE checked), or a refresh token for new ones. A `client_secret_basic` client may send its id only in the `Authorization: Basic` header, as Gemini does: `basic_auth.py` copies it into the form, since the SDK reads `client_id` from the form alone (same for `/revoke`) |
| `POST /revoke` | Ends a sign-in |

- A code works once and lasts 5 minutes. Access tokens last 1 hour; refresh tokens 30 days, and
  each is replaced when used. A used refresh token keeps working for 60 seconds more, so Claude
  can retry if the reply with its replacement was lost; after that a copy stops working.
- Codes and tokens are stored only as SHA-256 hashes.
- `/mcp` without a live token is **401** with a `WWW-Authenticate` header pointing at the
  protected-resource document, which is how Claude knows to sign in.
- Locally the issuer is `http://localhost:8000`; deployed it's `PUBLIC_URL`. Without either (a
  preview with no `PUBLIC_URL`), the connector isn't served. Locally, requests from other sites
  are refused (DNS-rebinding protection), since a web page can reach localhost.

| Method | Path | Body / notes |
|---|---|---|
| GET | `/api/connections` | The apps signed in to your JokeBox (name, last used) |
| DELETE | `/api/connections/{client_id}` | Signs that app out at once: all its tokens for you go |

Every tool reads, except `log_show`, which writes a show (with what was learned there) and needs the `shows` scope: only the comic's set-review engine signs in with it, so Claude's own connection gets an error if it tries. Each tool sees only the user's own rows, and the Trash stays hidden.

| Tool | Returns |
|---|---|
| `jokebox_overview` | Topics and subtopics with joke counts; how many premises, clusters, sets, shows, noticings, observations and Arena stories (`arena_stories`); Craft areas; statuses and types |
| `writing_pulse` | How the writing is going, the same numbers as **Writing pulse** on Activity: `as_of` (today in India), `where_everything_stands` (`observations` and `premises`: each of their four statuses, Draft, Work in Progress, Stage Ready, Discarded; `jokes`: each status in the comic's order, Draft first), `how_far_ideas_got` (of the last 90 days: `step`, `done`, `of`), `narrowest_step` (the step with the lowest share through, once one has 5 in it; else null), `month_on_month` (the last six months: `month`, `pieces_written`, `steps` as above, `still_settling`), `when_you_write` (the last 90 days: `busiest` `day`, `part`, `count`; `of_pieces`; `by_weekday`, each a count per part of the day; null under 10 pieces), `sitting_idle` (`what`, `count`; rows at zero left out), `worth_knowing` (up to two sentences) and `too_little_yet` (fewer than 5 pieces in all). No arguments |
| `search_jokes` | Jokes matching every word of the query (in the setup, punchline, alternate punches, tag lines, hashtags or notes; `#name` finds a hashtag), filtered by topic, subtopic, status, type, strength, premise or `cluster_id` (that cluster's versions only); `leads_only` lists each cluster once, as its lead (or the version that matched when the lead didn't), so versions aren't counted as separate material; short versions, at most 25 a call, with `next_offset` for the next page (null on the last). `strength` is null for an unrated joke, and a `min_strength` above 1 leaves those out. Every short version (here and in the premise, set and chain lists) has `cluster_id` (null when it's in no cluster) and `lead` (true for its cluster's lead) |
| `get_jokes` | Up to 20 jokes in full (more is refused; an id that isn't one is listed in `not_found`), with `cluster` (null, or `id`, `title`, `notes` and `versions`: each live version's `id`, `setup`, `status` and `lead`, lead first): tag lines, `alt_punchlines` (other punchlines kept for the same setup, not in use), `vibe` (the persona side it shows, by your option's name, or Not sure), `generic` (true, false, or null: not answered), notes, premise, what it follows and what follows it, the sets it's in, its rewrites, and `shows`: its record at logged shows (`shows_done`, `killed`, `ok`, `bombed`, `last_done`). `from_observations` lists the observations it came from and `from_voice_notes` (`id`, `label`) the voice notes, Trash left out |
| `list_clusters` | Clusters (versions of one joke kept together), the most versions first, narrowed by words (title, notes or a version's words), `topic` (a version in it) or `min_versions`: `id`, `title`, `notes`, `lead` (`id`, `setup`), `topic`, `versions`, `discarded`, `version_ids` (lead first, to open with `get_jokes`) and `shows` (the versions' records added up: `shows_done`, `killed`, `ok`, `bombed`, `last_done`). 25 a call, with `next_offset`. A cluster with every version in the Trash isn't listed |
| `list_premises`, `get_premise` | Premises with their joke counts, `status`, `strength`, `vibe` (by name, or Not sure) and `generic` (true, false or null), narrowed by words, `topic`, `status` or `min_strength`; each with `notes` and `extra_notes` shortened; one premise with its full `notes` (why it's true) and `extra_notes` (the Notes box), `from_observations` (`id`, `text` of each observation it came from) and jokes in chain order |
| `list_sets`, `get_set` | Sets: `id`, `name`, `point` (null if none), `status` (Draft, Work in Progress, Stage Ready or Discarded), `tags`, `rating`, `venue`, `target_seconds`, `runtime_seconds` (the beats' own times added up; for a set from before beats, its non-optional jokes' runtimes), `beat_count`, `jokes`, `updated`. One set adds `topics` (jokes per topic), `beats` and `running_order`. Each beat ([sets.md](sets.md)) has `cue`, `description`, `seconds`, `starts_at_seconds`, `labels` (field name to option label, or "Not sure"), `status_change` (`turn`: the status crosses neutral, or moves onto or off it; `shift`: another status on the same side; null: the same, Not sure, or the first), `shift_reason` (why the turn: Top-up, Planned turn or Clash; null when not a turn or none given) and `entries`. An entry is a `premise` (`premise_id`, `premise`, `vibe` (the premise's Vibe, as on `get_premise`; null with no premise), `only_if_previous_premise_landed`, `jokes`), `jokes_without_premise` (`title`, the name the comic gave the block, or null; `jokes`) or `crowd_work` (`title`, `questions`: `question`, `has_reply`, `replies` of `if_they_say` and `line`). Every entry also has `bridges_after`: the bridges the comic might say after it, into the next block, as text (empty when none). Each joke in an entry has `place` (its place in `running_order`), `joke_id`, `loose`, `guards` (a gate: if it doesn't land, the next `guards` jokes in its list are skipped), `cluster_id`, `pinned_version` and `bridges_after` (bridges after that joke, into the next one). `running_order` is every joke in order, first the opener and last the closer, with each joke's topic, premise, strength and time, `vibe` and `generic` (as on `get_jokes`), `premise_vibe` (its premise's Vibe, as on `get_premise`; null with no premise), plus `loose` (`optional` is kept, the same value, for readers from before beats) |
| `list_shows` | Logged shows with their `show_id`, full `performed_at` timestamp, venue, LPM, rating, topics, notes, `learned` (what the comic learned there), `reviewed_by` (the set-review engine version, or null) and `jokes` (each joke done, in running order: `id`, `setup`, `result` of killed / ok / bombed / null, `suggested_result` and `laugh_points` from set-review or null, `note`), and the LPM across every show that matches. Remarks and `learned` come whole (up to 4,000 characters). The search covers them too. `since` and `until` narrow by IST date; 25 a call, and `next_offset` says where the next page starts |
| `log_show` | **Writes** (scope `shows`, set-review only). A show the comic reviewed with set-review: `performed_at`, `venue`, `topics` (the comic's topic names, any case; one that matches none is refused with the list of topics), `duration_seconds`, `audience_size`, `rating`, `notes` (remarks on the night), `learned` (what the comic learned: saved on the show beside the remarks, as the app's "What did you learn?" does; logging again replaces it, and empty leaves it), `laughs` (five counts), `jokes` (`{joke_id, result, suggested_result, note}` in running order), `engine_version` and `events` (the laugh timeline, seconds from stage start). The jokes' topics are added to the named ones; with none, an existing show keeps its topics and a new one goes under Random. Empty or omitted jokes keep existing joke entries. Pass a `show_id` from `list_shows` to update that show. Unknown IDs are refused; without one, a show at the same `performed_at` is that show again (a retried call isn't a second show). Blank remarks, zero audience and the fallback venue keep their existing values on update, and so do remarks or `learned` cut short by `list_shows` (ending in …). On a hand-logged show's first review, its remarks and `learned` stay, with the review's after them. A `performed_at` that isn't ISO is a readable error. Saved through the same code as `PUT /api/logs/{id}`. Returns `show_id`, `date`, `venue`, `topics`, `learned` (what the show now has, empty if nothing), `lpm`, `jokes_logged`, `events_kept` |
| `search_noticings` | Noticings, the raw things caught before they're observations, most recently changed first: `id`, `title` (often empty), `text` (the whole page, clipped at 4,000 characters), `topics` (joke topic names: none or several), `starred`, `noticed` and `changed`. Narrow by words (title or text), `topic` and `starred`. `observation_ids`, `premise_ids` and `joke_ids` are what came from it (anything in the Trash left out). 25 a call, with `offset` and `next_offset` |
| `search_arena` | The Topical Jokes Arena, newest first: `id`, `headline`, `link`, `written` and `changed` (IST dates), `attempts` (the comic's topical jokes, in their ranked order: `rank`, `title`, `text`, `kept`) and `notes` (`title`, `text`, `fact_check`: null, "open" or "done"). These jokes are not library jokes and never appear in `search_jokes`. Words match the headline, titles, jokes and notes. 25 a call, with `offset` and `next_offset` |
| `search_observations` | Observations, newest first: `id`, `text`, `extra_notes` (the Notes box, often empty; words match it too), `topic` (a joke topic; Random unless filed elsewhere), `kind` ("Observation" unless it has one, like "Set ideas"), `strength` (1 to 5, or null), `status` (a premise's four) and `noted`. Narrow by words, `topic`, `kind`, `min_strength` and `status`. `premise_ids` and `joke_ids` are what came from it and `brainstorm_ids` the brainstorm sessions it's linked to (all empty: not used yet; anything in the Trash is left out). 25 a call, with `offset` and `next_offset` |
| `search_brainstorms` | Brainstorms and Rewrites together, most recently changed first, by title and typed text, with how many notebook pages each Brainstorm has (`handwritten_pages`, 0 when nothing is handwritten; get_brainstorm lists the pages that hold ink). 25 a call, with `offset` and `next_offset`. Linked jokes in the Trash are left out |
| `search_voice_notes` | Voice notes, newest first, matching every word in the label or hashtags: `id`, `label`, `hashtags`, `seconds`, `recorded` (IST date), `uploaded` and `joke_ids` (the jokes written from it). Never the audio. 25 a call, with `offset` and `next_offset` |
| `get_brainstorm` | Any result of `search_brainstorms` in full. A Brainstorm: a JSON block (`kind`, title, typed text, technique, linked jokes and observations, `handwritten_pages`, `pages_shown`, `more_from_page`), then "Page N" and a PNG of each handwritten page, drawn as the app shows it ([ink_image.py](../app/connector/ink_image.py)). Claude reads the handwriting from the images. Pages over a 2.5 MB budget continue with `from_page`. A Rewrite: one JSON block (`kind`, the joke's id and setup, title, typed text). For either kind, `text_length` gives the full character count. Follow `more_from_char` with `from_char` until it is null. Text continuations omit images and return null for the handwritten page list. |
| `search_craft`, `get_craft_notes` | Craft notes (no query lists every title); up to 10 in full. A body over 20,000 characters comes in parts: `body_length` is the whole note, and `more_from_char` (null at the end) is the `from_char` to call again with for the next part. The parts join back exactly |
| `search_analyses`, `get_analysis` | Analyses with the routine each is about, 25 a call with `offset` and `next_offset`; one in full, in parts like a Craft note (`body_length`, `more_from_char`, `from_char`) |

A missing item or a bad id comes back as a tool error Claude can read. To try it locally, run the
app and add `http://localhost:8000/mcp` to an MCP client (for example
`claude mcp add --transport http jokebox http://localhost:8000/mcp`); it opens the consent page,
where the dev sign-in signs you in.

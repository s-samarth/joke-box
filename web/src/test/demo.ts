/**
 * Made-up material for screen tests: a comic who writes about airports and a cat. None of it is
 * real material (AGENTS.md). One of everything a screen shows: a cluster with two versions, a
 * premise with a gate, a set of two beats with a bridge, a turn and crowd work, a logged show.
 */
import type { Cluster } from '../api/clusters'
import type { Premise } from '../api/premises'
import { DEFAULT_SET_FIELDS } from '../api/setFields'
import { keys } from '../api/queryClient'
import type { Joke, JokeTypeInfo, Named, Observation, PerformanceLog, Setlist, Topic, Venue } from '../api/types'
import type { Seed } from './render'

const at = '2026-11-20T14:30:00Z'
const stamps = { version: 1, created_at: at, updated_at: at }

export const topics: Topic[] = [
  { id: 't-air', name: 'Airports', is_system: false, subtopics: [{ id: 'st-sec', name: 'Security line' }] },
  { id: 't-pets', name: 'Pets', is_system: false, subtopics: [] },
  { id: 't-random', name: 'Random', is_system: true, subtopics: [] },
]
export const types: JokeTypeInfo[] = [{ id: 'ty-one', name: 'One-liner', color: '#6aa0ff' }, { id: 'ty-act', name: 'Act-out', color: '#ff8a5c' }]
export const statuses: Named[] = ['Draft', 'Work in Progress', 'Stage Ready'].map((name) => ({ id: name, name }))

const joke = (id: string, setup: string, punchline: string, more: Partial<Joke> = {}): Joke => ({
  id, setup, punchline, types: [], hashtags: [], tag_lines: [], topic_id: 't-air', subtopic_id: null, premise_id: null,
  strength: null, duration_seconds: 30, clean_rating: null, language: null, follows_id: null, comments: '', status: 'Draft',
  cluster_id: null, ...stamps, ...more,
})

export const jokes: Joke[] = [
  joke('j-shoes', 'Fake setup: the scanner asked for my shoes', 'Fake punch: it kept the left one', { premise_id: 'p-suspect', status: 'Stage Ready', strength: 4, types: ['One-liner'], subtopic_id: 'st-sec', duration_seconds: 45 }),
  joke('j-belt', 'Fake setup: I took off my belt', 'Fake punch: the queue clapped', { premise_id: 'p-suspect', status: 'Work in Progress', duration_seconds: 40 }),
  joke('j-cat-lead', 'Fake setup: my cat reads my emails', 'Fake punch: she replies all', { topic_id: 't-pets', cluster_id: 'c-cat', status: 'Stage Ready', duration_seconds: 50 }),
  joke('j-cat-alt', 'Fake setup: my cat checks my inbox', 'Fake punch: she marks me as spam', { topic_id: 't-pets', cluster_id: 'c-cat' }),
  joke('j-gate', 'Fake setup: the gate changed twice', 'Fake punch: so did my religion', { premise_id: 'p-gate' }),
  joke('j-lone', 'Fake setup: a standalone bit about socks', 'Fake punch: they unionised', { topic_id: 't-random' }),
]
export const byId = (id: string) => jokes.find((j) => j.id === id)!

export const clusters: Cluster[] = [{ id: 'c-cat', title: 'Cat as office worker', notes: 'Made-up cluster notes', lead_joke_id: 'j-cat-lead', ...stamps }]

const premise = (id: string, take: string, more: Partial<Premise> = {}): Premise => ({
  id, take, topic_id: 't-air', notes: '', extra_notes: '', strength: null, status: 'Draft', persona: null, generic: null, ...stamps, ...more,
})
export const premises: Premise[] = [
  premise('p-suspect', 'Fake take: airports treat everyone as a suspect', { notes: 'Fake reason: they search the pilot too', status: 'Stage Ready', strength: 4, persona: 'riled-up', generic: false }),
  premise('p-gate', 'Fake take: gate numbers are a suggestion'),
  premise('p-tossed', 'Fake take: a discarded idea about trolleys', { status: 'Discarded' }),
]

export const observationKinds: Named[] = [{ id: 'k-set', name: 'Set ideas' }]
export const observations: Observation[] = [
  { id: 'o-tray', text: 'Fake note: everyone stacks the grey trays differently', extra_notes: 'Fake extra', kind_id: 'k-set', topic_id: 't-air', premise_ids: ['p-suspect'], joke_ids: ['j-shoes'], strength: 3, status: 'Work in Progress', ...stamps },
  { id: 'o-plain', text: 'Fake note: the cat sits on warm laptops', kind_id: null, topic_id: null, premise_ids: [], joke_ids: [], strength: null, status: 'Draft', ...stamps },
]

const piece = (id: string, joke_id: string, more: { gate?: number; loose?: boolean; cluster_id?: string; bridge?: string } = {}) => ({
  id, joke_id, gate: more.gate ?? 0, loose: more.loose ?? false, cluster_id: more.cluster_id ?? null,
  bridges: more.bridge ? [{ id: `${id}-br`, text: more.bridge }] : [],
})

export const setlist: Setlist = {
  id: 's-demo', name: 'Fake Friday ten', show_date: '2026-12-05', target_seconds: 600, venue_name: 'Made-up Comedy Cellar', rating: null,
  tag_ids: ['tag-open'], point: 'Fake point: travel makes us all suspects', status: 'Work in Progress', ...stamps,
  // As the server sends it: each joke once in running order, loose ones as optional.
  items: [['j-shoes', 45], ['j-belt', 40, true], ['j-gate', 30], ['j-cat-lead', 50], ['j-lone', 30]].map(([joke_id, duration_seconds, optional], position) =>
    ({ joke_id: joke_id as string, duration_seconds: duration_seconds as number, optional: Boolean(optional), position })),
  beats: [
    {
      id: 'b-open', cue: 'Security', description: 'Fake beat notes', seconds: 240, shift_reason: '',
      labels: { status: 'i-win', persona: 'riled-up', tone: 'opinionated' },
      entries: [
        { kind: 'premise', id: 'e-suspect', premise_id: 'p-suspect', gate: false, pieces: [piece('pc-shoes', 'j-shoes', { gate: 1, bridge: 'Fake bridge: anyway, my belt' }), piece('pc-belt', 'j-belt', { loose: true })] },
        { kind: 'premise', id: 'e-gate', premise_id: 'p-gate', gate: true, pieces: [piece('pc-gate', 'j-gate')] },
      ],
    },
    {
      id: 'b-cat', cue: 'Cat', description: '', seconds: 180, shift_reason: '',
      labels: { status: 'we-lose' },
      entries: [
        { kind: 'jokes', id: 'e-hits', title: 'Fake quick hits', pieces: [piece('pc-cat', 'j-cat-lead', { cluster_id: 'c-cat' }), piece('pc-lone', 'j-lone')], bridges: [{ id: 'e-hits-br', text: 'Fake bridge: so, anyone here own a cat?' }] },
        { kind: 'crowd', id: 'e-crowd', title: 'Fake crowd bit', questions: [{ id: 'q1', text: 'Fake question: who flew here?', has_reply: true, replies: [{ id: 'r1', when: 'nobody', line: 'Fake line: brave of you to drive' }] }] },
      ],
    },
  ],
}
export const emptySetlist: Setlist = { ...setlist, id: 's-empty', name: 'Fake blank set', beats: [], items: [], tag_ids: [], status: 'Draft', show_date: null, venue_name: null, point: '' }
export const setTags: Named[] = [{ id: 'tag-open', name: 'Open mic' }]

export const venues: Venue[] = [{ id: 'v-cellar', name: 'Made-up Comedy Cellar', shows: 1, sets: 1 }]
export const logs: PerformanceLog[] = [{
  id: 'l-cellar', version: 1, venue_name: 'Made-up Comedy Cellar', performed_at: '2026-11-21T15:30:00Z', duration_seconds: 420,
  audience_size: 40, rating: 4, topic_ids: ['t-air'], notes: 'Fake remark: the front row was asleep', learned: 'Fake lesson: open with the belt',
  laughs: [2, 3, 1, 0, 1], jokes: [{ joke_id: 'j-shoes', result: 'killed', note: 'Fake note: big laugh' }, { joke_id: 'j-belt', result: 'bombed' }],
  review: null, created_at: at,
}]

/** The whole demo library, ready to put in the cache. */
export const demoSeed = (more: Seed = []): Seed => [
  [keys.topics, topics], [keys.types, types], [keys.statuses, statuses], [keys.jokes, jokes], [keys.clusters, clusters],
  [keys.premises, premises], [keys.observations, observations], [keys.observationKinds, observationKinds],
  [keys.setlists, [setlist, emptySetlist]], [keys.setTags, setTags], [keys.setFields, DEFAULT_SET_FIELDS],
  [keys.venues, venues], [keys.logs, logs], ...more,
]

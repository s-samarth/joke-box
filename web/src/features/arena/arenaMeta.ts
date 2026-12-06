/**
 * The Arena's rules, kept out of the screens so they can be tested: which items are attempts
 * and which are notes, the ranked order, the keep rate, and how old a headline is.
 *
 * Items live in one list. Attempts keep their ranked order among themselves and notes theirs, so
 * putting the two back together (`withAttempts`, `withNotes`) never mixes them up.
 */
import { newId } from '../../api/client'
import type { ArenaItem, ArenaStory } from '../../api/arenaTypes'
import { toIstInput } from '../../lib/time'

export const attemptsOf = (items: ArenaItem[]) => items.filter((i) => i.kind === 'joke')
export const notesOf = (items: ArenaItem[]) => items.filter((i) => i.kind === 'note')
/** The attempts still in the running, in ranked order. */
export const rankedOf = (items: ArenaItem[]) => attemptsOf(items).filter((i) => !i.cut)
export const cutOf = (items: ArenaItem[]) => attemptsOf(items).filter((i) => i.cut)

/** A blank attempt or note. */
export const blankItem = (kind: ArenaItem['kind']): ArenaItem => ({ id: newId(), kind, text: '', keep: false, cut: false, joke_id: null, check: null })

/** A new headline starts with three empty boxes to write in. */
export const startingItems = (): ArenaItem[] => [blankItem('joke'), blankItem('joke'), blankItem('joke')]

/** Every item, with the attempts replaced by these (ranked first, then cut) and the notes kept. */
export const withAttempts = (items: ArenaItem[], attempts: ArenaItem[]): ArenaItem[] =>
  [...attempts.filter((a) => !a.cut), ...attempts.filter((a) => a.cut), ...notesOf(items)]

/** Every item, with the notes replaced by these and the attempts kept. */
export const withNotes = (items: ArenaItem[], notes: ArenaItem[]): ArenaItem[] => [...attemptsOf(items), ...notes]

/** Put the ranked attempts in this order (ids), keeping the cut ones and the notes. */
export function reorder(items: ArenaItem[], ids: string[]): ArenaItem[] {
  const byId = new Map(rankedOf(items).map((i) => [i.id, i]))
  const ranked = ids.map((id) => byId.get(id)).filter((i): i is ArenaItem => Boolean(i))
  return withAttempts(items, [...ranked, ...cutOf(items)])
}

/** Change one item. */
export const patchItem = (items: ArenaItem[], id: string, patch: Partial<ArenaItem>): ArenaItem[] =>
  items.map((i) => (i.id === id ? { ...i, ...patch } : i))

/**
 * Turn an attempt into a note, or a note into an attempt. It goes to the end of its new list,
 * and drops what only the old kind had (a keep, a cut, a check), so it starts fresh there.
 */
export function switchKind(items: ArenaItem[], id: string): ArenaItem[] {
  const item = items.find((i) => i.id === id)
  if (!item) return items
  const rest = items.filter((i) => i.id !== id)
  const moved: ArenaItem = { ...item, kind: item.kind === 'joke' ? 'note' : 'joke', keep: false, cut: false, check: null, joke_id: item.kind === 'joke' ? null : item.joke_id }
  return moved.kind === 'joke' ? withAttempts(rest, [...rankedOf(rest), moved, ...cutOf(rest)]) : [...rest, moved]
}

/** Cut an attempt (it sinks to the bottom, struck through) or bring it back to the end of the ranking. */
export function setCut(items: ArenaItem[], id: string, cut: boolean): ArenaItem[] {
  const item = attemptsOf(items).find((i) => i.id === id)
  if (!item) return items
  const others = attemptsOf(items).filter((i) => i.id !== id)
  const moved = { ...item, cut, keep: cut ? false : item.keep }
  return withAttempts(items, [...others.filter((i) => !i.cut), moved, ...others.filter((i) => i.cut)])
}

/** Written and kept, the keep rate the writers' rooms count. Empty boxes don't count as written. */
export function tally(items: ArenaItem[]) {
  const written = attemptsOf(items).filter((i) => i.text.trim())
  return { written: written.length, kept: written.filter((i) => i.keep && !i.cut).length, promoted: written.filter((i) => i.joke_id).length, notes: notesOf(items).filter((i) => i.text.trim()).length }
}

/** Facts still to check. */
export const openChecks = (items: ArenaItem[]) => notesOf(items).filter((i) => i.check === 'open').length

/** Days since the headline was added, counted in IST calendar days. */
export function ageInDays(createdAt: string, now: Date = new Date()): number {
  const day = (iso: string) => Date.parse(`${toIstInput(iso).slice(0, 10)}T00:00:00Z`)
  return Math.max(0, Math.round((day(now.toISOString()) - day(createdAt)) / 86_400_000))
}

/** How fresh it is: topical material is same day or never. */
export function freshness(createdAt: string, now?: Date): { label: string; tone: 'fresh' | 'stale' | 'old' } {
  const days = ageInDays(createdAt, now)
  if (days === 0) return { label: 'today', tone: 'fresh' }
  if (days === 1) return { label: 'yesterday', tone: 'stale' }
  return { label: `${days} days old`, tone: days <= 3 ? 'stale' : 'old' }
}

/** The colour of each kind of age. */
export const FRESH_TONES = { fresh: 'text-ok', stale: 'text-amber', old: 'text-faint' } as const

export type ArenaFilter = 'all' | 'today' | 'kept' | 'checks'
export const ARENA_FILTERS: Record<ArenaFilter, string> = { all: 'All', today: 'Today', kept: 'Has keepers', checks: 'Facts to check' }
export const arenaFilter = (value: string | null): ArenaFilter => (value && value in ARENA_FILTERS ? (value as ArenaFilter) : 'all')

/** Does a story pass the filter and contain every word searched for? */
export function matchesStory(story: ArenaStory, filter: ArenaFilter, query: string, now?: Date): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const text = [story.headline, story.link, ...story.items.map((i) => i.text)].join(' ').toLowerCase()
  if (!words.every((w) => text.includes(w))) return false
  if (filter === 'today') return ageInDays(story.created_at, now) === 0
  if (filter === 'kept') return tally(story.items).kept > 0
  if (filter === 'checks') return openChecks(story.items) > 0
  return true
}

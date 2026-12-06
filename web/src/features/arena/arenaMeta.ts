/**
 * The Arena's rules, kept out of the screens so they can be tested: which items are jokes and
 * which are notes, the ranked order, what Choose does to it, and how old a headline is.
 *
 * Items live in one list. Jokes keep their ranked order among themselves and notes theirs, so
 * putting the two back together never mixes them up. The jokes here are topical tries, never
 * library jokes.
 */
import { newId } from '../../api/client'
import type { ArenaItem, ArenaStory } from '../../api/arenaTypes'
import { toIstInput } from '../../lib/time'

export const jokesOf = (items: ArenaItem[]) => items.filter((i) => i.kind === 'joke')
export const notesOf = (items: ArenaItem[]) => items.filter((i) => i.kind === 'note')

/** A blank joke or note. */
export const blankItem = (kind: ArenaItem['kind']): ArenaItem => ({ id: newId(), kind, title: '', text: '', keep: false, check: null })

/** Has it any words at all? */
export const isEmpty = (i: Pick<ArenaItem, 'title' | 'text'>) => !i.title.trim() && !i.text.trim()

const firstLine = (text: string) => text.split('\n').map((l) => l.trim()).find(Boolean) ?? ''

/** What an item is called in a list: its title, else its first line. */
export const itemTitle = (i: ArenaItem): string => i.title.trim() || firstLine(i.text) || (i.kind === 'joke' ? 'Empty joke' : 'Empty note')

/** The words under the title in a list, less the first line when it stood in for a title. */
export function itemPreview(i: ArenaItem): string {
  const text = i.text.trim()
  if (i.title.trim()) return text
  const first = firstLine(text)
  return text.slice(text.indexOf(first) + first.length).trim()
}

/** Every item, with the jokes replaced by these and the notes kept. */
export const withJokes = (items: ArenaItem[], jokes: ArenaItem[]): ArenaItem[] => [...jokes, ...notesOf(items)]

/** Every item, with the notes replaced by these and the jokes kept. */
export const withNotes = (items: ArenaItem[], notes: ArenaItem[]): ArenaItem[] => [...jokesOf(items), ...notes]

/** Put the jokes in this order (ids); any not named keep their order after them. */
export function reorder(items: ArenaItem[], ids: string[]): ArenaItem[] {
  const jokes = jokesOf(items)
  const named = ids.map((id) => jokes.find((j) => j.id === id)).filter((j): j is ArenaItem => Boolean(j))
  return withJokes(items, [...named, ...jokes.filter((j) => !ids.includes(j.id))])
}

/**
 * What Choose does: the picked jokes go to the top in the order you gave them, starred; the rest
 * follow in the order they had, unstarred. Picking is starring.
 */
export function applyChoice(items: ArenaItem[], picked: string[]): ArenaItem[] {
  const ordered = reorder(items, picked)
  return ordered.map((i) => (i.kind === 'joke' ? { ...i, keep: picked.includes(i.id) } : i))
}

/** Add an item at the end of its list. */
export const addItem = (items: ArenaItem[], item: ArenaItem): ArenaItem[] =>
  item.kind === 'joke' ? withJokes(items, [...jokesOf(items), item]) : withNotes(items, [...notesOf(items), item])

/** Change one item. */
export const patchItem = (items: ArenaItem[], id: string, patch: Partial<ArenaItem>): ArenaItem[] =>
  items.map((i) => (i.id === id ? { ...i, ...patch } : i))

/** Turn a joke into a note or a note into a joke, at the end of its new list, starting fresh. */
export function switchKind(items: ArenaItem[], id: string): ArenaItem[] {
  const item = items.find((i) => i.id === id)
  if (!item) return items
  const moved: ArenaItem = { ...item, kind: item.kind === 'joke' ? 'note' : 'joke', keep: false, check: null }
  return addItem(items.filter((i) => i.id !== id), moved)
}

/** Jokes written and starred, and notes. Empty ones don't count. */
export function tally(items: ArenaItem[]) {
  const written = jokesOf(items).filter((i) => !isEmpty(i))
  return { written: written.length, kept: written.filter((i) => i.keep).length, notes: notesOf(items).filter((i) => !isEmpty(i)).length }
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
export const ARENA_FILTERS: Record<ArenaFilter, string> = { all: 'All', today: 'Today', kept: 'Has starred', checks: 'Facts to check' }
export const arenaFilter = (value: string | null): ArenaFilter => (value && value in ARENA_FILTERS ? (value as ArenaFilter) : 'all')

/** Does a story pass the filter and contain every word searched for? */
export function matchesStory(story: ArenaStory, filter: ArenaFilter, query: string, now?: Date): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const text = [story.headline, story.link, ...story.items.flatMap((i) => [i.title, i.text])].join(' ').toLowerCase()
  if (!words.every((w) => text.includes(w))) return false
  if (filter === 'today') return ageInDays(story.created_at, now) === 0
  if (filter === 'kept') return tally(story.items).kept > 0
  if (filter === 'checks') return openChecks(story.items) > 0
  return true
}

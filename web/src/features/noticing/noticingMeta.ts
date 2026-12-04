/**
 * Names, filters and sorting for noticings. A noticing needs only words: the title is optional
 * (the first line stands in), topics are any number or none, and the star is a yes or no.
 */
import type { Noticing, NoticingInput, NoticingLogEntry } from '../../api/noticingTypes'
import type { Topic } from '../../api/types'
import { topicName } from '../../lib/jokeMeta'
import { matchesWords } from '../../lib/search'

/** The first line of the words with something on it. */
export const firstLine = (text: string): string => text.split('\n').map((l) => l.trim()).find(Boolean) ?? ''

/** What a noticing is called in a list: its title, else its first line. */
export const titleOf = (n: Pick<Noticing, 'title' | 'body'>): string => n.title.trim() || firstLine(n.body) || 'Untitled noticing'

/** The words under the title in a list: the body, less the first line when that stood in for a title. */
export function previewOf(n: Pick<Noticing, 'title' | 'body'>): string {
  const text = n.body.trim()
  if (n.title.trim()) return text
  const first = firstLine(text)
  return text.slice(text.indexOf(first) + first.length).trim()
}

/** Words added on the end of the page, after a blank line. */
export const appendTo = (body: string, text: string): string => {
  const kept = body.trimEnd()
  return kept ? `${kept}\n\n${text.trim()}` : text.trim()
}

/** The names of a noticing's topics that still exist, in the list's order. */
export const topicNames = (topics: Topic[], ids: string[]): string[] =>
  topics.filter((t) => ids.includes(t.id)).map(topicName)

export type StarFilter = 'all' | 'starred' | 'unstarred'
export const STAR_FILTERS: Record<StarFilter, string> = { all: 'Starred or not', starred: 'Starred', unstarred: 'Not starred' }
export const starFilter = (value: string | null): StarFilter => (value === 'starred' || value === 'unstarred' ? value : 'all')

export interface NoticingFilters {
  query: string
  /** Show noticings under any of these topics; empty means every noticing. */
  topicIds: string[]
  star: StarFilter
}

export function matchesNoticing(n: Noticing, { query, topicIds, star }: NoticingFilters): boolean {
  const topicOk = !topicIds.length || n.topic_ids.some((id) => topicIds.includes(id))
  const starOk = star === 'all' || n.starred === (star === 'starred')
  return topicOk && starOk && matchesWords(query, [n.title, n.body])
}

export type NoticingSort = 'new' | 'old' | 'changed' | 'unchanged'

export const NOTICING_SORTS: Record<NoticingSort, string> = {
  new: 'Newest first', old: 'Oldest first', changed: 'Recently changed', unchanged: 'Least recently changed',
}

/** A sort from the URL (?sort=), or Newest first for none (or one this version doesn't know). */
export const noticingSort = (value: string | null): NoticingSort => (value && value in NOTICING_SORTS ? (value as NoticingSort) : 'new')

/** These noticings in that order (a new array). */
export function sortNoticings(list: Noticing[], sort: NoticingSort): Noticing[] {
  const field = sort === 'new' || sort === 'old' ? 'created_at' : 'updated_at'
  const later = sort === 'new' || sort === 'changed'
  return [...list].sort((a, b) => (later ? b[field].localeCompare(a[field]) : a[field].localeCompare(b[field])))
}

/** "1 observation · 2 jokes", or "" when nothing has come from it yet. */
export function becameLabel(n: Pick<Noticing, 'observation_ids' | 'premise_ids' | 'joke_ids'>): string {
  const parts: [number, string][] = [[n.observation_ids.length, 'observation'], [n.premise_ids.length, 'premise'], [n.joke_ids.length, 'joke']]
  return parts.filter(([count]) => count).map(([count, noun]) => `${count} ${noun}${count === 1 ? '' : 's'}`).join(' · ')
}

/** What an entry changed: the words put on the end, or the page (or title) as it stood. */
export function changeOf(entry: NoticingLogEntry, before: NoticingLogEntry | undefined): string {
  if (entry.kind === 'title') return entry.title || '(no title)'
  if (entry.kind === 'added' && before && entry.body.startsWith(before.body.trimEnd())) return entry.body.slice(before.body.trimEnd().length).trim()
  return entry.body
}


/** The pages Home offers under "Add to": starred ones first, then the most recently changed. */
export function addToChoices(noticings: Noticing[], count = 3): Noticing[] {
  const recent = [...noticings].sort((a, b) => Number(b.starred) - Number(a.starred) || b.updated_at.localeCompare(a.updated_at))
  return recent.slice(0, count)
}

/** A save that puts `text` on the end of a page, or starts a new one with it. */
export const captureInput = (text: string, target: Noticing | null): NoticingInput =>
  target ? { body: appendTo(target.body, text), version: target.version } : { body: text.trim(), created_at: new Date().toISOString() }

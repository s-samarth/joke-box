/** The Topical Jokes Arena: a headline with the jokes and notes under it (app/models/arena.py). */

/**
 * A joke (`kind` 'joke') is a topical try at the headline: not a library joke, and never counted
 * as one. A note is anything else under the headline: an association, a fact, something to check.
 * Both have an optional title and open as their own page.
 */
export interface ArenaItem {
  id: string
  kind: 'joke' | 'note'
  /** Optional; the first line stands in when it's empty. */
  title: string
  text: string
  /** Jokes only: starred (picked in Choose). */
  keep: boolean
  /** Notes only: a fact to check ('open'), then checked ('done'). */
  check: 'open' | 'done' | null
}

export interface ArenaInput {
  /** Needed to create a story; left out of a later save, it stays as stored. */
  headline?: string
  /** Where the story came from. Left out of a save, it stays as stored. */
  link?: string
  /** Every item, in order: jokes in their ranked order, notes in theirs. */
  items?: ArenaItem[]
  created_at?: string
  /** The version this edit started from. Missing: a new one. */
  version?: number
}

export interface ArenaStory {
  id: string
  headline: string
  link: string
  items: ArenaItem[]
  version: number
  created_at: string
  updated_at: string
}

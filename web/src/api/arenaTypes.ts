/** The Topical Jokes Arena: a headline with the attempts and notes under it (app/models/arena.py). */

/**
 * An attempt (`kind` 'joke') is a try at a topical joke: not a joke, and never counted as one.
 * A note is anything else under the headline: an association, a fact, something to check.
 */
export interface ArenaItem {
  id: string
  kind: 'joke' | 'note'
  text: string
  /** Attempts only: a keeper. */
  keep: boolean
  /** Attempts only: cut, kept at the bottom struck through, never deleted. */
  cut: boolean
  /** Attempts only: the joke it was promoted to. */
  joke_id: string | null
  /** Notes only: a fact to check ('open'), then checked ('done'). */
  check: 'open' | 'done' | null
}

export interface ArenaInput {
  /** Needed to create a story; left out of a later save, it stays as stored. */
  headline?: string
  /** Where the story came from. Left out of a save, it stays as stored. */
  link?: string
  /** Every item, in order: attempts in their ranked order, notes in theirs. */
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

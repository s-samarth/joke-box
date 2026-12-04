/** Noticings: the raw thing you caught, before it's an observation (see app/models/noticing.py). */

export interface NoticingInput {
  /** The words: the page you keep adding to. */
  body: string
  /** Optional: the first line stands in when it's empty. Left out of a save, it stays as stored. */
  title?: string
  /** Joke topics, any number or none. Left out of a save, they stay as stored. */
  topic_ids?: string[]
  /** "This has energy, come back to it": not a rating. Left out of a save, it stays as stored. */
  starred?: boolean
  /** Sent when creating, so something written offline keeps the time it was written. */
  created_at?: string
  /** The version this edit started from, sent as the base of the save. Missing: a new one. */
  version?: number
}

export interface Noticing {
  id: string
  title: string
  body: string
  topic_ids: string[]
  starred: boolean
  /** What came from it, linked by the app (see useLinkNoticing). Not sent with a save. */
  observation_ids: string[]
  premise_ids: string[]
  joke_ids: string[]
  version: number
  created_at: string
  updated_at: string
}

/** What one sitting of changes did, and the page as it stood after it. Newest first. */
export interface NoticingLogEntry {
  id: string
  kind: 'created' | 'added' | 'edited' | 'title'
  title: string
  body: string
  created_at: string
  updated_at: string
}

export type NoticingLinkKind = 'observations' | 'premises' | 'jokes'

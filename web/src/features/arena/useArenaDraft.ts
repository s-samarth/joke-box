/**
 * Edit-in-place for one headline and everything under it, saved a moment after you stop typing
 * and at once on a click (a star, a new order, a new joke), when you leave the page or put the app
 * away. The whole story goes in each save, like a page.
 */
import { useEffect, useRef, useState } from 'react'
import type { ArenaItem, ArenaStory } from '../../api/arenaTypes'
import { useSaveArena } from '../../api/arena'
import { onHide } from '../../lib/saveOnHide'

const DELAY = 1000

export interface ArenaDraft {
  headline: string
  link: string
  items: ArenaItem[]
  version: number
}

export function useArenaDraft(story: ArenaStory) {
  const [draft, setDraft] = useState<ArenaDraft>(() => ({ headline: story.headline, link: story.link, items: story.items, version: story.version }))
  const save = useSaveArena()
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pending = useRef<ArenaDraft | null>(null)
  const latest = useRef(draft)
  const mutate = useRef(save.mutate)
  mutate.current = save.mutate

  const flush = () => {
    clearTimeout(timer.current)
    const next = pending.current
    pending.current = null
    // A story can't lose its headline; the last good one stays until you type one again.
    if (next && next.headline.trim()) mutate.current({ id: story.id, input: next })
  }

  /** Change the draft; `now` saves at once instead of after a pause in typing. */
  const update = (change: Partial<ArenaDraft> | ((d: ArenaDraft) => Partial<ArenaDraft>), now = false) => {
    const next = { ...latest.current, ...(typeof change === 'function' ? change(latest.current) : change) }
    latest.current = next
    pending.current = next
    setDraft(next)
    clearTimeout(timer.current)
    if (now) queueMicrotask(flush)
    else timer.current = setTimeout(flush, DELAY)
  }

  /** Change the items, by a rule from arenaMeta. */
  const items = (change: (items: ArenaItem[]) => ArenaItem[], now = false) => update((d) => ({ items: change(d.items) }), now)

  useEffect(() => {
    const stop = onHide(flush)
    return () => {
      stop()
      flush()
    }
    // Only on mount/unmount for this story; flush reads the latest values through refs.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [story.id])

  return { draft, update, items }
}

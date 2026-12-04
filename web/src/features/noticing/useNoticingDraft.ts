/**
 * Edit-in-place for one noticing, saved a moment after you stop typing, and at once when you add
 * to it, leave the page or put the app away: closing abruptly still saves. Each save that changes
 * the words or the title goes into the noticing's log on the server.
 */
import { useEffect, useRef, useState } from 'react'
import type { Noticing, NoticingInput } from '../../api/noticingTypes'
import { useSaveNoticing } from '../../api/noticings'
import { onHide } from '../../lib/saveOnHide'
import { appendTo } from './noticingMeta'

const DELAY = 1200

export type NoticingDraft = Required<Pick<NoticingInput, 'title' | 'body' | 'topic_ids' | 'starred'>> & { version: number }

export function useNoticingDraft(noticing: Noticing) {
  const [draft, setDraft] = useState<NoticingDraft>(() => ({
    title: noticing.title, body: noticing.body, topic_ids: noticing.topic_ids, starred: noticing.starred, version: noticing.version,
  }))
  const save = useSaveNoticing()
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pending = useRef<NoticingDraft | null>(null)
  const mutate = useRef(save.mutate)
  mutate.current = save.mutate

  const flush = () => {
    clearTimeout(timer.current)
    const next = pending.current
    pending.current = null
    // A page with no words and no title can't be saved; the last good one stays until you write more.
    if (next && (next.body.trim() || next.title.trim())) mutate.current({ id: noticing.id, input: next })
  }

  const update = (patch: Partial<NoticingDraft>, now = false) => {
    setDraft((d) => {
      const next = { ...d, ...patch }
      pending.current = next
      return next
    })
    clearTimeout(timer.current)
    // setDraft runs its updater straight away here, so pending holds the change by now.
    if (now) queueMicrotask(flush)
    else timer.current = setTimeout(flush, DELAY)
  }

  /** Put words on the end of the page and save straight away. */
  const append = (text: string) => {
    if (!text.trim()) return
    update({ body: appendTo(pending.current?.body ?? draft.body, text) }, true)
  }

  useEffect(() => {
    const stop = onHide(flush)
    return () => {
      stop()
      flush()
    }
    // Only on mount/unmount for this noticing; flush reads the latest values through refs.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [noticing.id])

  return { draft, update, append }
}

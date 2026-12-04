/**
 * A noticing in a sheet: what you noticed, an optional title, topics (none to start) and the star.
 * New opens it empty; Move to Noticing (on an observation) opens it filled in, so you can edit it
 * before it moves. Saving is queued, so it works offline.
 */
import { Star } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { newId } from '../../api/client'
import type { NoticingInput } from '../../api/noticingTypes'
import { useSaveNoticing } from '../../api/noticings'
import { Button } from '../../components/ui/Button'
import { Field, Input, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { useFeedback } from '../../components/ui/feedbackContext'
import { TopicPicker } from './TopicPicker'

interface Props {
  title: string
  initial: Partial<NoticingInput> & { body: string }
  confirmLabel: string
  /** A line under the fields, such as what moving does. */
  note?: ReactNode
  onClose: () => void
  /** Runs with the new noticing's id once its save is queued. */
  onSaved: (id: string) => void
}

export function NoticingDialog({ title, initial, confirmLabel, note, onClose, onSaved }: Props) {
  const save = useSaveNoticing()
  const { toast } = useFeedback()
  const [name, setName] = useState(initial.title ?? '')
  const [body, setBody] = useState(initial.body)
  const [topicIds, setTopicIds] = useState(initial.topic_ids ?? [])
  const [starred, setStarred] = useState(initial.starred ?? false)
  const ready = Boolean(body.trim() || name.trim())
  const dirty = body !== initial.body || name !== (initial.title ?? '')

  const create = () => {
    if (!ready) return
    const id = newId()
    const input: NoticingInput = { body: body.trim(), title: name.trim(), topic_ids: topicIds, starred, created_at: new Date().toISOString() }
    save.mutateAsync({ id, input }).catch((e: Error) => toast(`Not saved: ${e.message}`))
    onSaved(id)
    onClose()
  }

  return (
    <Modal open onOpenChange={(o) => !o && onClose()} dirty={dirty} title={title} wide
      footer={<Button variant="tape" disabled={!ready} onClick={create}>{confirmLabel}</Button>}>
      <div className="space-y-4">
        <Field label="What did you notice?">
          <Textarea autoFocus rows={5} placeholder="Half a thought is fine. You can add to it later." value={body} onChange={(e) => setBody(e.target.value)} />
        </Field>
        <Field label="Title (optional)">
          <Input placeholder="So it's easy to find again" maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="space-y-1.5">
          <span className="text-sm text-dim">Topics</span>
          <TopicPicker value={topicIds} onChange={setTopicIds} />
        </div>
        <button type="button" aria-pressed={starred} onClick={() => setStarred(!starred)}
          className={`inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm ring-1 ring-rule-strong ${starred ? 'text-tape' : 'text-dim hover:text-paper'}`}>
          <Star size={16} className={starred ? 'fill-tape' : ''} /> {starred ? 'Starred' : 'Star it'}
        </button>
        {note && <p className="text-sm text-faint">{note}</p>}
      </div>
    </Modal>
  )
}

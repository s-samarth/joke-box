/**
 * A new headline: the news in one plain sentence, and a link if there is one. It opens with
 * three empty attempt boxes to write in. Saving is queued, so it works offline.
 */
import { useState } from 'react'
import { newId } from '../../api/client'
import { useSaveArena } from '../../api/arena'
import { Button } from '../../components/ui/Button'
import { Field, Input, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { useFeedback } from '../../components/ui/feedbackContext'
import { startingItems } from './arenaMeta'

export function NewHeadlineDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (id: string) => void }) {
  const save = useSaveArena()
  const { toast } = useFeedback()
  const [headline, setHeadline] = useState('')
  const [link, setLink] = useState('')
  const ready = Boolean(headline.trim())

  const create = () => {
    if (!ready) return
    const id = newId()
    const input = { headline: headline.trim().replace(/\s*\n\s*/g, ' '), link: link.trim(), items: startingItems(), created_at: new Date().toISOString() }
    save.mutateAsync({ id, input }).catch((e: Error) => toast(`Not saved: ${e.message}`))
    onSaved(id) // opens the new headline, which closes this sheet
  }

  return (
    <Modal open onOpenChange={(o) => !o && onClose()} dirty={Boolean(headline || link)} title="New headline"
      footer={<Button variant="tape" disabled={!ready} onClick={create}>Start writing</Button>}>
      <div className="space-y-4">
        <Field label="The headline" hint="The news in one plain sentence, no joke in it.">
          <Textarea autoFocus rows={3} maxLength={300} placeholder="City installs a honk meter that keeps signals red longer" value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); create() } }} />
        </Field>
        <Field label="Link (optional)">
          <Input type="url" inputMode="url" placeholder="Where you read it" maxLength={1000} value={link} onChange={(e) => setLink(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

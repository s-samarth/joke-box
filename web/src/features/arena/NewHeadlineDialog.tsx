/**
 * A new headline: the news in one plain sentence, and a link if there is one. It opens with
 * nothing under it yet: + Joke and + Note add the first ones. Saving is queued, so it works offline.
 *
 * iPhone Safari reads "line" in "headline" as an address line and offers AutoFill Contact. A
 * field whose name has "search" in it is one Safari never autofills, so the headline's name does,
 * with autocomplete off as well.
 */
import { useState } from 'react'
import { newId } from '../../api/client'
import { useSaveArena } from '../../api/arena'
import { Button } from '../../components/ui/Button'
import { Field, Input, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { useFeedback } from '../../components/ui/feedbackContext'

export function NewHeadlineDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (id: string) => void }) {
  const save = useSaveArena()
  const { toast } = useFeedback()
  const [headline, setHeadline] = useState('')
  const [link, setLink] = useState('')
  const ready = Boolean(headline.trim())

  const create = () => {
    if (!ready) return
    const id = newId()
    const input = { headline: headline.trim().replace(/\s*\n\s*/g, ' '), link: link.trim(), items: [], created_at: new Date().toISOString() }
    save.mutateAsync({ id, input }).catch((e: Error) => toast(`Not saved: ${e.message}`))
    onSaved(id) // opens the new headline, which closes this sheet
  }

  return (
    <Modal open onOpenChange={(o) => !o && onClose()} dirty={Boolean(headline || link)} title="New headline"
      footer={<Button variant="tape" disabled={!ready} onClick={create}>Start writing</Button>}>
      <div className="space-y-4">
        <Field label="The headline" hint="The news in one plain sentence, no joke in it.">
          <Textarea autoFocus rows={3} name="search-arena-news" id="search-arena-news" autoComplete="off" maxLength={300} placeholder="City installs a honk meter that keeps signals red longer" value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); create() } }} />
        </Field>
        <Field label="Link (optional)">
          <Input type="url" inputMode="url" name="arena-link" autoComplete="off" placeholder="Where you read it" maxLength={1000} value={link} onChange={(e) => setLink(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

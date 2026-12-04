/**
 * Noticing on Home, between the voice notes and the Write box: one line for the raw thing you just
 * caught, no menus. Enter saves it as a new noticing. Pick a page under "Add to" first and Enter
 * puts the words on the end of that page instead. The words stay on this device until saved.
 */
import { Star, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { newId } from '../../api/client'
import { useNoticings, useSaveNoticing } from '../../api/noticings'
import { GrowingText } from '../../components/ui/Field'
import { useFeedback } from '../../components/ui/feedbackContext'
import { SectionHead } from '../../components/ui/pieces'
import { announceSave } from '../../lib/announce'
import { useDraftText } from '../capture/useDraftText'
import { addToChoices, captureInput, titleOf } from '../noticing/noticingMeta'

export function TodayNoticing() {
  const { data: noticings = [] } = useNoticings()
  const [text, setText] = useDraftText('capture.noticing')
  const [targetId, setTargetId] = useState<string | null>(null)
  const save = useSaveNoticing()
  const { toast } = useFeedback()
  const navigate = useNavigate()
  const target = noticings.find((n) => n.id === targetId) ?? null
  const choices = addToChoices(noticings)
  const starred = noticings.filter((n) => n.starred).length

  const submit = () => {
    if (!text.trim()) return
    const id = target?.id ?? newId()
    const saving = save.mutateAsync({ id, input: captureInput(text, target) })
    saving.catch((e: Error) => toast(`Not saved: ${e.message}`))
    setText('')
    announceSave(saving, toast, target ? 'Added' : 'Noticed', { label: 'Open', onClick: () => navigate(`/noticing/${id}`) })
  }

  return (
    <section className="mb-6">
      <SectionHead title="Noticing">
        <Link to="/noticing" className="text-sm text-dim hover:text-paper">{noticings.length ? `All ${noticings.length}${starred ? ` · ${starred} starred` : ''}` : 'Open'}</Link>
      </SectionHead>
      <form onSubmit={(e) => { e.preventDefault(); submit() }} className="rounded-xl bg-ink-2 ring-1 ring-apricot/35 transition focus-within:ring-2 focus-within:ring-apricot/60">
        <label htmlFor="noticing-text" className="sr-only">{target ? `Add to ${titleOf(target)}` : 'Something you noticed'}</label>
        <div className="flex items-start gap-2 pr-3">
          <GrowingText id="noticing-text" value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit() } }}
            placeholder={target ? 'Add to it…' : 'Noticed something?'}
            className="min-h-12 px-4 pt-3 pb-2 text-lg leading-snug" />
          <button type="submit" disabled={!text.trim()} className="mt-2 h-9 shrink-0 rounded-lg bg-apricot px-3 text-[15px] font-medium text-ink transition disabled:bg-ink-4 disabled:text-faint">{target ? 'Add' : 'Note it'}</button>
        </div>
        {choices.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-3 pb-3" role="group" aria-label="Add to a page">
            <span className="text-xs text-faint">Add to</span>
            {choices.map((n) => {
              const on = n.id === targetId
              return (
                <button key={n.id} type="button" aria-pressed={on} onClick={() => setTargetId(on ? null : n.id)}
                  className={`inline-flex h-8 max-w-[14rem] items-center gap-1 rounded-lg px-2.5 text-sm transition ${on ? 'bg-paper font-medium text-ink' : 'text-dim ring-1 ring-rule-strong hover:text-paper'}`}>
                  {n.starred && <Star size={13} className="shrink-0 fill-tape text-tape" aria-label="Starred" />}
                  <span className="truncate">{titleOf(n)}</span>
                  {on && <X size={13} className="shrink-0" aria-hidden />}
                </button>
              )
            })}
          </div>
        )}
      </form>
    </section>
  )
}

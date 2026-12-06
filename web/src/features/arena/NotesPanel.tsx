/**
 * Notes under a headline: associations, facts, anything noticed while writing. They're not
 * jokes, so they're never numbered, starred or chosen between. A note can be a fact to check:
 * it shows an open box until you tick it. "Try as an attempt" moves a note over to the attempts.
 *
 * They look like margin notes, not cards: no box, a dotted rule on the left, quieter type.
 */
import { CircleCheck, CircleHelp, MoreHorizontal, Plus } from 'lucide-react'
import { useState } from 'react'
import type { ArenaItem } from '../../api/arenaTypes'
import { Button } from '../../components/ui/Button'
import { GrowingText } from '../../components/ui/Field'
import { Dropdown, type MenuItem } from '../../components/ui/Menu'
import { useFeedback } from '../../components/ui/feedbackContext'
import { blankItem, notesOf, patchItem, switchKind, withNotes } from './arenaMeta'

interface Props {
  items: ArenaItem[]
  change: (rule: (items: ArenaItem[]) => ArenaItem[], now?: boolean) => void
}

export function NotesPanel({ items, change }: Props) {
  const notes = notesOf(items)
  const [fresh, setFresh] = useState<string | null>(null)
  const { toast } = useFeedback()
  const add = () => {
    const note = blankItem('note')
    setFresh(note.id)
    change((all) => withNotes(all, [...notesOf(all), note]), true)
  }

  return (
    <section aria-label="Notes">
      {notes.length === 0 && <p className="text-sm leading-relaxed text-faint">Associations, facts from further down the story, things to check. Notes are never ranked.</p>}
      <ul className="space-y-1">
        {notes.map((note) => {
          const menu: MenuItem[] = [
            { label: note.check ? 'Not a fact to check' : 'Fact to check', onSelect: () => change((all) => patchItem(all, note.id, { check: note.check ? null : 'open' }), true) },
            { label: 'Try as an attempt', onSelect: () => { change((all) => switchKind(all, note.id), true); toast('Moved to Attempts.') } },
            { label: 'Delete', danger: true, onSelect: () => change((all) => all.filter((i) => i.id !== note.id), true) },
          ]
          return (
            <li key={note.id} className="flex items-start gap-1 border-l-2 border-dotted border-rule-strong pl-3">
              {note.check && (
                <button type="button" aria-pressed={note.check === 'done'} aria-label={note.check === 'done' ? 'Checked' : 'Mark as checked'} title={note.check === 'done' ? 'Checked' : 'Fact to check'}
                  onClick={() => change((all) => patchItem(all, note.id, { check: note.check === 'done' ? 'open' : 'done' }), true)}
                  className={`mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-ink-3 ${note.check === 'done' ? 'text-ok' : 'text-amber'}`}>
                  {note.check === 'done' ? <CircleCheck size={17} /> : <CircleHelp size={17} />}
                </button>
              )}
              <GrowingText aria-label="Note" placeholder="A note…" autoFocus={note.id === fresh} value={note.text}
                onChange={(e) => { const text = e.target.value; change((all) => patchItem(all, note.id, { text })) }}
                className={`min-h-9 flex-1 resize-none bg-transparent py-1.5 text-[15px] leading-snug text-dim outline-none placeholder:text-faint/70 focus:text-paper ${note.check === 'done' ? 'text-faint' : ''}`} />
              <Dropdown items={menu} trigger={
                <button type="button" aria-label="More for this note" className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-faint hover:bg-ink-3 hover:text-paper"><MoreHorizontal size={16} /></button>
              } />
            </li>
          )
        })}
      </ul>
      <Button variant="quiet" small className="mt-2" icon={<Plus size={15} />} onClick={add}>Note</Button>
    </section>
  )
}

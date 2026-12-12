/**
 * A craft note on its own page. It opens locked for reading, like Apple Notes or Bear in reading
 * view: tapping the text selects it and nothing opens. Tick boxes still tick and links still open.
 * **Edit** switches to edit mode (EditableBody: tap a part to change it, + to add one) and
 * **Done** locks it again. In edit mode, **Edit details** opens the full form (name, kind, area,
 * where you learned it). A technique can start a brainstorm from here, but only when you ask.
 */
import { Check, ChevronDown, ExternalLink, PenLine, Pencil, SlidersHorizontal } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router'
import { newId } from '../../api/client'
import type { CraftArea, CraftNote, NoteKind } from '../../api/types'
import { Button } from '../../components/ui/Button'
import { Dropdown } from '../../components/ui/Menu'
import { useFeedback } from '../../components/ui/feedbackContext'
import { formatDate } from '../../lib/time'
import { areaColor, kindName } from './craftMeta'
import { EditableBody } from './EditableBody'
import { NoteBody } from './NoteBody'
import { READING_TEXT } from './noteStyle'

interface Props {
  note: CraftNote
  areas: CraftArea[]
  kinds: NoteKind[]
  /** Opens the full form. */
  onDetails: () => void
  onTick: (line: number) => void
  onBody: (body: string) => void
  onMove: (area: CraftArea) => void
}

export function NoteReading({ note, areas, kinds, onDetails, onTick, onBody, onMove }: Props) {
  const { toast } = useFeedback()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const area = areas.find((a) => a.id === note.area_id)
  const moves = areas.filter((a) => a.id !== note.area_id).map((a) => ({ label: a.name, onSelect: () => onMove(a) }))
  return (
    <article style={{ '--area': areaColor(area?.color ?? 'sky') } as CSSProperties}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Dropdown align="start" items={moves} trigger={
          <button type="button" className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--area)_18%,transparent)] px-3 text-[var(--area)] hover:bg-[color-mix(in_srgb,var(--area)_28%,transparent)]" aria-label={`Area: ${area?.name ?? 'none'}. Move to another area`}>
            <span className="size-2 rounded-full bg-[var(--area)]" aria-hidden />{area?.name ?? 'No area'}<ChevronDown size={14} />
          </button>
        } />
        <span className="text-faint">{kindName(kinds, note.kind_id)}</span>
        <span className="ml-auto">
          {editing
            ? <Button small variant="tape" icon={<Check size={15} />} onClick={() => setEditing(false)}>Done</Button>
            : <Button small icon={<Pencil size={15} />} onClick={() => setEditing(true)}>Edit</Button>}
        </span>
      </div>
      <h1 className="headline mt-4 text-[40px] leading-none text-balance sm:text-[52px]">{note.title}</h1>
      {editing && <p className="mt-3 text-sm text-faint">Editing. Tap any part to change it, then Done to go back to reading.</p>}
      <div className="mt-7">
        {editing
          ? <EditableBody body={note.body} onTick={onTick} onChange={onBody} className={READING_TEXT}
              onLost={() => toast('That part changed while you were editing it, so your edit wasn’t saved. Copy it and try again.')} />
          : <NoteBody body={note.body} onTick={onTick} className={READING_TEXT} />}
      </div>
      <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4 text-sm text-faint">
        <span>
          {note.source && <>From {note.source}. </>}Written {formatDate(note.created_at)}.
          {note.analysis_id && <> <Link to={`/analysis/${note.analysis_id}`} className="text-dim hover:text-paper">Open the analysis</Link></>}
          {note.url && <> <a href={note.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-dim hover:text-paper">Link <ExternalLink size={13} /></a></>}
          {note.hashtags.length > 0 && <span className="mt-1 block text-dim">{note.hashtags.join(' ')}</span>}
        </span>
        {editing
          ? <Button small icon={<SlidersHorizontal size={15} />} onClick={onDetails}>Edit details</Button>
          : note.behaviour === 'technique' && (
            <Button small variant="quiet" icon={<PenLine size={15} />} onClick={() => navigate(`/brainstorm/${newId()}?technique=${note.id}`)}>Brainstorm with this</Button>
          )}
      </footer>
    </article>
  )
}

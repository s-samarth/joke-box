/**
 * One craft note. It opens locked for reading (NoteReading.tsx); Edit there unlocks it, and
 * Edit details switches to the full form. /craft/new opens the form straight away:
 * ?area=<id> and ?kind= fill those in, ?screen= picks the area that shows on that screen, and
 * ?show= or ?analysis= link the new note to the show or analysis it was learned from.
 */
import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { newId } from '../../api/client'
import { craftInput, useCraftAreas, useCraftKinds, useCraftNotes, useDeleteCraftNote, useSaveCraftNote } from '../../api/craft'
import { useLogs } from '../../api/shows'
import { useAnalyses } from '../../api/study'
import type { Behaviour, CraftNoteInput, CraftScreen } from '../../api/types'
import { Spinner } from '../../components/ui/pieces'
import { useFeedback } from '../../components/ui/feedbackContext'
import { formatDate } from '../../lib/time'
import { toggleTick } from './bodyFormat'
import { BEHAVIOURS, SCREENS, areaFor, blankNote, kindFor } from './craftMeta'
import { CraftNoteForm } from './CraftNoteForm'
import { NoteReading } from './NoteReading'
import { announceSave } from '../../lib/announce'

const isBehaviour = (v: string | null): v is Behaviour => BEHAVIOURS.some((b) => b.key === v)
const isScreen = (v: string | null): v is CraftScreen => SCREENS.some((s) => s.key === v)

export function CraftNotePage() {
  const { noteId = 'new' } = useParams()
  const [params] = useSearchParams()
  const [freshId] = useState(newId)
  const [editing, setEditing] = useState(false)
  const { data: notes = [], isPending } = useCraftNotes()
  const { data: areas = [], isPending: areasPending } = useCraftAreas()
  const { data: kinds = [], isPending: kindsPending } = useCraftKinds()
  const { data: logs = [] } = useLogs()
  const { data: analyses = [] } = useAnalyses()
  const save = useSaveCraftNote()
  const del = useDeleteCraftNote()
  const navigate = useNavigate()
  const { confirm, toast } = useFeedback()
  if (isPending || areasPending || kindsPending) return <div className="py-16"><Spinner /></div>

  const isNew = noteId === 'new'
  const note = notes.find((n) => n.id === noteId)
  const kind = params.get('kind')
  const screen = params.get('screen')
  const askedArea = areas.find((a) => a.id === params.get('area'))?.id
  const show = logs.find((l) => l.id === params.get('show'))
  const analysis = analyses.find((a) => a.id === params.get('analysis'))
  const learnedAt: Partial<CraftNoteInput> = show
    ? { performance_log_id: show.id, source: `Show at ${show.venue_name}, ${formatDate(show.performed_at)}` }
    : analysis ? { analysis_id: analysis.id, source: `Analysis: ${analysis.title}`, url: analysis.url } : {}
  const areaId = askedArea ?? areaFor(areas, isScreen(screen) ? screen : undefined)
  const filing = { area_id: areaId, kind_id: kindFor(kinds, isBehaviour(kind) ? kind : 'reference') }
  const initial: CraftNoteInput = note ? craftInput(note) : blankNote(notes, filing, learnedAt)
  const id = note?.id ?? freshId
  const back = note ? `/craft/area/${note.area_id}` : askedArea ? `/craft/area/${askedArea}` : '/craft'
  const backLabel = areas.find((a) => a.id === (note?.area_id ?? askedArea))?.name ?? 'Craft'

  const store = (input: CraftNoteInput) => {
    const saving = save.mutateAsync({ id, input: isNew ? { ...input, created_at: new Date().toISOString() } : input })
    saving.catch((e: Error) => toast(`Not saved: ${e.message}`))
    return saving
  }
  const submit = (input: CraftNoteInput) => {
    announceSave(store(input), toast, 'Note saved')
    if (isNew) navigate(`/craft/${id}`, { replace: true })
    setEditing(false)
  }
  const remove = async () => {
    if (!(await confirm({ title: 'Delete this note?', message: 'It goes to the Trash for 30 days.', confirmLabel: 'Delete', danger: true }))) return
    del.mutate(id)
    navigate(back)
  }

  return (
    <div className="mx-auto max-w-2xl pb-16">
      <div className="pt-6 pb-5 lg:pt-10">
        <Link to={back} className="inline-flex items-center gap-1.5 text-sm text-dim hover:text-paper"><ArrowLeft size={15} /> {backLabel}</Link>
        {(isNew || editing) && <h1 className="headline mt-2 text-[44px] sm:text-[56px]">{isNew ? 'New note' : 'Edit note'}</h1>}
      </div>
      {!isNew && !note ? (
        <p className="text-dim">This note isn't here. It may have been deleted.</p>
      ) : isNew || editing || !note ? (
        <CraftNoteForm key={`${id}${show?.id ?? ''}${analysis?.id ?? ''}`} initial={initial} isNew={isNew} onSave={submit} onDelete={isNew ? undefined : remove} />
      ) : (
        <NoteReading key={note.id} note={note} areas={areas} kinds={kinds} onDetails={() => { setEditing(true); window.scrollTo(0, 0) }}
          onTick={(line) => store({ ...craftInput(note), body: toggleTick(note.body, line) })}
          onBody={(body) => announceSave(store({ ...craftInput(note), body }), toast, null)}
          onMove={(a) => { void store({ ...craftInput(note), area_id: a.id }); toast(`Moved to ${a.name}`) }} />
      )}
    </div>
  )
}

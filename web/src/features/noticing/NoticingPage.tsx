/**
 * One noticing, as a page in Apple Notes: an optional title, its topics, and the words, all edited
 * in place and saved as you go. "Add to this" puts more on the end; Dig asks questions from your
 * Craft notes; Make something turns the selected words into an observation, premise or joke.
 * Timestamps stay out of the page: every change is in the log.
 */
import { ArrowLeft, History, Pickaxe, Star, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import type { Noticing } from '../../api/noticingTypes'
import { useDeleteNoticing, useNoticings } from '../../api/noticings'
import { Button } from '../../components/ui/Button'
import { GrowingText } from '../../components/ui/Field'
import { useFeedback } from '../../components/ui/feedbackContext'
import { EmptyState, Spinner } from '../../components/ui/pieces'
import { formatDate } from '../../lib/time'
import { AddToIt } from './AddToIt'
import { Became } from './Became'
import { DigPanel } from './DigPanel'
import { MakeSomething } from './MakeSomething'
import { NoticingLog } from './NoticingLog'
import { appendTo, firstLine } from './noticingMeta'
import { TopicPicker } from './TopicPicker'
import { useNoticingDraft } from './useNoticingDraft'

function Editor({ noticing }: { noticing: Noticing }) {
  const { draft, update, append } = useNoticingDraft(noticing)
  const remove = useDeleteNoticing()
  const { confirm, toast } = useFeedback()
  const navigate = useNavigate()
  const { search } = useLocation()
  const [digging, setDigging] = useState(false)
  const [showLog, setShowLog] = useState(false)
  const body = useRef<HTMLTextAreaElement>(null)
  const selected = useRef('')

  const startWords = () => selected.current.trim() || draft.title.trim() || firstLine(draft.body)
  const ask = (question: string) => {
    update({ body: `${appendTo(draft.body, question)}\n` }, true)
    requestAnimationFrame(() => {
      const box = body.current
      if (!box) return
      box.focus()
      box.setSelectionRange(box.value.length, box.value.length)
    })
  }
  const onDelete = async () => {
    if (!(await confirm({ title: 'Delete this noticing?', message: 'It goes to the Trash for 30 days. What came from it stays.', confirmLabel: 'Delete', danger: true }))) return
    remove.mutate(noticing.id, { onError: (e) => toast(`Not deleted: ${e.message}`) })
    navigate(`/noticing${search}`)
  }

  return (
    <article className="mx-auto max-w-2xl pb-10">
      <div className="flex items-center justify-between gap-2 lg:mt-8">
        <Link to={`/noticing${search}`} className="inline-flex h-12 items-center gap-1.5 text-dim hover:text-paper lg:invisible"><ArrowLeft size={18} /> Noticing</Link>
        <div className="flex items-center gap-1 lg:mr-24">
          <button type="button" aria-pressed={draft.starred} aria-label={draft.starred ? 'Starred' : 'Star it'} title={draft.starred ? 'Starred' : 'Star it'} onClick={() => update({ starred: !draft.starred }, true)}
            className={`inline-flex size-10 items-center justify-center rounded-lg hover:bg-ink-3 ${draft.starred ? 'text-tape' : 'text-faint hover:text-paper'}`}>
            <Star size={20} className={draft.starred ? 'fill-tape' : ''} />
          </button>
          <button type="button" aria-label="Log" title="Log" onClick={() => setShowLog(true)} className="inline-flex size-10 items-center justify-center rounded-lg text-faint hover:bg-ink-3 hover:text-paper"><History size={19} /></button>
        </div>
      </div>
      <input aria-label="Title" placeholder="Title (optional)" maxLength={200} value={draft.title} onChange={(e) => update({ title: e.target.value })}
        className="headline mt-1 w-full bg-transparent text-[34px] outline-none placeholder:text-faint/60 sm:text-[40px]" />
      <div className="mt-3"><TopicPicker value={draft.topic_ids} onChange={(topic_ids) => update({ topic_ids }, true)} /></div>
      <GrowingText ref={body} aria-label="What you noticed" placeholder="What did you notice?" className="mt-5 min-h-40 text-[17px] leading-relaxed"
        value={draft.body} onChange={(e) => update({ body: e.target.value })}
        onSelect={(e) => { const t = e.currentTarget; selected.current = t.value.slice(t.selectionStart, t.selectionEnd) }} />
      {!draft.body.trim() && !draft.title.trim() && <p className="mt-2 text-sm text-light">A noticing needs some words to be saved.</p>}

      <AddToIt onAdd={append} />
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <MakeSomething noticingId={noticing.id} topicId={draft.topic_ids[0]} startWords={startWords} />
        <Button variant={digging ? 'plain' : 'quiet'} small aria-expanded={digging} icon={<Pickaxe size={15} />} onClick={() => setDigging(!digging)}>Dig</Button>
      </div>
      {digging && <DigPanel onAsk={ask} />}

      <Became noticing={noticing} />

      <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-5 text-sm text-faint">
        <span>Noticed {formatDate(noticing.created_at)} · changed {formatDate(noticing.updated_at)} · <button type="button" onClick={() => setShowLog(true)} className="underline hover:text-paper">See the log</button></span>
        <Button variant="danger" small icon={<Trash2 size={15} />} onClick={onDelete}>Delete noticing</Button>
      </footer>
      {showLog && <NoticingLog noticingId={noticing.id} onClose={() => setShowLog(false)} />}
    </article>
  )
}

export function NoticingPage() {
  const { noticingId } = useParams()
  const { data: noticings, isPending } = useNoticings()
  const noticing = noticings?.find((n) => n.id === noticingId)
  if (isPending && !noticings) return <div className="py-16"><Spinner /></div>
  if (!noticing) return <EmptyState title="Noticing not found" action={<Link to="/noticing" className="text-tape">All noticings</Link>}>It may have been deleted.</EmptyState>
  return <Editor key={noticing.id} noticing={noticing} />
}

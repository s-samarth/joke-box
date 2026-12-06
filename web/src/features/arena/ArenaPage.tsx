/**
 * One headline in the Arena: the headline on top, then its jokes (ranked, starred) and notes
 * (never ranked), each opening as its own page. Side by side on an iPad or a laptop; on a phone
 * a switch shows one or the other. Choose picks the ones that go in and orders them, when you
 * open it. The jokes here are topical tries, never library jokes.
 */
import { ArrowLeft, Swords, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { ArenaStory } from '../../api/arenaTypes'
import { useArena, useDeleteArena } from '../../api/arena'
import { Button } from '../../components/ui/Button'
import { useFeedback } from '../../components/ui/feedbackContext'
import { EmptyState, Spinner } from '../../components/ui/pieces'
import { formatDate } from '../../lib/time'
import { ChooseMode } from './ChooseMode'
import { HeadlineCard } from './HeadlineCard'
import { JokeList, NoteList } from './ItemLists'
import { ItemPage } from './ItemPage'
import { applyChoice, isEmpty, jokesOf, notesOf, tally } from './arenaMeta'
import { useArenaDraft } from './useArenaDraft'

type Side = 'jokes' | 'notes'

function Editor({ story, itemId }: { story: ArenaStory; itemId?: string }) {
  const { draft, update, items } = useArenaDraft(story)
  const [side, setSide] = useState<Side>('jokes')
  const [choosing, setChoosing] = useState(false)
  const remove = useDeleteArena()
  const { confirm, toast } = useFeedback()
  const navigate = useNavigate()
  const counts = tally(draft.items)
  const contenders = jokesOf(draft.items).filter((i) => !isEmpty(i))

  const onDelete = async () => {
    if (!(await confirm({ title: 'Delete this headline?', message: 'It goes to the Trash for 30 days, with its jokes and notes.', confirmLabel: 'Delete', danger: true }))) return
    remove.mutate(story.id, { onError: (e) => toast(`Not deleted: ${e.message}`) })
    navigate('/arena')
  }
  // A joke or note opens over the same draft, so what's typed there is here on the way back.
  if (itemId) return <ItemPage storyId={story.id} itemId={itemId} draft={draft} items={items} />
  const tab = (value: Side, label: string, count: number) => (
    <button type="button" role="tab" aria-selected={side === value} onClick={() => setSide(value)}
      className={`h-9 flex-1 rounded-md text-sm font-semibold ${side === value ? 'bg-ink-4 text-paper' : 'text-dim'}`}>{label} <span className="text-faint">{count}</span></button>
  )

  return (
    <article className="mx-auto max-w-5xl pb-12">
      <div className="flex items-center justify-between gap-2 lg:mt-6">
        <Link to="/arena" className="inline-flex h-12 items-center gap-1.5 text-dim hover:text-paper"><ArrowLeft size={18} /> Arena</Link>
        <Button variant="plain" small icon={<Swords size={15} className="text-flare" />} disabled={contenders.length < 2}
          title={contenders.length < 2 ? 'Write two jokes to choose between' : 'Pick the ones that go in, then order them'} onClick={() => setChoosing(true)}>Choose</Button>
      </div>
      <HeadlineCard draft={draft} createdAt={story.created_at} counts={counts} onChange={(patch) => update(patch)} />

      <div role="tablist" aria-label="Jokes or notes" className="mt-5 flex gap-1 rounded-lg bg-ink-2 p-1 md:hidden">
        {tab('jokes', 'Jokes', jokesOf(draft.items).length)}
        {tab('notes', 'Notes', notesOf(draft.items).length)}
      </div>
      <div className="mt-5 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] md:gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)]">
        <div className={side === 'jokes' ? '' : 'max-md:hidden'}>
          <h2 className="mb-3 hidden text-sm font-semibold text-dim md:block">Jokes <span className="font-normal text-faint">· drag to rank, star the keepers, tap to open</span></h2>
          <JokeList storyId={story.id} items={draft.items} change={items} />
        </div>
        <div className={`md:border-l md:border-rule md:pl-6 ${side === 'notes' ? '' : 'max-md:hidden'}`}>
          <h2 className="mb-3 hidden text-sm font-semibold text-dim md:block">Notes <span className="font-normal text-faint">· never ranked</span></h2>
          <NoteList storyId={story.id} items={draft.items} change={items} />
        </div>
      </div>

      <footer className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-5 text-sm text-faint">
        <span>Added {formatDate(story.created_at)} · changed {formatDate(story.updated_at)}</span>
        <Button variant="danger" small icon={<Trash2 size={15} />} onClick={onDelete}>Delete headline</Button>
      </footer>
      {choosing && (
        <ChooseMode headline={draft.headline} jokes={contenders} onClose={() => setChoosing(false)}
          onDone={(picked) => {
            items((all) => applyChoice(all, picked), true)
            setChoosing(false)
            toast(`${picked.length} starred, at the top in your order.`)
          }} />
      )}
    </article>
  )
}

export function ArenaPage() {
  const { storyId, itemId } = useParams()
  const { data: stories, isPending } = useArena()
  const story = stories?.find((s) => s.id === storyId)
  if (isPending && !stories) return <div className="py-16"><Spinner /></div>
  if (!story) return <EmptyState title="Headline not found" action={<Link to="/arena" className="text-tape">All headlines</Link>}>It may have been deleted.</EmptyState>
  return <Editor key={story.id} story={story} itemId={itemId} />
}

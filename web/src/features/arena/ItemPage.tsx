/**
 * One joke or note under a headline, as its own page: an optional title and the words, with room
 * to work a joke out over many lines. The headline stays at the top for context. It saves as you
 * type, like the headline. Leaving a brand-new one empty throws it away.
 */
import { ArrowLeft, CircleCheck, CircleHelp, Star, Trash2 } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import type { ArenaItem } from '../../api/arenaTypes'
import { Button } from '../../components/ui/Button'
import { GrowingText } from '../../components/ui/Field'
import { EmptyState } from '../../components/ui/pieces'
import { isEmpty, jokesOf, patchItem, switchKind } from './arenaMeta'
import type { ArenaDraft } from './useArenaDraft'

interface Props {
  storyId: string
  itemId: string
  /** The headline page's draft, shared so nothing typed here is lost on the way back. */
  draft: ArenaDraft
  items: (change: (items: ArenaItem[]) => ArenaItem[], now?: boolean) => void
}

export function ItemPage({ storyId, itemId, draft, items }: Props) {
  const navigate = useNavigate()
  const fresh = useSearchParams()[0].has('new')
  const item = draft.items.find((i) => i.id === itemId)
  const back = `/arena/${storyId}`
  if (!item) return <EmptyState title="Not found" action={<Link to={back} className="text-tape">Back to the headline</Link>}>It may have been deleted.</EmptyState>

  const joke = item.kind === 'joke'
  const rank = jokesOf(draft.items).indexOf(item) + 1
  const set = (patch: Parameters<typeof patchItem>[2], now = false) => items((all) => patchItem(all, item.id, patch), now)
  const remove = () => { items((all) => all.filter((i) => i.id !== item.id), true); navigate(back) }
  const leave = () => (isEmpty(item) ? remove() : navigate(back))

  return (
    <article className="mx-auto max-w-2xl pb-12">
      <div className="flex items-center justify-between gap-2 lg:mt-6">
        <button type="button" onClick={leave} className="inline-flex h-12 items-center gap-1.5 text-dim hover:text-paper"><ArrowLeft size={18} /> Headline</button>
        <div className="flex items-center gap-1">
          {joke ? (
            <button type="button" aria-pressed={item.keep} aria-label={item.keep ? 'Starred' : 'Star it'} title={item.keep ? 'Starred' : 'Star it'} onClick={() => set({ keep: !item.keep }, true)}
              className={`inline-flex size-10 items-center justify-center rounded-lg hover:bg-ink-3 ${item.keep ? 'text-tape' : 'text-faint hover:text-paper'}`}><Star size={20} className={item.keep ? 'fill-tape' : ''} /></button>
          ) : (
            <Button variant="quiet" small icon={item.check === 'done' ? <CircleCheck size={15} className="text-ok" /> : <CircleHelp size={15} className={item.check ? 'text-amber' : ''} />}
              onClick={() => set({ check: item.check === null ? 'open' : item.check === 'open' ? 'done' : null }, true)}>
              {item.check === null ? 'Fact to check?' : item.check === 'open' ? 'To check' : 'Checked'}
            </Button>
          )}
        </div>
      </div>
      <p className="line-clamp-2 border-l-4 border-flare pl-3 text-sm font-semibold text-dim">{draft.headline}</p>
      <p className={`mt-5 text-xs font-bold ${joke ? 'text-flare' : 'text-faint'}`}>{joke ? `Joke ${rank}` : 'Note'}</p>
      <input aria-label="Title" name="arena-item-title" autoComplete="off" placeholder="Title (optional)" maxLength={200} value={item.title} onChange={(e) => set({ title: e.target.value })}
        className="headline mt-1 w-full bg-transparent text-[30px] outline-none placeholder:text-faint/60 sm:text-[36px]" />
      <GrowingText aria-label={joke ? 'The joke' : 'The note'} name="arena-item-text" autoComplete="off" autoFocus={fresh}
        placeholder={joke ? 'Write the joke. Take as many lines as it needs: setup, angle, punch, tags.' : 'Associations, a fact, the point, anything.'}
        value={item.text} onChange={(e) => set({ text: e.target.value })} className="mt-4 min-h-60 text-[17px] leading-relaxed" />

      <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-5 text-sm">
        <Button variant="quiet" small onClick={() => { items((all) => switchKind(all, item.id), true); navigate(back) }}>{joke ? 'Make it a note' : 'Make it a joke'}</Button>
        <Button variant="danger" small icon={<Trash2 size={15} />} onClick={remove}>Delete {joke ? 'joke' : 'note'}</Button>
      </footer>
    </article>
  )
}

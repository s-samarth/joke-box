/**
 * One joke or note in a headline's lists: its title (or first line) and a few lines of the
 * words. Tapping it opens it as its own page. A joke shows its rank and a star; a note can show
 * its fact check, which ticks in place.
 */
import { CircleCheck, CircleHelp, MoreHorizontal, Star } from 'lucide-react'
import { Link } from 'react-router'
import type { ArenaItem } from '../../api/arenaTypes'
import { Dropdown, type MenuItem } from '../../components/ui/Menu'
import { itemPreview, itemTitle } from './arenaMeta'

interface Props {
  item: ArenaItem
  storyId: string
  /** A joke's place in the ranking. */
  rank?: number
  menu: MenuItem[]
  onStar?: () => void
  onCheck?: () => void
}

export function ItemRow({ item, storyId, rank, menu, onStar, onCheck }: Props) {
  const joke = item.kind === 'joke'
  const preview = itemPreview(item)
  return (
    <div className={`flex items-start gap-1 rounded-xl pr-1 ${joke ? `bg-ink-2 ring-1 ${item.keep ? 'ring-tape/50' : 'ring-rule'}` : 'border-l-2 border-dotted border-rule-strong'}`}>
      {item.check && onCheck && (
        <button type="button" aria-pressed={item.check === 'done'} aria-label={item.check === 'done' ? 'Checked' : 'Mark as checked'} title={item.check === 'done' ? 'Checked' : 'Fact to check'} onClick={onCheck}
          className={`mt-1.5 ml-1 inline-flex size-9 shrink-0 items-center justify-center rounded-md hover:bg-ink-3 ${item.check === 'done' ? 'text-ok' : 'text-amber'}`}>
          {item.check === 'done' ? <CircleCheck size={17} /> : <CircleHelp size={17} />}
        </button>
      )}
      <Link to={`/arena/${storyId}/${item.id}`} className={`flex min-w-0 flex-1 gap-2.5 py-2.5 pl-3`}>
        {rank !== undefined && <span aria-hidden className={`w-4 shrink-0 text-right text-sm font-bold tabular ${item.keep ? 'text-tape' : 'text-faint'}`}>{rank}</span>}
        <span className="min-w-0 flex-1 leading-snug">
          <span className={`block ${item.title.trim() ? 'font-semibold' : ''} ${joke ? 'text-[16px]' : 'text-[15px] text-dim'}`}>{itemTitle(item)}</span>
          {preview && <span className="mt-0.5 line-clamp-3 text-sm whitespace-pre-line text-faint">{preview}</span>}
        </span>
      </Link>
      {joke && onStar && (
        <button type="button" aria-pressed={item.keep} aria-label={item.keep ? 'Starred' : 'Star it'} title={item.keep ? 'Starred' : 'Star it'} onClick={onStar}
          className={`mt-1 inline-flex size-10 shrink-0 items-center justify-center rounded-lg hover:bg-ink-3 ${item.keep ? 'text-tape' : 'text-faint hover:text-paper'}`}>
          <Star size={18} className={item.keep ? 'fill-tape' : ''} />
        </button>
      )}
      <Dropdown items={menu} trigger={
        <button type="button" aria-label={`More for this ${item.kind}`} className="mt-1 inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-faint hover:bg-ink-3 hover:text-paper"><MoreHorizontal size={18} /></button>
      } />
    </div>
  )
}

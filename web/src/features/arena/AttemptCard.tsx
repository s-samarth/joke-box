/**
 * One attempt at a topical joke: its rank, the words (edited in place), a star for a keeper
 * and a menu to cut it, make it a note, or promote it to a real joke. A promoted one links to
 * its joke. A cut one is shown struck through, with a way back.
 */
import { ArrowUpRight, MoreHorizontal, Star } from 'lucide-react'
import { Link } from 'react-router'
import type { ArenaItem } from '../../api/arenaTypes'
import { GrowingText } from '../../components/ui/Field'
import { Dropdown, type MenuItem } from '../../components/ui/Menu'

export interface AttemptActions {
  onText: (text: string) => void
  onKeep: () => void
  onCut: (cut: boolean) => void
  onToNote: () => void
  onPromote: () => void
  onDelete: () => void
}

interface Props extends AttemptActions {
  item: ArenaItem
  /** Its place in the ranking; none when cut. */
  rank?: number
  autoFocus?: boolean
}

export function AttemptCard({ item, rank, autoFocus, onText, onKeep, onCut, onToNote, onPromote, onDelete }: Props) {
  const menu: MenuItem[] = [
    item.cut ? { label: 'Bring it back', onSelect: () => onCut(false) } : { label: 'Cut it', onSelect: () => onCut(true) },
    { label: 'Make it a note', onSelect: onToNote },
    { label: item.joke_id ? 'Promoted to a joke' : 'Promote to a joke', onSelect: onPromote, disabled: Boolean(item.joke_id) || !item.text.trim() },
    { label: 'Delete', danger: true, onSelect: onDelete },
  ]
  return (
    <div className={`flex items-start gap-2 rounded-xl bg-ink-2 py-1.5 pr-1 pl-2 ring-1 ${item.keep ? 'ring-tape/50' : 'ring-rule'} ${item.cut ? 'opacity-55' : ''}`}>
      <span aria-hidden className={`mt-2.5 w-4 shrink-0 text-right text-sm font-bold tabular ${item.keep ? 'text-tape' : 'text-faint'}`}>{rank ?? '–'}</span>
      <div className="min-w-0 flex-1">
        <GrowingText aria-label={rank ? `Attempt ${rank}` : 'Cut attempt'} placeholder="Write an attempt…" autoFocus={autoFocus} value={item.text}
          onChange={(e) => onText(e.target.value)}
          className={`min-h-10 w-full resize-none bg-transparent py-2 text-[16px] leading-snug outline-none placeholder:text-faint/70 ${item.cut ? 'line-through' : ''}`} />
        {item.joke_id && (
          <Link to={`/jokes/${item.joke_id}`} className="mb-1.5 inline-flex items-center gap-1 text-xs font-semibold text-ok hover:underline">In Jokes <ArrowUpRight size={13} /></Link>
        )}
      </div>
      {!item.cut && (
        <button type="button" aria-pressed={item.keep} aria-label={item.keep ? 'Keeper' : 'Keep it'} title={item.keep ? 'Keeper' : 'Keep it'} onClick={onKeep}
          className={`inline-flex size-10 shrink-0 items-center justify-center rounded-lg hover:bg-ink-3 ${item.keep ? 'text-tape' : 'text-faint hover:text-paper'}`}>
          <Star size={18} className={item.keep ? 'fill-tape' : ''} />
        </button>
      )}
      <Dropdown items={menu} trigger={
        <button type="button" aria-label="More for this attempt" className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-faint hover:bg-ink-3 hover:text-paper"><MoreHorizontal size={18} /></button>
      } />
    </div>
  )
}

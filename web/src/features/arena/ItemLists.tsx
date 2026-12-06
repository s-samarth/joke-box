/**
 * A headline's two lists. Jokes: ranked by dragging a grip, starred, each opening as its own page.
 * Notes: never ranked or starred; a note can be a fact to check. "+ Joke" and "+ Note" make a
 * blank one and open it, ready to write in. Neither list ever counts as library jokes.
 */
import { Plus } from 'lucide-react'
import { useNavigate } from 'react-router'
import type { ArenaItem } from '../../api/arenaTypes'
import { Button } from '../../components/ui/Button'
import { SortableList } from '../../components/ui/SortableList'
import { useFeedback } from '../../components/ui/feedbackContext'
import { ItemRow } from './ItemRow'
import { addItem, blankItem, itemTitle, jokesOf, notesOf, patchItem, reorder, switchKind } from './arenaMeta'

export type Change = (rule: (items: ArenaItem[]) => ArenaItem[], now?: boolean) => void

interface Props {
  storyId: string
  items: ArenaItem[]
  change: Change
}

/** Make a blank joke or note, save it, and open it. */
function useAdd(storyId: string, change: Change) {
  const navigate = useNavigate()
  return (kind: ArenaItem['kind']) => {
    const item = blankItem(kind)
    change((all) => addItem(all, item), true)
    navigate(`/arena/${storyId}/${item.id}?new=1`)
  }
}

function useMenu(change: Change) {
  const { toast } = useFeedback()
  return (item: ArenaItem) => [
    ...(item.kind === 'note' ? [{ label: item.check ? 'Not a fact to check' : 'Fact to check', onSelect: () => change((all) => patchItem(all, item.id, { check: item.check ? null : 'open' }), true) }] : []),
    { label: item.kind === 'joke' ? 'Make it a note' : 'Make it a joke', onSelect: () => { change((all) => switchKind(all, item.id), true); toast(item.kind === 'joke' ? 'Moved to Notes.' : 'Moved to Jokes.') } },
    { label: 'Delete', danger: true, onSelect: () => change((all) => all.filter((i) => i.id !== item.id), true) },
  ]
}

export function JokeList({ storyId, items, change }: Props) {
  const jokes = jokesOf(items)
  const add = useAdd(storyId, change)
  const menu = useMenu(change)
  return (
    <section aria-label="Jokes">
      {jokes.length === 0 ? (
        <p className="rounded-xl px-3 py-6 text-center text-dim ring-1 ring-rule">No jokes yet. Write the first one, even a bad one.</p>
      ) : (
        <SortableList items={jokes} label={(i) => itemTitle(i).slice(0, 40)} className="space-y-2" onReorder={(ids) => change((all) => reorder(all, ids), true)}>
          {(item) => <ItemRow item={item} storyId={storyId} rank={jokes.indexOf(item) + 1} menu={menu(item)} onStar={() => change((all) => patchItem(all, item.id, { keep: !item.keep }), true)} />}
        </SortableList>
      )}
      <Button variant="plain" small className="mt-3" icon={<Plus size={15} />} onClick={() => add('joke')}>Joke</Button>
    </section>
  )
}

export function NoteList({ storyId, items, change }: Props) {
  const notes = notesOf(items)
  const add = useAdd(storyId, change)
  const menu = useMenu(change)
  return (
    <section aria-label="Notes">
      {notes.length === 0 && <p className="text-sm leading-relaxed text-faint">Associations, facts from further down the story, the point, things to check. Notes are never ranked.</p>}
      <ul className="space-y-2">
        {notes.map((note) => (
          <li key={note.id}>
            <ItemRow item={note} storyId={storyId} menu={menu(note)} onCheck={() => change((all) => patchItem(all, note.id, { check: note.check === 'done' ? 'open' : 'done' }), true)} />
          </li>
        ))}
      </ul>
      <Button variant="quiet" small className="mt-2" icon={<Plus size={15} />} onClick={() => add('note')}>Note</Button>
    </section>
  )
}

/**
 * The attempts under a headline, in ranked order: drag a grip to move one, star the keepers.
 * Cut ones sink below, struck through, and can come back. Promoting opens the usual New joke
 * sheet (type Topical) with the attempt's words; once saved, the attempt links to its joke.
 */
import { Plus, Scissors } from 'lucide-react'
import { useState } from 'react'
import type { ArenaItem } from '../../api/arenaTypes'
import { Button } from '../../components/ui/Button'
import { SortableList } from '../../components/ui/SortableList'
import { useFeedback } from '../../components/ui/feedbackContext'
import { useCapture } from '../capture/captureContext'
import { AttemptCard, type AttemptActions } from './AttemptCard'
import { blankItem, cutOf, patchItem, rankedOf, reorder, setCut, switchKind, withAttempts } from './arenaMeta'

interface Props {
  items: ArenaItem[]
  /** Change the items; `now` saves at once. */
  change: (rule: (items: ArenaItem[]) => ArenaItem[], now?: boolean) => void
}

export function AttemptList({ items, change }: Props) {
  const ranked = rankedOf(items)
  const cut = cutOf(items)
  const [fresh, setFresh] = useState<string | null>(null)
  const [showCut, setShowCut] = useState(false)
  const { openCapture } = useCapture()
  const { toast } = useFeedback()

  const add = () => {
    const item = blankItem('joke')
    setFresh(item.id)
    change((all) => withAttempts(all, [...rankedOf(all), item, ...cutOf(all)]), true)
  }
  const actions = (item: ArenaItem): AttemptActions => ({
    onText: (text) => change((all) => patchItem(all, item.id, { text })),
    onKeep: () => change((all) => patchItem(all, item.id, { keep: !item.keep }), true),
    onCut: (on) => change((all) => setCut(all, item.id, on), true),
    onToNote: () => { change((all) => switchKind(all, item.id), true); toast('Moved to Notes.') },
    onDelete: () => change((all) => all.filter((i) => i.id !== item.id), true),
    onPromote: () => openCapture({
      setup: item.text.trim(), types: ['Topical'],
      onCreated: (jokeId) => change((all) => patchItem(all, item.id, { joke_id: jokeId, keep: true }), true),
    }),
  })

  return (
    <section aria-label="Attempts">
      {ranked.length === 0 ? (
        <p className="rounded-xl px-3 py-6 text-center text-dim ring-1 ring-rule ring-dashed">No attempts yet. Write the first one, even a bad one.</p>
      ) : (
        <SortableList items={ranked} label={(i) => i.text.trim().slice(0, 40) || 'empty attempt'} className="space-y-2"
          onReorder={(ids) => change((all) => reorder(all, ids), true)}>
          {(item) => <AttemptCard item={item} rank={ranked.indexOf(item) + 1} autoFocus={item.id === fresh} {...actions(item)} />}
        </SortableList>
      )}
      <Button variant="plain" small className="mt-3" icon={<Plus size={15} />} onClick={add}>Attempt</Button>

      {cut.length > 0 && (
        <div className="mt-6">
          <button type="button" aria-expanded={showCut} onClick={() => setShowCut(!showCut)} className="inline-flex h-9 items-center gap-1.5 text-sm text-faint hover:text-paper">
            <Scissors size={14} /> {cut.length} cut {showCut ? '· hide' : '· show'}
          </button>
          {showCut && <ul className="mt-2 space-y-2 pl-8">{cut.map((item) => <li key={item.id}><AttemptCard item={item} {...actions(item)} /></li>)}</ul>}
        </div>
      )}
    </section>
  )
}

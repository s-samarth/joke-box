/**
 * Choose: picked on a choosing day, not while writing. Two steps, like a head writer going
 * through the pile:
 *
 * 1. Pick: every joke, whole, as a card. Tap the ones that go in; a picked card is outlined in
 *    tape with a tick, and tapping again unpicks it. Nothing moves or disappears while you pick.
 *    The ones already starred start picked.
 * 2. Order: just the picked ones, to drag into the order you'd do them.
 *
 * Done puts the picks at the top in that order, starred, and the rest below them unstarred
 * (arenaMeta.applyChoice). Cancel changes nothing.
 */
import { Check } from 'lucide-react'
import { useState } from 'react'
import type { ArenaItem } from '../../api/arenaTypes'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { SortableList } from '../../components/ui/SortableList'
import { itemPreview, itemTitle } from './arenaMeta'

interface Props {
  headline: string
  /** The jokes, in their current order. */
  jokes: ArenaItem[]
  onClose: () => void
  /** The picked jokes, best first. */
  onDone: (picked: string[]) => void
}

export function ChooseMode({ headline, jokes, onClose, onDone }: Props) {
  const [picked, setPicked] = useState<string[]>(() => jokes.filter((j) => j.keep).map((j) => j.id))
  const [step, setStep] = useState<'pick' | 'order'>('pick')
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const ordered = jokes.filter((j) => picked.includes(j.id)).sort((a, b) => picked.indexOf(a.id) - picked.indexOf(b.id))

  const footer = step === 'pick' ? (
    <div className="flex w-full items-center justify-between gap-2">
      <span className="text-sm text-dim">{picked.length} of {jokes.length} picked</span>
      <span className="flex gap-2">
        <Button variant="quiet" onClick={onClose}>Cancel</Button>
        <Button variant="tape" disabled={picked.length === 0} onClick={() => setStep('order')}>Next: order them</Button>
      </span>
    </div>
  ) : (
    <div className="flex w-full items-center justify-between gap-2">
      <Button variant="quiet" onClick={() => setStep('pick')}>Back</Button>
      <Button variant="tape" onClick={() => onDone(ordered.map((j) => j.id))}>Done</Button>
    </div>
  )

  return (
    <Modal open onOpenChange={(o) => !o && onClose()} wide footer={footer} title={step === 'pick' ? 'Pick the ones that go in' : 'Put them in order'}
      description={step === 'pick' ? 'Read each one out loud. Tap the ones you’d do; tap again to take one out.' : 'Drag them into the order you’d do them, best first. The rest stay below, unstarred.'}>
      <p className="line-clamp-2 border-l-4 border-flare pl-3 text-sm font-semibold">{headline}</p>
      {step === 'pick' ? (
        <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {jokes.map((j) => {
            const on = picked.includes(j.id)
            return (
              <li key={j.id}>
                <button type="button" aria-pressed={on} onClick={() => toggle(j.id)}
                  className={`relative flex h-full w-full flex-col rounded-xl p-3.5 pr-11 text-left leading-snug ring-2 transition-colors ${on ? 'bg-tape/10 ring-tape' : 'bg-ink-3 ring-transparent hover:ring-rule-strong'}`}>
                  <span className={`absolute top-3 right-3 inline-flex size-6 items-center justify-center rounded-full ${on ? 'bg-tape text-tape-ink' : 'ring-2 ring-faint/60'}`}>{on && <Check size={15} strokeWidth={3} />}</span>
                  <span className="font-semibold">{itemTitle(j)}</span>
                  {itemPreview(j) && <span className="mt-1 text-sm whitespace-pre-line text-dim">{itemPreview(j)}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <SortableList items={ordered} label={(j) => itemTitle(j).slice(0, 40)} className="mt-4 space-y-2" onReorder={setPicked}>
          {(j) => (
            <div className="flex gap-3 rounded-lg bg-ink-3 px-3 py-2.5 leading-snug">
              <span className="font-bold text-tape tabular">{ordered.indexOf(j) + 1}</span>
              <span className="min-w-0"><span className="font-semibold">{itemTitle(j)}</span>{itemPreview(j) && <span className="mt-0.5 line-clamp-2 block text-sm text-dim">{itemPreview(j)}</span>}</span>
            </div>
          )}
        </SortableList>
      )}
    </Modal>
  )
}

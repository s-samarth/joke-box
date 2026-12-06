/**
 * Choose: the attempts two at a time, under the headline, and you pick the funnier one. Not the
 * default way to rank: you open it on purpose, on a choosing day, and say both out loud first.
 * Which side each one shows on is random, so neither side wins by habit. At the end you see the
 * new order, and keep it or not. Arrow keys pick on a keyboard; Space is "Too close".
 */
import { useEffect, useState } from 'react'
import type { ArenaItem } from '../../api/arenaTypes'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { finalOrder, isDone, matchup, pick, roundsFor, startDuel, type Duel } from './duel'

interface Props {
  headline: string
  /** The attempts to rank, in their current order. */
  attempts: ArenaItem[]
  onClose: () => void
  /** The new order, best first. */
  onDone: (ids: string[]) => void
}

export function ChooseMode({ headline, attempts, onClose, onDone }: Props) {
  const [duel, setDuel] = useState<Duel>(() => startDuel(attempts.map((a) => a.id)))
  const [flip, setFlip] = useState(() => Math.random() < 0.5)
  const text = (id: string) => attempts.find((a) => a.id === id)?.text.trim() ?? ''
  const pair = matchup(duel)
  const total = roundsFor(attempts.length)
  const choose = (challengerWins: boolean) => {
    setDuel((d) => pick(d, challengerWins))
    setFlip(Math.random() < 0.5)
  }
  const [left, right] = pair ? (flip ? [pair.holder, pair.challenger] : [pair.challenger, pair.holder]) : ['', '']
  const pickSide = (id: string) => pair && choose(id === pair.challenger)

  useEffect(() => {
    if (!pair) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') pickSide(left)
      else if (e.key === 'ArrowRight') pickSide(right)
      else if (e.key === ' ') choose(false)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const card = (id: string, label: string) => (
    <button type="button" onClick={() => pickSide(id)} aria-label={`${label}: ${text(id)}`}
      className="flex min-h-36 flex-1 flex-col justify-between gap-4 rounded-xl bg-ink-3 p-4 text-left text-[17px] leading-snug ring-1 ring-rule transition-colors hover:ring-flare focus-visible:ring-flare">
      <span className="whitespace-pre-wrap">{text(id)}</span>
      <span className="text-sm font-semibold text-flare">{label}</span>
    </button>
  )

  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={isDone(duel) ? 'Your order' : 'Choose'} wide
      description={isDone(duel) ? `${duel.rounds} picks.` : 'Say both out loud, then pick the funnier one.'}>
      <div className="rounded-lg border-l-4 border-flare bg-ink-2 px-3 py-2 font-semibold leading-snug">{headline}</div>
      {pair ? (
        <>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink-4" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={duel.rounds}>
            <div className="h-full bg-flare" style={{ width: `${Math.min(100, (duel.rounds / Math.max(total, 1)) * 100)}%` }} />
          </div>
          <div className="mt-4 flex flex-col items-stretch gap-3 sm:flex-row">
            {card(left, 'This one')}
            <span aria-hidden className="headline self-center text-2xl text-flare">vs</span>
            {card(right, 'This one')}
          </div>
          <div className="mt-4 flex justify-between gap-2">
            <Button variant="quiet" small onClick={onClose}>Stop</Button>
            <Button variant="plain" small onClick={() => choose(false)}>Too close</Button>
          </div>
        </>
      ) : (
        <>
          <ol className="mt-4 space-y-2">
            {finalOrder(duel).map((id, n) => (
              <li key={id} className="flex gap-3 rounded-lg bg-ink-3 px-3 py-2 leading-snug"><span className="font-bold text-tape tabular">{n + 1}</span><span className="whitespace-pre-wrap">{text(id)}</span></li>
            ))}
          </ol>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button variant="quiet" small onClick={onClose}>Keep the old order</Button>
            <Button variant="tape" small onClick={() => onDone(finalOrder(duel))}>Use this order</Button>
          </div>
        </>
      )}
    </Modal>
  )
}

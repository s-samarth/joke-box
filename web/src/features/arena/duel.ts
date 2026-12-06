/**
 * Choose: rank attempts two at a time. You're shown two and pick the funnier one; the order
 * builds up by binary insertion, so ten attempts take about twenty picks, not forty-five.
 *
 * The first attempt starts the order. Each next one is compared with the middle of the order
 * so far, then the middle of the half it belongs in, until its place is found. "Too close" keeps
 * the order they had (the one already placed stays ahead). Pure state, so it can be tested.
 */
export interface Duel {
  /** Ranked so far, best first. */
  placed: string[]
  /** Still to place, in their old order. */
  waiting: string[]
  /** The search range in `placed` for waiting[0]. */
  lo: number
  hi: number
  /** Picks made so far. */
  rounds: number
}

export function startDuel(ids: string[]): Duel {
  return { placed: ids.slice(0, 1), waiting: ids.slice(1), lo: 0, hi: Math.min(ids.length, 1), rounds: 0 }
}

export const isDone = (d: Duel) => d.waiting.length === 0

/** The two to compare now: the one being placed, and the one it's measured against. */
export function matchup(d: Duel): { challenger: string; holder: string } | null {
  if (isDone(d)) return null
  return { challenger: d.waiting[0], holder: d.placed[Math.floor((d.lo + d.hi) / 2)] }
}

/** Record a pick: did the challenger win (it's funnier than the holder)? */
export function pick(d: Duel, challengerWins: boolean): Duel {
  if (isDone(d)) return d
  const mid = Math.floor((d.lo + d.hi) / 2)
  const lo = challengerWins ? d.lo : mid + 1
  const hi = challengerWins ? mid : d.hi
  const rounds = d.rounds + 1
  if (lo < hi) return { ...d, lo, hi, rounds }
  const placed = [...d.placed.slice(0, lo), d.waiting[0], ...d.placed.slice(lo)]
  const waiting = d.waiting.slice(1)
  return { placed, waiting, lo: 0, hi: waiting.length ? placed.length : 0, rounds }
}

/** About how many picks a whole run takes (the most it can take), for the progress bar. */
export const roundsFor = (count: number): number => {
  let total = 0
  for (let n = 1; n < count; n += 1) total += Math.ceil(Math.log2(n + 1))
  return total
}

/** The final order: placed, then anything not reached (a run stopped early never gets here). */
export const finalOrder = (d: Duel): string[] => [...d.placed, ...d.waiting]

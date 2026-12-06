import { describe, expect, it } from 'vitest'
import { finalOrder, isDone, matchup, pick, roundsFor, startDuel, type Duel } from './duel'

/** Run a whole duel, picking by a hidden true order (lower score is funnier). */
function run(ids: string[], score: Record<string, number>, tooClose = false): Duel {
  let d = startDuel(ids)
  for (let guard = 0; !isDone(d) && guard < 200; guard += 1) {
    const m = matchup(d)!
    d = pick(d, tooClose ? false : score[m.challenger] < score[m.holder])
  }
  return d
}

describe('Choose (pairwise ranking)', () => {
  it('finds the true order', () => {
    const score = { a: 4, b: 1, c: 3, d: 0, e: 2 }
    const d = run(['a', 'b', 'c', 'd', 'e'], score)
    expect(finalOrder(d)).toEqual(['d', 'b', 'e', 'c', 'a'])
  })

  it('takes no more picks than binary insertion needs', () => {
    const ids = Array.from({ length: 10 }, (_, n) => `j${n}`)
    const score = Object.fromEntries(ids.map((id, n) => [id, (n * 7) % 10]))
    const d = run(ids, score)
    expect(d.rounds).toBeLessThanOrEqual(roundsFor(10))
    expect(roundsFor(10)).toBe(25)
  })

  it('"Too close" every time keeps the order they had', () => {
    expect(finalOrder(run(['x', 'y', 'z'], {}, true))).toEqual(['x', 'y', 'z'])
  })

  it('has nothing to choose with one or none', () => {
    expect(isDone(startDuel(['only']))).toBe(true)
    expect(matchup(startDuel([]))).toBeNull()
    expect(roundsFor(1)).toBe(0)
  })
})

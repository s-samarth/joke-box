import { describe, expect, it } from 'vitest'
import type { ArenaItem, ArenaStory } from '../../api/arenaTypes'
import { ageInDays, freshness, matchesStory, rankedOf, reorder, setCut, switchKind, tally, withAttempts } from './arenaMeta'

const item = (id: string, kind: ArenaItem['kind'] = 'joke', more: Partial<ArenaItem> = {}): ArenaItem =>
  ({ id, kind, text: `Fake ${id}`, keep: false, cut: false, joke_id: null, check: null, ...more })
const ids = (items: ArenaItem[]) => items.map((i) => i.id)

describe('Arena items', () => {
  const items = [item('a'), item('n1', 'note'), item('b', 'joke', { keep: true }), item('x', 'joke', { cut: true })]

  it('keeps attempts ranked, cut ones last, notes after', () => {
    expect(ids(withAttempts(items, [item('x', 'joke', { cut: true }), item('b'), item('a')]))).toEqual(['b', 'a', 'x', 'n1'])
  })

  it('reorders only the ranked attempts', () => {
    expect(ids(reorder(items, ['b', 'a']))).toEqual(['b', 'a', 'x', 'n1'])
  })

  it('cuts to the bottom and brings back to the end of the ranking, unkept', () => {
    const cut = setCut(items, 'b', true)
    expect(ids(rankedOf(cut))).toEqual(['a'])
    expect(cut.find((i) => i.id === 'b')).toMatchObject({ cut: true, keep: false })
    expect(ids(rankedOf(setCut(cut, 'x', false)))).toEqual(['a', 'x'])
  })

  it('turns an attempt into a note and back, starting fresh', () => {
    const noted = switchKind(items, 'b')
    expect(noted.find((i) => i.id === 'b')).toMatchObject({ kind: 'note', keep: false })
    const back = switchKind(noted, 'n1')
    expect(ids(rankedOf(back))).toEqual(['a', 'n1'])
  })

  it('counts written and kept attempts, not empty boxes or notes', () => {
    expect(tally([...items, item('e', 'joke', { text: ' ' })])).toEqual({ written: 3, kept: 1, promoted: 0, notes: 1 })
  })
})

describe('How fresh a headline is', () => {
  const now = new Date('2026-12-07T10:00:00+05:30')
  it('counts IST days', () => {
    expect(ageInDays('2026-12-06T19:00:00Z', now)).toBe(0) // 00:30 IST on the 7th
    expect(freshness('2026-12-06T10:00:00Z', now)).toEqual({ label: 'yesterday', tone: 'stale' })
    expect(freshness('2026-11-30T10:00:00Z', now)).toEqual({ label: '7 days old', tone: 'old' })
  })

  it('filters by today, keepers and facts to check, and searches everything under it', () => {
    const at = '2026-12-07T03:00:00Z'
    const story: ArenaStory = { id: 's', headline: 'Fake honk meter', link: '', items: [item('a', 'joke', { keep: true }), item('n', 'note', { check: 'open', text: 'Fake: check the 40%' })], version: 1, created_at: at, updated_at: at }
    expect(matchesStory(story, 'today', '', now)).toBe(true)
    expect(matchesStory(story, 'kept', 'honk', now)).toBe(true)
    expect(matchesStory(story, 'checks', '40%', now)).toBe(true)
    expect(matchesStory(story, 'all', 'nothing-here', now)).toBe(false)
  })
})

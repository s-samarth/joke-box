import { describe, expect, it } from 'vitest'
import type { ArenaItem, ArenaStory } from '../../api/arenaTypes'
import { addItem, ageInDays, applyChoice, blankItem, freshness, itemPreview, itemTitle, jokesOf, matchesStory, reorder, switchKind, tally } from './arenaMeta'

const item = (id: string, kind: ArenaItem['kind'] = 'joke', more: Partial<ArenaItem> = {}): ArenaItem =>
  ({ id, kind, title: '', text: `Fake ${id}`, keep: false, check: null, ...more })
const ids = (items: ArenaItem[]) => items.map((i) => i.id)

describe('Arena items', () => {
  const items = [item('a'), item('n1', 'note'), item('b', 'joke', { keep: true }), item('c')]

  it('keeps jokes ranked and notes after them', () => {
    expect(ids(reorder(items, ['c', 'a']))).toEqual(['c', 'a', 'b', 'n1'])
    expect(ids(addItem(items, item('d')))).toEqual(['a', 'b', 'c', 'd', 'n1'])
  })

  it('Choose puts the picks on top in order, starred, and unstars the rest', () => {
    const chosen = applyChoice(items, ['c', 'a'])
    expect(ids(chosen)).toEqual(['c', 'a', 'b', 'n1'])
    expect(jokesOf(chosen).map((j) => j.keep)).toEqual([true, true, false])
  })

  it('turns a joke into a note and back, starting fresh', () => {
    const noted = switchKind(items, 'b')
    expect(noted.find((i) => i.id === 'b')).toMatchObject({ kind: 'note', keep: false })
    expect(ids(jokesOf(switchKind(noted, 'n1')))).toEqual(['a', 'c', 'n1'])
  })

  it('counts jokes with words and the starred ones, not empty ones', () => {
    expect(tally([...items, blankItem('joke')])).toEqual({ written: 3, kept: 1, notes: 1 })
  })

  it('names an item by its title, else its first line', () => {
    const untitled = item('x', 'joke', { text: 'Fake first\nFake second' })
    expect([itemTitle(untitled), itemPreview(untitled)]).toEqual(['Fake first', 'Fake second'])
    const titled = { ...untitled, title: 'Fake title' }
    expect([itemTitle(titled), itemPreview(titled)]).toEqual(['Fake title', 'Fake first\nFake second'])
    expect(itemTitle(blankItem('note'))).toBe('Empty note')
  })
})

describe('How fresh a headline is', () => {
  const now = new Date('2026-12-07T10:00:00+05:30')
  it('counts IST days', () => {
    expect(ageInDays('2026-12-06T19:00:00Z', now)).toBe(0) // 00:30 IST on the 7th
    expect(freshness('2026-12-06T10:00:00Z', now)).toEqual({ label: 'yesterday', tone: 'stale' })
    expect(freshness('2026-11-30T10:00:00Z', now)).toEqual({ label: '7 days old', tone: 'old' })
  })

  it('filters by today, starred and facts to check, and searches titles and words', () => {
    const at = '2026-12-07T03:00:00Z'
    const story: ArenaStory = { id: 's', headline: 'Fake honk meter', link: '', items: [item('a', 'joke', { keep: true, title: 'Fake red' }), item('n', 'note', { check: 'open', text: 'Fake: check the 40%' })], version: 1, created_at: at, updated_at: at }
    expect(matchesStory(story, 'today', '', now)).toBe(true)
    expect(matchesStory(story, 'kept', 'red', now)).toBe(true)
    expect(matchesStory(story, 'checks', '40%', now)).toBe(true)
    expect(matchesStory(story, 'all', 'nothing-here', now)).toBe(false)
  })
})

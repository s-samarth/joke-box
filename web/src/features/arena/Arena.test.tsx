import { describe, expect, it } from 'vitest'
import { arenaKeys } from '../../api/arena'
import type { ArenaItem, ArenaStory } from '../../api/arenaTypes'
import { demoSeed, jokes } from '../../test/demo'
import { renderAt, textOf } from '../../test/render'
import { ArenaLayout } from './ArenaLayout'
import { ArenaPage } from './ArenaPage'

const at = new Date().toISOString()
const item = (id: string, text: string, more: Partial<ArenaItem> = {}): ArenaItem => ({ id, kind: 'joke', text, keep: false, cut: false, joke_id: null, check: null, ...more })
const stories: ArenaStory[] = [{
  id: 's-honk', headline: 'Fake: city installs a honk meter', link: '', version: 1, created_at: at, updated_at: at,
  items: [
    item('a1', 'Fake: red since Tuesday', { keep: true, joke_id: jokes[0].id }),
    item('a2', 'Fake: a light that takes feedback'),
    item('a3', 'Fake: honking politely', { cut: true }),
    item('n1', 'Fake: check the 40% figure', { kind: 'note', check: 'open' }),
  ],
}]
const seed = () => demoSeed([[arenaKeys.list, stories]])

describe('Arena list', () => {
  it('shows each headline with its age, keep rate and facts to check', () => {
    const text = textOf(renderAt(<ArenaLayout />, { route: '/arena', at: '/arena', seed: seed() }))
    expect(text).toContain('Fake: city installs a honk meter')
    expect(text).toContain('3 attempts · 1 kept')
    expect(text).toContain('1 in Jokes')
    expect(text).toContain('1 to check')
    expect(text).toContain('today')
  })
})

describe('A headline', () => {
  const page = (width?: number) => renderAt(<ArenaPage />, { route: '/arena/:storyId', at: '/arena/s-honk', width, seed: seed() })

  it('ranks attempts, keeps notes apart, and links a promoted one', () => {
    const html = page()
    expect(html).toContain('Fake: red since Tuesday')
    expect(html).toContain('aria-label="Attempt 1"')
    expect(html).toContain('aria-label="Attempt 2"')
    expect(html).not.toContain('aria-label="Attempt 3"') // the cut one isn't ranked
    expect(html).toContain('aria-label="Note"')
    expect(html).toContain(`/jokes/${jokes[0].id}`)
    const text = textOf(html)
    expect(text).toContain('3 written · 1 kept · 1 in Jokes')
    expect(text).toContain('Choose')
    expect(text).toContain('1 cut')
  })

  it('switches between attempts and notes on a phone', () => {
    expect(textOf(page(390))).toContain('Attempts 2 Notes 1')
  })

  it('says when it’s gone', () => {
    expect(textOf(renderAt(<ArenaPage />, { route: '/arena/:storyId', at: '/arena/nope', seed: seed() }))).toMatch(/not found/i)
  })
})

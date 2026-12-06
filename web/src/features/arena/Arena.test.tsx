import { describe, expect, it } from 'vitest'
import { arenaKeys } from '../../api/arena'
import type { ArenaItem, ArenaStory } from '../../api/arenaTypes'
import { demoSeed } from '../../test/demo'
import { renderAt, textOf } from '../../test/render'
import { ArenaLayout } from './ArenaLayout'
import { ArenaPage } from './ArenaPage'

const at = new Date().toISOString()
const item = (id: string, text: string, more: Partial<ArenaItem> = {}): ArenaItem => ({ id, kind: 'joke', title: '', text, keep: false, check: null, ...more })
const stories: ArenaStory[] = [{
  id: 's-honk', headline: 'Fake: city installs a honk meter', link: '', version: 1, created_at: at, updated_at: at,
  items: [
    item('a1', 'Fake: red since Tuesday.\nFake tag: and Wednesday.', { keep: true, title: 'Fake red' }),
    item('a2', 'Fake: a light that takes feedback'),
    item('n1', 'Fake: check the 40% figure', { kind: 'note', check: 'open' }),
  ],
}]
const seed = () => demoSeed([[arenaKeys.list, stories]])

describe('Arena list', () => {
  it('shows each headline with its age, starred count and facts to check', () => {
    const text = textOf(renderAt(<ArenaLayout />, { route: '/arena', at: '/arena', seed: seed() }))
    expect(text).toContain('Fake: city installs a honk meter')
    expect(text).toContain('2 jokes · 1 starred · 1 note')
    expect(text).toContain('1 to check')
    expect(text).toContain('today')
  })
})

describe('A headline', () => {
  const page = (width?: number) => renderAt(<ArenaPage />, { route: '/arena/:storyId/:itemId?', at: '/arena/s-honk', width, seed: seed() })

  it('lists ranked jokes by title and notes apart, each opening its own page', () => {
    const html = page()
    expect(html).toContain('href="/arena/s-honk/a1"')
    expect(html).toContain('href="/arena/s-honk/n1"')
    const text = textOf(html)
    expect(text).toContain('1 Fake red Fake: red since Tuesday.')
    expect(text).toContain('2 Fake: a light that takes feedback')
    expect(text).toContain('2 jokes · 1 starred')
    expect(text).toContain('Choose')
    expect(text).not.toMatch(/Cut|Promote|attempt/i)
  })

  it('switches between jokes and notes on a phone', () => {
    expect(textOf(page(390))).toContain('Jokes 2 Notes 1')
  })
})

describe('A joke’s own page', () => {
  it('has the headline for context, a title and room for the whole joke', () => {
    const html = renderAt(<ArenaPage />, { route: '/arena/:storyId/:itemId?', at: '/arena/s-honk/a1', seed: seed() })
    expect(html).toContain('value="Fake red"')
    expect(html).toContain('and Wednesday.')
    const text = textOf(html)
    expect(text).toContain('Fake: city installs a honk meter')
    expect(text).toContain('Joke 1')
    expect(text).toContain('Make it a note')
  })

  it('says when it’s gone', () => {
    expect(textOf(renderAt(<ArenaPage />, { route: '/arena/:storyId/:itemId?', at: '/arena/nope/x', seed: seed() }))).toMatch(/not found/i)
  })
})

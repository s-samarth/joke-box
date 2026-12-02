import { describe, expect, it } from 'vitest'
import { keys } from '../../api/queryClient'
import { demoSeed, premises } from '../../test/demo'
import { renderAt, textOf } from '../../test/render'
import { PremisePage } from './PremisePage'
import { PremisesLayout } from './PremisesLayout'

const list = (at = '/premises', width?: number) => renderAt(<PremisesLayout />, { route: '/premises/*', at, width, seed: demoSeed() })
const premise = (id: string, width?: number) =>
  renderAt(<PremisePage />, { route: '/premises/:premiseId', at: `/premises/${id}`, width, seed: demoSeed() })

describe('Premises list', () => {
  it('lists each premise with its jokes, topic and status, and hides Discarded ones', () => {
    const text = textOf(list())
    expect(text).toContain('2 of 3 premises · 1 discarded hidden')
    expect(text).toContain('Fake take: airports treat everyone as a suspect 2 jokes · Airports Stage Ready')
    expect(text).toContain('Fake take: gate numbers are a suggestion 1 joke · Airports')
    expect(text).not.toContain('a discarded idea about trolleys')
  })

  it('shows Discarded ones when asked', () => {
    expect(textOf(list('/premises?discarded=show'))).toContain('Fake take: a discarded idea about trolleys')
  })

  it('filters by status and by words', () => {
    const ready = textOf(list('/premises?status=Stage%20Ready'))
    expect(ready).toContain('airports treat everyone as a suspect')
    expect(ready).not.toContain('gate numbers are a suggestion')
    const searched = textOf(list('/premises?q=gate'))
    expect(searched).toContain('gate numbers are a suggestion')
    expect(searched).not.toContain('airports treat everyone as a suspect')
  })

  it('links each premise to its page', () => {
    expect(list()).toContain('href="/premises/p-suspect"')
  })

  it('shows the list on a phone', () => {
    expect(textOf(list('/premises', 390))).toContain('gate numbers are a suggestion')
  })

  it('says so when there are none', () => {
    const empty = textOf(renderAt(<PremisesLayout />, { route: '/premises/*', at: '/premises', seed: demoSeed([[keys.premises, []]]) }))
    expect(empty).not.toContain('Fake take')
    expect(empty).toMatch(/no premises/i)
  })
})

describe('A premise', () => {
  it('shows its take, why it’s true, labels and where it came from', () => {
    const html = premise('p-suspect')
    const text = textOf(html)
    expect(text).toContain('Fake take: airports treat everyone as a suspect')
    expect(html).toContain('Fake reason: they search the pilot too')
    expect(text).toContain('From observations Fake note: everyone stacks the grey trays differently Airports · Set ideas')
    // Its strength, Vibe and Generic answer are picked.
    expect(html).toContain('aria-checked="true" aria-label="Strong"')
    expect(html).toMatch(/aria-checked="true"[^>]*>(<[^>]+>)*Riled up/)
    expect(html).toMatch(/aria-checked="true"[^>]*>Non-generic/)
    expect(html).toMatch(/aria-checked="false"[^>]*>Unrated/)
  })

  it('lists the jokes on it with their total time', () => {
    const text = textOf(premise('p-suspect'))
    expect(text).toContain('2 jokes, 1m 25s')
    expect(text).toContain('Fake setup: the scanner asked for my shoes')
    expect(text).toContain('Fake setup: I took off my belt')
    expect(text).not.toContain('my cat reads my emails')
  })

  it('works on a phone', () => {
    expect(textOf(premise('p-gate', 390))).toContain('Fake take: gate numbers are a suggestion')
  })

  it('says when it’s gone', () => {
    expect(premises.some((p) => p.id === 'p-missing')).toBe(false)
    expect(textOf(premise('p-missing'))).toMatch(/not found|gone|deleted/i)
  })
})

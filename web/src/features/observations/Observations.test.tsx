import { describe, expect, it } from 'vitest'
import { keys } from '../../api/queryClient'
import type { Observation } from '../../api/types'
import { demoSeed, observations } from '../../test/demo'
import { renderAt, textOf } from '../../test/render'
import { ObservationPage } from './ObservationPage'
import { ObservationsLayout } from './ObservationsLayout'

const tossed: Observation = { ...observations[1], id: 'o-tossed', text: 'Fake note: a thought about escalators, thrown out', status: 'Discarded' }
const list = (at = '/observations', width?: number) =>
  textOf(renderAt(<ObservationsLayout />, { route: '/observations/*', at, width, seed: demoSeed([[keys.observations, [...observations, tossed]]]) }))
const page = (id: string) => renderAt(<ObservationPage />, { route: '/observations/:observationId', at: `/observations/${id}`, seed: demoSeed() })

describe('Observations list', () => {
  it('lists each with its topic, kind, what came from it and status', () => {
    const text = list()
    expect(text).toContain('Fake note: everyone stacks the grey trays differently Airports · Set ideas · 1 joke · 1 premise · 20 Nov 2026 Work in Progress')
    expect(text).toContain('Fake note: the cat sits on warm laptops · Not used yet')
  })

  it('hides Discarded ones until asked', () => {
    expect(list()).not.toContain('escalators')
    expect(list('/observations?discarded=show')).toContain('escalators')
  })

  it('filters to ones not used yet, by kind and by words', () => {
    const unused = list('/observations?unused=1')
    expect(unused).toContain('warm laptops')
    expect(unused).not.toContain('grey trays')
    const kind = list('/observations?kind=k-set')
    expect(kind).toContain('grey trays')
    expect(kind).not.toContain('warm laptops')
    const searched = list('/observations?q=laptops')
    expect(searched).toContain('warm laptops')
    expect(searched).not.toContain('grey trays')
  })

  it('shows the list on a phone', () => {
    expect(list('/observations', 390)).toContain('warm laptops')
  })
})

describe('An observation', () => {
  it('shows its words, notes and labels', () => {
    const html = page('o-tray')
    expect(html).toContain('Fake note: everyone stacks the grey trays differently')
    expect(html).toContain('Fake extra')
    expect(html).toContain('aria-checked="true" aria-label="Decent"')
  })

  it('lists the jokes and premises that came from it', () => {
    const text = textOf(page('o-tray'))
    expect(text).toContain('Jokes from it Fake setup: the scanner asked for my shoes Airports')
    expect(text).toContain('Premises from it Fake take: airports treat everyone as a suspect Airports')
    expect(text).toContain('Not in a brainstorm yet.')
  })

  it('offers to turn an unused one into a joke or a premise', () => {
    const text = textOf(page('o-plain'))
    expect(text).toContain('Write a joke from it')
    expect(text).toContain('Write a premise from it')
    expect(text).not.toContain('Fake setup: the scanner asked for my shoes')
  })

  it('says when it’s gone', () => {
    expect(textOf(page('o-missing'))).toMatch(/not found|gone|deleted/i)
  })
})

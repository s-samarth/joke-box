import { describe, expect, it } from 'vitest'
import type { Noticing } from '../../api/noticingTypes'
import { noticingKeys } from '../../api/noticings'
import { demoSeed, jokes, observations } from '../../test/demo'
import { renderAt, textOf } from '../../test/render'
import { NoticingLayout } from './NoticingLayout'
import { NoticingPage } from './NoticingPage'

const at = '2026-11-20T10:00:00Z'
const base = { observation_ids: [], premise_ids: [], joke_ids: [], version: 1, created_at: at, updated_at: at }
const noticings: Noticing[] = [
  { ...base, id: 'n-lift', title: 'Fake lift', body: 'Fake: the lift says capacity 8\n\nFake: four of us already look offended', topic_ids: ['t-air', 't-pets'], starred: true, observation_ids: [observations[0].id], joke_ids: [jokes[0].id] },
  { ...base, id: 'n-plain', title: '', body: 'Fake: the dentist asks questions mid-drill\nFake second line', topic_ids: [], starred: false, created_at: '2026-11-25T10:00:00Z', updated_at: '2026-11-25T10:00:00Z' },
]
const seed = () => demoSeed([[noticingKeys.list, noticings]])
const list = (path = '/noticing', width?: number) => textOf(renderAt(<NoticingLayout />, { route: '/noticing/*', at: path, width, seed: seed() }))
const page = (id: string) => renderAt(<NoticingPage />, { route: '/noticing/:noticingId', at: `/noticing/${id}`, seed: seed() })

describe('Noticing list', () => {
  it('shows each by its title, or its first line when it has none, newest first', () => {
    const text = list()
    expect(text).toContain('Fake: the dentist asks questions mid-drill Fake second line')
    expect(text).toContain('Fake lift Fake: the lift says capacity 8')
    expect(text.indexOf('dentist')).toBeLessThan(text.indexOf('Fake lift'))
    expect(text).toContain('Airports, Pets · 1 observation · 1 joke')
  })

  it('filters by any picked topic, by the star and by words', () => {
    expect(list('/noticing?topics=t-pets')).not.toContain('dentist')
    expect(list('/noticing?star=unstarred')).not.toContain('Fake lift')
    expect(list('/noticing?q=offended')).not.toContain('dentist')
    expect(list('/noticing?sort=old').indexOf('Fake lift')).toBeLessThan(list('/noticing?sort=old').indexOf('dentist'))
  })

  it('shows the list on a phone, with the Ideas switch', () => {
    const text = list('/noticing', 390)
    expect(text).toContain('Noticing 2')
    expect(text).toContain('Fake lift')
  })
})

describe('A noticing', () => {
  it('is a page: title, topics, the words, and what came from it', () => {
    const html = page('n-lift')
    expect(html).toContain('value="Fake lift"')
    expect(html).toContain('four of us already look offended')
    const text = textOf(html)
    expect(text).toContain('Airports')
    expect(text).toContain('Make something')
    expect(text).toContain('Dig')
    expect(text).toContain(`Became Observation ${observations[0].text}`)
  })

  it('says when it’s gone', () => {
    expect(textOf(page('n-missing'))).toMatch(/not found/i)
  })
})

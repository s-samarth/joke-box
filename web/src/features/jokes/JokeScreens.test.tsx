import { describe, expect, it, vi } from 'vitest'
import { keys } from '../../api/queryClient'
import { clusters, demoSeed, jokes } from '../../test/demo'
import { renderAt, textOf } from '../../test/render'
import { ClusterPage } from './cluster/ClusterPage'
import { JokePage } from './JokePage'
import { JokesLayout } from './JokesLayout'

// The online and sync badges read stores with no server snapshot: render them as on the client.
vi.mock('react', async (load) => {
  const react = await load<typeof import('react')>()
  const useSyncExternalStore: typeof react.useSyncExternalStore = (sub, get, server) => react.useSyncExternalStore(sub, get, server ?? get)
  return { ...react, default: { ...react, useSyncExternalStore }, useSyncExternalStore }
})

const list = (at = '/jokes', width?: number) => textOf(renderAt(<JokesLayout />, { route: '/jokes/*', at, width, seed: demoSeed() }))
const joke = (id: string) => renderAt(<JokePage />, { route: '/jokes/:jokeId', at: `/jokes/${id}`, seed: demoSeed() })
const cluster = (id: string, seed = demoSeed()) => textOf(renderAt(<ClusterPage />, { route: '/jokes/c/:clusterId', at: `/jokes/c/${id}`, seed }))

describe('Jokes list', () => {
  it('counts a cluster as one piece of material, by its name', () => {
    const text = list()
    expect(text).toContain('6 jokes')
    expect(text).toContain('Cat as office worker 2 versions')
    expect(text).not.toContain('my cat checks my inbox')
  })

  it('shows each joke with its type, topic, date and time', () => {
    expect(list()).toContain('Fake setup: the scanner asked for my shoes Fake punch: it kept the left one One-liner Airports 20 Nov 2026 0:45')
  })

  it('filters by topic, premise and words', () => {
    const pets = list('/jokes?topic=t-pets')
    expect(pets).toContain('Cat as office worker')
    expect(pets).not.toContain('the scanner asked for my shoes')
    const onPremise = list('/jokes?premise=p-suspect')
    expect(onPremise).toContain('I took off my belt')
    expect(onPremise).not.toContain('the gate changed twice')
    const searched = list('/jokes?q=socks')
    expect(searched).toContain('a standalone bit about socks')
    expect(searched).not.toContain('I took off my belt')
  })

  it('shows the list on a phone', () => {
    expect(list('/jokes', 390)).toContain('a standalone bit about socks')
  })
})

describe('A joke', () => {
  it('shows its words, premise and where it came from', () => {
    const html = joke('j-shoes')
    const text = textOf(html)
    expect(html).toContain('Fake setup: the scanner asked for my shoes')
    expect(html).toContain('Fake punch: it kept the left one')
    expect(text).toContain('Premise Fake take: airports treat everyone as a suspect')
    expect(text).toContain('From observations Fake note: everyone stacks the grey trays differently')
  })

  it('lists the sets it is in and how it went on stage', () => {
    const text = textOf(joke('j-shoes'))
    expect(text).toContain('In sets Fake Friday ten 5 jokes')
    expect(text).toContain('Done at 1 show: 1 killed. Last done 21 Nov 2026.')
  })

  it('says when it hasn’t been in a set or done at a show', () => {
    const text = textOf(joke('j-cat-alt'))
    expect(text).not.toContain('Fake Friday ten')
    expect(text).not.toContain('Done at')
  })

  it('says when it’s gone', () => {
    expect(textOf(joke('j-missing'))).toMatch(/not found|gone|deleted/i)
  })
})

describe('A cluster', () => {
  it('shows its name, notes and every version, the lead first', () => {
    const text = cluster('c-cat')
    expect(text).toContain('Cluster · Pets · 2 versions Cat as office worker Made-up cluster notes')
    expect(text).toMatch(/Lead Fake setup: my cat reads my emails .* Make lead Fake setup: my cat checks my inbox/)
  })

  it('moves the lead to the version picked', () => {
    const swapped = demoSeed([[keys.clusters, [{ ...clusters[0], lead_joke_id: 'j-cat-alt' }]]])
    expect(cluster('c-cat', swapped)).toMatch(/Lead Fake setup: my cat checks my inbox .* Make lead Fake setup: my cat reads my emails/)
  })

  it('hands the lead on when the lead is Discarded', () => {
    const seed = demoSeed([[keys.jokes, jokes.map((j) => (j.id === 'j-cat-lead' ? { ...j, status: 'Discarded' } : j))]])
    expect(cluster('c-cat', seed)).toMatch(/Lead Fake setup: my cat checks my inbox/)
  })
})

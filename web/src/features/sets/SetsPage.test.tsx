import { describe, expect, it } from 'vitest'
import { keys } from '../../api/queryClient'
import type { Setlist } from '../../api/types'
import { demoSeed, emptySetlist, setlist } from '../../test/demo'
import { renderAt, textOf } from '../../test/render'
import { SetsPage } from './SetsPage'

const page = (at = '/sets', sets: Setlist[] = [setlist, emptySetlist]) =>
  renderAt(<SetsPage />, { route: '/sets', at, seed: demoSeed([[keys.setlists, sets]]) })

describe('Sets page', () => {
  it('shows a card per set with its point, spine, checks and length', () => {
    const text = textOf(page())
    expect(text).toContain('Fake Friday ten')
    expect(text).toContain('Sat, 5 Dec · Made-up Comedy Cellar · 10:00 slot')
    expect(text).toContain('“Fake point: travel makes us all suspects”')
    // The spine: each beat's cue and time, in running order.
    expect(text).toMatch(/Security 4:00 Cat 3:00/)
    expect(text).toContain('3:00 to plan')
    expect(text).toContain('1 turn with no reason')
    expect(text).toContain('7:00 of 10:00 · 2 beats · 5 jokes')
    expect(text).toContain('Open mic')
  })

  it('asks an empty set for its point and first beat', () => {
    const text = textOf(page())
    expect(text).toContain('Fake blank set')
    expect(text).toContain('No beats yet.')
    expect(text).toContain('0:00 of 10:00 · 0 beats · 0 jokes')
  })

  it('counts each status chip and leaves Discarded out of All', () => {
    const tossed = { ...emptySetlist, id: 's-tossed', name: 'Fake tossed set', status: 'Discarded' as const }
    const html = page('/sets', [setlist, emptySetlist, tossed])
    expect(textOf(html)).toContain('All 2 Draft 1 Work in Progress 1 Stage Ready 0 Discarded 1')
    expect(html).not.toContain('Fake tossed set')
    expect(html).toMatch(/aria-pressed="true"[^>]*>All/)
    const discarded = page('/sets?status=Discarded', [setlist, emptySetlist, tossed])
    expect(discarded).toContain('Fake tossed set')
    expect(discarded).not.toContain('Fake Friday ten')
  })

  it('says so when no set has the picked status', () => {
    expect(textOf(page('/sets?status=Stage%20Ready'))).toContain('No sets are Stage Ready yet.')
  })

  it('shows the empty state with no sets at all', () => {
    const text = textOf(page('/sets', []))
    expect(text).toContain('No sets yet')
    expect(text).not.toContain('Show sets by status')
  })

  it('links each card to its builder', () => {
    expect(page()).toContain('href="/sets/s-demo"')
  })
})

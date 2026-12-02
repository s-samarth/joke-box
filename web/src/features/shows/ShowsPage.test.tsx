import type { ReactNode } from 'react'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { keys } from '../../api/queryClient'
import type { PerformanceLog } from '../../api/types'
import { demoSeed, logs } from '../../test/demo'
import { renderAt, textOf } from '../../test/render'
import { ShowDetail } from './ShowDetail'
import { ShowsPage } from './ShowsPage'

// A sheet renders in place, so its words are in the HTML (no document to portal into).
vi.mock('@radix-ui/react-dialog', async (load) => ({ ...(await load<object>()), Portal: ({ children }: { children: ReactNode }) => children }))

const [cellar] = logs
const older: PerformanceLog = {
  ...cellar, id: 'l-attic', venue_name: 'Pretend Attic Club', performed_at: '2026-10-02T15:30:00Z', duration_seconds: 300, audience_size: 12,
  rating: 2, topic_ids: ['t-pets'], notes: 'Fake remark: the mic kept cutting out', laughs: null, jokes: [],
}
const page = (at = '/shows', list: PerformanceLog[] = [cellar, older], width?: number) =>
  textOf(renderAt(<ShowsPage />, { route: '/shows', at, width, seed: demoSeed([[keys.logs, list]]) }))

describe('Shows page', () => {
  // Streaks and "this month" count from today, so today stays put.
  beforeAll(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime('2026-11-25T06:00:00Z') })
  afterAll(() => vi.useRealTimers())

  it('lists every show, newest first, with venue, time, crowd, topics and remarks', () => {
    const text = page()
    expect(text).toContain('Every show 2 of 2')
    const rows = text.slice(text.indexOf('Date Venue On stage Crowd Rating Topics Remarks'))
    expect(rows).toContain('21 Nov 2026 Sat Made-up Comedy Cellar 7:00 40 Airports Fake remark: the front row was asleep')
    expect(rows).toContain('2 Oct 2026 Fri Pretend Attic Club 5:00 12 Pets Fake remark: the mic kept cutting out')
    expect(rows.indexOf('Made-up Comedy Cellar')).toBeLessThan(rows.indexOf('Pretend Attic Club'))
  })

  it('adds the shows up, weighting by length, with LPM only where laughs were counted', () => {
    const text = page()
    expect(text).toContain('Shows 2 On stage 12m 00s')
    // (4 × 7 + 2 × 5) / 12 minutes of stage time.
    expect(text).toContain('Avg rating 3.2 of 5')
    expect(text).toContain('2.3 LPM, rough over the show you counted laughs for')
  })

  it('shows this month and the stage streak from the shows logged', () => {
    const text = page()
    expect(text).toContain('November so far Shows 1 On stage 7 min')
    expect(text).toContain('November 2026')
  })

  it('opens the Timeline and Insights views from the address', () => {
    expect(page('/shows?view=timeline')).toContain('Mic diary')
    expect(page('/shows?view=timeline')).not.toContain('Every show')
    const insights = page('/shows?view=insights')
    expect(insights).toContain('Recent form Your last 2 shows')
    // Topics come in the order you first did them: Pets in October, then Airports.
    expect(insights).toContain('Fewer than 7 shows, so not shown yet: Pets (1), Airports (1).')
  })

  it('works the same on a phone', () => {
    expect(page('/shows', undefined, 390)).toContain('Every show 2 of 2')
  })

  it('invites the first log when there are no shows', () => {
    const text = page('/shows', [])
    expect(text).toContain('No shows yet After your next spot, log it here.')
    expect(text).not.toContain('Stage streak')
  })
})

describe('A show, opened', () => {
  const detail = (log: PerformanceLog) => textOf(renderAt(<ShowDetail log={log} topics="Airports" onClose={() => {}} onEdit={() => {}} />, { seed: demoSeed() }))

  it('shows how it went, each joke’s result and note, remarks and what was learned', () => {
    const text = detail(cellar)
    expect(text).toContain('Made-up Comedy Cellar 21 Nov 2026, 9:00 pm')
    expect(text).toContain('On stage 7m 00s In the room 40 people Topics Airports Laughs 2.3 LPM, rough')
    expect(text).toContain('Fake setup: the scanner asked for my shoes Killed Fake note: big laugh Fake setup: I took off my belt Bombed')
    expect(text).toContain('Remarks Fake remark: the front row was asleep What you learned Fake lesson: open with the belt')
  })

  it('leaves out jokes no longer in the library, and LPM when laughs weren’t counted', () => {
    const text = detail({ ...cellar, laughs: null, jokes: [{ joke_id: 'j-erased', result: 'ok' }, { joke_id: 'j-belt', result: null }] })
    expect(text).not.toContain('LPM')
    expect(text).toContain('Fake setup: I took off my belt')
    expect(text).not.toContain('j-erased')
  })
})

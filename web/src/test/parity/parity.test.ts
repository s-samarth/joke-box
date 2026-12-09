/**
 * The browser side of the parity cases (README.md here): rules worked out both in the browser and
 * on the server, checked against one list of cases that tests/test_parity_cases.py reads too.
 */
import { describe, expect, it } from 'vitest'
import type { Joke } from '../../api/types'
import type { Beat, SetField } from '../../api/setTypes'
import { beatTotal, changeAt, flatItems } from '../../features/sets/beats'
import { leadOf } from '../../features/jokes/cluster/lead'
import statusRaw from './status-changes.json?raw'
import orderRaw from './running-order.json?raw'
import leadsRaw from './cluster-leads.json?raw'

interface StatusCase { name: string; fields: string; labels: (string | null)[]; persona?: (string | null)[]; expect: (string | null)[] }
const status = JSON.parse(statusRaw) as { fields: Record<string, SetField[]>; cases: StatusCase[] }

interface OrderCase { name: string; beats: Partial<Beat>[]; items: { joke_id: string; optional: boolean }[]; seconds: number }
const order = JSON.parse(orderRaw) as { cases: OrderCase[] }

type Version = Pick<Joke, 'id' | 'strength' | 'status' | 'updated_at' | 'created_at'>
interface LeadCase { name: string; lead: string | null; versions: Version[]; expect: string }
const leads = JSON.parse(leadsRaw) as { cases: LeadCase[] }

/** A beat as the app holds one: the server's defaults filled in, pieces neither loose nor gated. */
function beat(b: Partial<Beat>, i: number): Beat {
  const entries = (b.entries ?? []).map((e) => ('pieces' in e ? { ...e, pieces: e.pieces.map((p) => ({ ...p, loose: p.loose ?? false, gate: p.gate ?? 0 })) } : e))
  return { id: `b${i}`, cue: '', description: '', seconds: 0, labels: {}, shift_reason: '', ...b, entries }
}

describe('turns and shifts', () => {
  it.each(status.cases)('$name', (c) => {
    const fields = status.fields[c.fields]
    const beats = c.labels.map((s, i) => {
      const labels: Record<string, string> = {}
      if (s) labels.status = s
      if (c.persona?.[i]) labels.persona = c.persona[i]
      return beat({ labels }, i)
    })
    expect(beats.map((_, i) => changeAt(beats, i, fields))).toEqual(c.expect)
  })
})

describe('the running order', () => {
  it.each(order.cases)('$name', (c) => {
    const beats = c.beats.map(beat)
    expect(flatItems(beats).map(({ joke_id, optional }) => ({ joke_id, optional }))).toEqual(c.items)
    expect(beatTotal(beats)).toBe(c.seconds)
  })
})

describe('the lead of a cluster', () => {
  it.each(leads.cases)('$name', (c) => {
    expect(leadOf({ lead_joke_id: c.lead }, c.versions as Joke[])?.id).toBe(c.expect)
  })
})

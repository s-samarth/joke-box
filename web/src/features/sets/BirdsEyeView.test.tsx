import { describe, expect, it } from 'vitest'
import { keys } from '../../api/queryClient'
import type { Setlist } from '../../api/types'
import { byId, demoSeed, emptySetlist, setlist } from '../../test/demo'
import { renderAt, textOf } from '../../test/render'
import { BirdsEyeView } from './BirdsEyeView'

const view = (id = 's-demo', sets: Setlist[] = [setlist, emptySetlist], width?: number) =>
  renderAt(<BirdsEyeView />, { route: '/sets/:setId/stage', at: `/sets/${id}/stage`, width, seed: demoSeed([[keys.setlists, sets]]) })
const [security, cat] = setlist.beats!
const board = (html: string) => { const text = textOf(html); return text.slice(text.indexOf('Beat 1')) }

describe("Bird's eye view", () => {
  it('heads the view with the set, its time against the slot and its beats', () => {
    const text = textOf(view())
    expect(text).toContain("Fake Friday ten Bird's eye view · 7:00 of 10:00 · 2 beats")
    expect(text).toContain('3:00 of the slot not planned yet')
  })

  it('runs the time strip across the whole slot, a tick a minute', () => {
    expect(textOf(view())).toContain('0:00 1:00 2:00 3:00 4:00 5:00 6:00 7:00 8:00 9:00 10:00')
  })

  it('gives each beat a column with its number, cue, time, start and labels', () => {
    const text = board(view())
    expect(text).toMatch(/^Beat 1 Security 4:00 · 0:00 → 4:00 Status I win Dominant persona side Riled up Tone Opinionated Voice fit Not sure Fake beat notes/)
    expect(text).toContain('Beat 2 Cat 3:00 · 4:00 → 7:00 Status We lose')
  })

  it('shows every block in order: premise, gated premise, Standalone, crowd work', () => {
    const text = board(view())
    const order = ['Premise Fake take: airports', 'Premise · only if the premise before landed Fake take: gate numbers', 'Standalone Fake quick hits', 'Crowd work Fake crowd bit']
    const at = order.map((s) => text.indexOf(s))
    expect(at.every((i) => i >= 0)).toBe(true)
    expect(at).toEqual([...at].sort((a, b) => a - b))
    expect(text).toContain('Fake question: who flew here? Have a reply if they say nobody → Fake line: brave of you to drive')
  })

  it('numbers jokes in running order across beats, with what a gate guards', () => {
    const text = board(view())
    const numbered = [...text.matchAll(/(\d) Fake setup: ([^:]+?) Fake punch/g)].map((m) => `${m[1]} ${m[2]}`)
    expect(numbered).toEqual(['1 the scanner asked for my shoes', '2 I took off my belt', '3 the gate changed twice', '4 my cat reads my emails', '5 a standalone bit about socks'])
    expect(text).toContain('Locked Fake bridge: anyway, my belt If 1 lands 2 Fake setup: I took off my belt')
    expect(text).toMatch(/the queue clapped .*Loose/)
  })

  it('puts each bridge right after the joke or block it carries out of', () => {
    const text = board(view())
    expect(text.indexOf('Fake bridge: anyway, my belt')).toBeGreaterThan(text.indexOf('it kept the left one'))
    expect(text.indexOf('Fake bridge: anyway, my belt')).toBeLessThan(text.indexOf('I took off my belt'))
    expect(text.indexOf('Fake bridge: so, anyone here own a cat?')).toBeGreaterThan(text.indexOf('they unionised'))
    expect(text.indexOf('Fake bridge: so, anyone here own a cat?')).toBeLessThan(text.indexOf('Crowd work Fake crowd bit'))
    // A blank bridge is never shown.
    const blank = { ...setlist, beats: [{ ...security, entries: security.entries.map((e) => ({ ...e, bridges: [{ id: 'blank', text: '  ' }] })) }] }
    expect(view('s-demo', [blank]).match(/aria-label="Bridge"/g)).toHaveLength(1)
  })

  it('marks a turn between beats: amber when it has no reason, its reason when it has one', () => {
    const open = view()
    expect(open).toMatch(/text-amber">Turn: why\?</)
    const planned = view('s-demo', [{ ...setlist, beats: [security, { ...cat, shift_reason: 'Top-up' }] }])
    expect(textOf(planned)).toContain('Turn · Top-up')
    expect(planned).not.toContain('Turn: why?')
    const same = view('s-demo', [{ ...setlist, beats: [security, { ...cat, labels: { status: 'i-win' } }] }])
    expect(textOf(same)).not.toMatch(/Turn|Shift/)
  })

  it('plays the version a set pins, and says so', () => {
    const pinned = { ...setlist, beats: [security, { ...cat, entries: cat.entries.map((e) => (e.kind === 'jokes' ? { ...e, pieces: [{ ...e.pieces[0], joke_id: 'j-cat-alt', pinned: true }] } : e)) }] }
    const text = board(view('s-demo', [pinned]))
    expect(text).toContain(byId('j-cat-alt').punchline)
    expect(text).toContain('pinned version')
    expect(text).not.toContain(byId('j-cat-lead').punchline)
  })

  it('keeps a premise’s jokes when the premise is gone', () => {
    const gone = { ...setlist, beats: [{ ...security, entries: [{ ...security.entries[0], premise_id: 'p-erased' }] }] }
    const text = board(view('s-demo', [gone]))
    expect(text).toContain('This premise was deleted. Its jokes stay.')
    expect(text).toContain('it kept the left one')
  })

  it('links back to the set and to the cue card', () => {
    const html = view()
    expect(html).toContain('href="/sets/s-demo"')
    expect(html).toContain('href="/sets/s-demo/print"')
  })

  it('works on a phone too', () => {
    expect(board(view('s-demo', undefined, 390))).toContain('Beat 2 Cat')
  })

  it('asks for beats in a set with none, and says when the set is gone', () => {
    expect(textOf(view('s-empty'))).toContain('This set has no beats yet. Add one in the builder.')
    expect(textOf(view('s-missing'))).toContain('Set not found. Back to sets')
  })
})

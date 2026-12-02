import { describe, expect, it } from 'vitest'
import { keys } from '../../api/queryClient'
import type { Setlist } from '../../api/types'
import { demoSeed, emptySetlist, jokes, setlist } from '../../test/demo'
import { renderAt, textOf } from '../../test/render'
import { PrintView } from './PrintView'

const card = (id = 's-demo', sets: Setlist[] = [setlist, emptySetlist]) =>
  renderAt(<PrintView />, { route: '/sets/:setId/print', at: `/sets/${id}/print`, seed: demoSeed([[keys.setlists, sets]]) })
const [security, cat] = setlist.beats!

describe('Cue card', () => {
  it('opens with the set, its time against the slot, and the point', () => {
    expect(textOf(card())).toContain('Fake Friday ten 7:00 of beats · 10:00 slot Fake point: travel makes us all suspects')
  })

  it('gives each beat its number, cue, time, start, Status and persona', () => {
    const text = textOf(card())
    expect(text).toContain('1 Security 4:00 from 0:00 I win Riled up')
    expect(text).toContain('2 Cat 3:00 from 4:00 We lose Not sure Turn: why?')
    // Only Status and persona: the other label fields stay off the card.
    expect(text).not.toContain('Opinionated')
  })

  it('writes each joke as its punchline, with gates, bridges and gated premises', () => {
    const text = textOf(card())
    expect(text).toContain('Fake take: airports treat everyone as a suspect + Fake punch: it kept the left one ↳ Fake bridge: anyway, my belt (if it lands: Fake punch: the queue clapped )')
    expect(text).toContain('If that landed: Fake take: gate numbers are a suggestion + Fake punch: so did my religion')
    expect(text).toContain('Fake quick hits + Fake punch: she replies all · Fake punch: they unionised ↳ Fake bridge: so, anyone here own a cat?')
    expect(text).toContain('Crowd work: Fake crowd bit ? Fake question: who flew here? reply ready')
  })

  it('shows a loose joke in teal', () => {
    expect(card()).toMatch(/<span class="text-teal[^"]*"><span[^>]*><\/span>Fake punch: the queue clapped/)
  })

  it('shortens long lines and folds a bridge’s paragraphs into one', () => {
    const long = 'Fake punch that keeps going well past what fits on one line of a card'
    const bridge = { id: 'long-br', text: 'Fake first paragraph\n\nFake second paragraph that runs on and on past the limit' }
    const [suspect] = security.entries
    if (suspect.kind !== 'premise') throw new Error('The demo opens on a premise')
    const set = { ...setlist, beats: [{ ...security, entries: [{ ...suspect, pieces: [{ ...suspect.pieces[0], gate: 0, bridges: [bridge] }] }] }] }
    const longer = jokes.map((j) => (j.id === 'j-shoes' ? { ...j, punchline: long } : j))
    const html = renderAt(<PrintView />, { route: '/sets/:setId/print', at: '/sets/s-demo/print', seed: demoSeed([[keys.setlists, [set]], [keys.jokes, longer]]) })
    const text = textOf(html)
    expect(text).toContain('Fake punch that keeps going well past w…')
    expect(text).toContain('↳ Fake first paragraph Fake second paragraph that runs on and…')
  })

  it('names a turn’s reason once it has one, and says nothing when the status stays', () => {
    expect(textOf(card('s-demo', [{ ...setlist, beats: [security, { ...cat, shift_reason: 'Clash' }] }]))).toContain('We lose Not sure Turn · Clash')
    expect(textOf(card('s-demo', [{ ...setlist, beats: [security, { ...cat, labels: { status: 'i-win' } }] }]))).not.toMatch(/Turn|Shift/)
  })

  it('says when a beat has no jokes yet, or the set has no beats', () => {
    const bare = { ...setlist, beats: [{ ...cat, entries: [{ kind: 'jokes' as const, id: 'e-empty', pieces: [] }] }] }
    expect(textOf(card('s-demo', [bare]))).toContain('+ no jokes yet')
    expect(textOf(card('s-empty'))).toContain('No beats yet.')
    expect(textOf(card('s-missing'))).toContain('Set not found.')
  })

  it('links back to the set', () => {
    expect(card()).toContain('href="/sets/s-demo"')
  })
})

import { describe, expect, it } from 'vitest'
import { DEFAULT_FIELDS } from '../../api/setFields'
import { keys } from '../../api/queryClient'
import type { Beat, Setlist } from '../../api/types'
import { byId, demoSeed, emptySetlist, jokes, premises, setlist } from '../../test/demo'
import { renderAt, textOf } from '../../test/render'
import { BeatEditor } from './BeatEditor'
import { BridgeEditor, BridgeNotes } from './BridgeBoxes'
import { SetBuilder } from './SetBuilder'

const builder = (id = 's-demo', width?: number, sets: Setlist[] = [setlist, emptySetlist]) =>
  renderAt(<SetBuilder />, { route: '/sets/:setId', at: `/sets/${id}`, width, seed: demoSeed([[keys.setlists, sets]]) })

const [security, cat] = setlist.beats!
const editor = (beat: Beat, previous: Beat | null, needsWhy = false) => {
  const noop = () => {}
  return renderAt(
    <BeatEditor beat={beat} previous={previous} needsWhy={needsWhy} fields={DEFAULT_FIELDS} onChange={noop} onDelete={noop}
      jokes={new Map(jokes.map((j) => [j.id, j]))} premises={new Map(premises.map((p) => [p.id, p]))} leadOf={() => 'j-cat-lead'} onOpen={noop}
      onAddJokes={noop} onAddPremise={noop} onGroup={noop} onMoveToPremise={noop} onEditFields={noop} />,
  )
}

describe('Set builder', () => {
  it('shows the point, the slot and how much of it the beats fill', () => {
    const html = builder()
    expect(html).toContain('Fake point: travel makes us all suspects')
    const text = textOf(html)
    expect(text).toContain('7:00 of 10:00')
    expect(text).toContain('3:00 left')
  })

  it('lists the spine in order with each beat’s labels and contents', () => {
    const text = textOf(builder())
    const spine = text.slice(text.indexOf('Spine · beats run in this order'))
    expect(spine).toMatch(/^Spine · beats run in this order Security 4:00 I win Riled up Opinionated Not sure 2 premises · 3 jokes Cat 3:00 We lose/)
    expect(spine).toContain('2 jokes · crowd work')
  })

  it('flags a turn in status with no reason, in the checks and on the spine', () => {
    const text = textOf(builder())
    expect(text).toContain('Turn with no reason: Cat')
    expect(text).toContain('Turn: why?')
    const reasoned = textOf(builder('s-demo', 1440, [{ ...setlist, beats: [security, { ...cat, shift_reason: 'Planned turn' }] }]))
    expect(reasoned).not.toContain('Turn with no reason')
    expect(reasoned).toContain('Turn · Planned')
    const filled = { ...setlist, beats: [security, cat].map((b) => ({ ...b, labels: { ...b.labels, status: 'i-win' } })) }
    expect(textOf(builder('s-demo', 1440, [filled]))).not.toContain('Turn with no reason')
  })

  it('opens the first beat: premises, their jokes, gates, loose jokes and bridges', () => {
    const html = builder()
    const text = textOf(html)
    expect(html).toContain('value="Security"')
    expect(text).toContain('1 Premise Fake take: airports treat everyone as a suspect')
    expect(text).toMatch(/Fake punch: it kept the left one Locked .*If it lands 2 Fake setup: I took off my belt Fake punch: the queue clapped Loose/)
    expect(text).toContain('Guards 1 joke.')
    expect(text).toContain('Gate: only if the premise before it landed')
    // The bridge is an editable box after the joke it carries out of.
    expect(html).toContain('aria-label="Bridge 1 after Fake setup: the scanner asked for my shoes"')
    expect(html).toContain('>Fake bridge: anyway, my belt</textarea>')
  })

  it('links to the Bird’s eye view and the cue card', () => {
    const html = builder()
    expect(html).toContain('href="/sets/s-demo/stage"')
    expect(html).toContain('href="/sets/s-demo/print"')
  })

  it('stacks the same builder on a phone', () => {
    const text = textOf(builder('s-demo', 390))
    expect(text).toContain('Spine · beats run in this order')
    expect(text).toContain('Fake take: airports treat everyone as a suspect')
  })

  it('asks for a first beat in a set with none, and leaves out the checks', () => {
    const text = textOf(builder('s-empty'))
    expect(text).toContain('No beats yet. Add the first one')
    expect(text).not.toContain('across the set, by beat time')
  })

  it('says when the set is gone', () => {
    expect(textOf(builder('s-missing'))).toContain('Set not found')
  })
})

describe('An open beat', () => {
  it('shows a Standalone title, crowd work with its replies and a block’s bridge', () => {
    const html = editor(cat, security, true)
    const text = textOf(html)
    expect(html).toContain('value="Fake quick hits"')
    expect(text).toContain('Fake punch: she replies all')
    expect(text).toContain('Follows the lead')
    expect(html).toContain('Fake question: who flew here?')
    expect(html).toContain('Fake line: brave of you to drive')
    expect(html).toContain('>Fake bridge: so, anyone here own a cat?</textarea>')
  })

  it('asks why the status turned, and marks the reason once picked', () => {
    const open = editor(cat, security, true)
    expect(textOf(open)).toContain("Security is I win, this beat is We lose. That's a turn: why?")
    expect(open).toMatch(/aria-pressed="true"[^>]*>Not sure/)
    const planned = editor({ ...cat, shift_reason: 'Planned turn' }, security, true)
    expect(planned).toMatch(/aria-pressed="true"[^>]*>Planned</)
    expect(textOf(editor(cat, security, false))).not.toContain("That's a turn")
  })

  it('marks a version the set pins', () => {
    const pinned = { ...cat, entries: cat.entries.map((e) => (e.kind === 'jokes' ? { ...e, pieces: [{ ...e.pieces[0], joke_id: 'j-cat-alt', pinned: true }] } : e)) }
    const text = textOf(editor(pinned, security))
    expect(text).toContain('Pinned version')
    expect(text).toContain(byId('j-cat-alt').punchline)
  })
})

describe('Bridges', () => {
  it('leave nothing behind when there are none', () => {
    expect(renderAt(<BridgeEditor bridges={[]} onWrite={() => {}} onDrop={() => {}} after="after x" />)).not.toContain('Bridge')
    expect(renderAt(<BridgeNotes bridges={[]} />)).not.toContain('Bridge')
  })

  it('number each one in a spot, with a way to take it out', () => {
    const bridges = [{ id: 'a', text: 'Fake one' }, { id: 'b', text: 'Fake two\nsecond paragraph' }]
    const html = renderAt(<BridgeEditor bridges={bridges} onWrite={() => {}} onDrop={() => {}} after="after Fake joke" />)
    expect(html).toContain('aria-label="Bridge 2 after Fake joke"')
    expect(html).toContain('aria-label="Remove bridge 2 after Fake joke"')
    const notes = renderAt(<BridgeNotes bridges={bridges} />)
    expect(notes.match(/aria-label="Bridge"/g)).toHaveLength(2)
    expect(notes).toContain('Fake two\nsecond paragraph')
  })
})

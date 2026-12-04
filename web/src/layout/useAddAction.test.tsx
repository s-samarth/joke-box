import { describe, expect, it } from 'vitest'
import { renderAt, textOf } from '../test/render'
import { MORE_GROUPS, NAV } from './nav'
import { useAddAction } from './useAddAction'

function Label() {
  return <span>{useAddAction().label}</span>
}
const labelAt = (at: string) => textOf(renderAt(<Label />, { at }))

describe('the + button', () => {
  it('starts a noticing by default, since that is what you usually have', () => {
    for (const at of ['/', '/search', '/activity', '/voice', '/craft', '/brainstorm/x']) expect(labelAt(at)).toBe('New noticing')
  })

  it('adds what the screen holds', () => {
    expect(labelAt('/jokes')).toBe('New joke')
    expect(labelAt('/jokes/j1')).toBe('New joke')
    expect(labelAt('/sets/s1')).toBe('New joke')
    expect(labelAt('/sets')).toBe('New set')
    expect(labelAt('/premises')).toBe('New premise')
    expect(labelAt('/observations')).toBe('New observation')
    expect(labelAt('/noticing')).toBe('New noticing')
    expect(labelAt('/shows')).toBe('Log a show')
  })
})

describe('the screen order', () => {
  it('lists the rail in the order an idea travels, then the rest', () => {
    expect(NAV.map((n) => n.label).slice(0, 11)).toEqual(['Home', 'Search', 'Noticing', 'Observations', 'Premises', 'Jokes', 'Sets', 'Shows', 'Activity', 'Craft', 'Voice notes'])
  })

  it('keeps the groups of the More sheet in the rail order', () => {
    const firsts = MORE_GROUPS.map((g) => NAV.indexOf(g.items[0]))
    expect(firsts).toEqual([...firsts].sort((a, b) => a - b))
  })
})

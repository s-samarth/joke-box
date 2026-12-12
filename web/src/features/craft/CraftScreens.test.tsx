import { describe, expect, it } from 'vitest'
import { keys } from '../../api/queryClient'
import type { CraftArea, CraftNote, NoteKind } from '../../api/types'
import { demoSeed } from '../../test/demo'
import { renderAt, textOf } from '../../test/render'
import { CraftNotePage } from './CraftNotePage'
import { CraftPage } from './CraftPage'

const at = '2026-11-20T10:00:00Z'
const areas: CraftArea[] = [{ id: 'a-gen', name: 'Fake generating', description: '', color: 'sky', screens: [], position: 0 }]
const kinds: NoteKind[] = [
  { id: 'k-ref', name: 'Reference', behaviour: 'reference', position: 0 },
  { id: 'k-tech', name: 'Technique', behaviour: 'technique', position: 1 },
]
const base = { area_id: 'a-gen', hashtags: [], source: '', url: '', position: 0, performance_log_id: null, analysis_id: null, version: 1, created_at: at, updated_at: at }
const notes: CraftNote[] = [
  { ...base, id: 'n-ref', title: 'Fake reading note', body: '# Fake heading\n\nFake paragraph to read.\n\n- [ ] Fake box', kind_id: 'k-ref', behaviour: 'reference' },
  { ...base, id: 'n-tech', title: 'Fake technique', body: 'Fake: how it works, with no prompts.', kind_id: 'k-tech', behaviour: 'technique', position: 1 },
]
const seed = demoSeed([[keys.craftNotes, notes], [keys.craftAreas, areas], [keys.craftKinds, kinds], [keys.analyses, []]])
const note = (id: string, width?: number) => renderAt(<CraftNotePage />, { route: '/craft/:noteId', at: `/craft/${id}`, seed, width })

describe('A craft note', () => {
  it.each([1440, 1024, 390])('opens locked for reading at %ipx, with Edit to unlock it', (width) => {
    const html = note('n-ref', width)
    expect(textOf(html)).toContain('Fake paragraph to read.')
    expect(html).toContain('>Edit<')
    expect(html).not.toContain('Edit this part')
    expect(html).not.toContain('cursor-text')
    expect(html).not.toContain('Add to the note')
    expect(html).not.toContain('Edit details')
  })

  it('keeps tick boxes working while locked', () => {
    expect(note('n-ref')).toContain('role="checkbox"')
  })

  it('starts a brainstorm from a technique only when asked', () => {
    const html = note('n-tech')
    expect(textOf(html)).toContain('Brainstorm with this')
    expect(note('n-ref')).not.toContain('Brainstorm with this')
  })
})

describe('Craft', () => {
  it('opens a technique as a note, never straight into a brainstorm', () => {
    const html = renderAt(<CraftPage />, { route: '/craft', at: '/craft', seed })
    expect(html).toContain('href="/craft/n-tech"')
    expect(html).not.toContain('/brainstorm/')
    expect(textOf(html)).not.toContain('Start')
  })
})

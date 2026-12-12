import { describe, expect, it } from 'vitest'
import { plainText } from './craftMeta'
import { inlineRuns } from './inline'

const shown = (text: string) => inlineRuns(text).map((r) => `${r.bold ? 'B' : ''}${r.italic ? 'I' : ''}${r.code ? 'C' : ''}[${r.text}]`).join('')

describe('inline marks', () => {
  it('reads italics with * and _', () => {
    expect(shown('wrote *Fake Book on Jokes*. He')).toBe('[wrote ]I[Fake Book on Jokes][. He]')
    expect(shown('a _fake_ word')).toBe('[a ]I[fake][ word]')
  })

  it('reads bold, bold italic, and marks inside each other', () => {
    expect(shown('**Fake:** go')).toBe('B[Fake:][ go]')
    expect(shown('***both***')).toBe('BI[both]')
    expect(shown('**bold with *fake* inside**')).toBe('B[bold with ]BI[fake]B[ inside]')
    expect(shown('| **Fake** | *Fake Show* (*Late Fake*) |')).toBe('[| ]B[Fake][ | ]I[Fake Show][ (]I[Late Fake][) |]')
  })

  it('reads code', () => {
    expect(shown('type `**not bold**` here')).toBe('[type ]C[**not bold**][ here]')
  })

  it('leaves what is not a mark as typed', () => {
    expect(shown('snake_case_name')).toBe('[snake_case_name]')
    expect(shown('2 * 3 * 4')).toBe('[2 * 3 * 4]')
    expect(shown('an *open star')).toBe('[an *open star]')
    expect(shown('**unclosed')).toBe('[**unclosed]')
  })

  it('keeps links whole and marked', () => {
    expect(inlineRuns('see [fake_page](https://example.com/a_b_c) and *it*').map((r) => [r.text, r.href, r.italic])).toEqual([
      ['see ', undefined, undefined], ['fake_page', 'https://example.com/a_b_c', undefined], [' and ', undefined, undefined], ['it', undefined, true],
    ])
    expect(inlineRuns('**https://example.com/x**')).toEqual([{ text: 'https://example.com/x', bold: true, href: 'https://example.com/x' }])
  })

  it('drops the marks from a card preview', () => {
    expect(plainText('He wrote *Fake Book*, a **fake** `x` and _this_.')).toBe('He wrote Fake Book, a fake x and this.')
  })
})

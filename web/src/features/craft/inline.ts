/**
 * The inline marks inside one line of a note: **bold**, *italic* or _italic_, ***both***,
 * `code`, web addresses and [named](https://…) links. Marks can sit inside each other
 * (**bold with *italic* inside**). A mark that isn't closed stays as typed.
 *
 * Italic with _ needs a non-word character on both sides, so snake_case_words stay as they are;
 * italic with * needs text hugging both stars, so "2 * 3 * 4" stays as typed.
 */

export interface Run {
  text: string
  bold: boolean
  italic?: boolean
  code?: boolean
  /** Set when the run is a web address, so it can be shown as a link. */
  href?: string
}

type Style = Pick<Run, 'bold' | 'italic'>

const URL = /(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)])/
/** A named link, [words](https://…). */
const NAMED = /(\[[^\]]+\]\(https?:\/\/[^\s)]+\))/

/** Each mark, tried in this order at the earliest place one opens. */
const MARKS: { re: RegExp; style: Partial<Run> }[] = [
  { re: /`([^`\n]+)`/, style: { code: true } },
  { re: /\*\*\*(?=\S)([\s\S]+?)(?<=\S)\*\*\*/, style: { bold: true, italic: true } },
  { re: /\*\*(?=\S)([\s\S]+?)(?<=\S)\*\*(?!\*)/, style: { bold: true } },
  { re: /(?<![\w*])\*(?=[^\s*])([\s\S]*?[^\s*])\*(?![\w*])/, style: { italic: true } },
  { re: /(?<![\w_])_(?=[^\s_])([\s\S]*?[^\s_])_(?![\w_])/, style: { italic: true } },
]

/** Plain text, cut into web addresses and named links. */
function links(text: string, style: Style, runs: Run[]) {
  for (const chunk of text.split(NAMED).filter(Boolean)) {
    const named = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(chunk)
    if (named) {
      runs.push({ text: named[1], ...style, href: named[2] })
      continue
    }
    for (const piece of chunk.split(URL).filter(Boolean)) {
      runs.push(URL.test(piece) && /^https?:\/\//.test(piece) ? { text: piece, ...style, href: piece } : { text: piece, ...style })
    }
  }
}

function walk(text: string, style: Style, runs: Run[]) {
  let rest = text
  while (rest) {
    let best: { at: number; match: RegExpExecArray; mark: (typeof MARKS)[number] } | null = null
    for (const mark of MARKS) {
      const match = mark.re.exec(rest)
      if (match && (!best || match.index < best.at)) best = { at: match.index, match, mark }
    }
    // A named link opening first is kept whole, so a * or _ inside its address isn't read as a mark.
    const link = NAMED.exec(rest)
    if (!best || (link && link.index <= best.at)) {
      const end = link && (!best || link.index <= best.at) ? link.index + link[0].length : rest.length
      links(rest.slice(0, end), style, runs)
      rest = rest.slice(end)
      continue
    }
    if (best.at > 0) links(rest.slice(0, best.at), style, runs)
    const inner = best.match[1]
    if (best.mark.style.code) runs.push({ text: inner, ...style, code: true })
    else walk(inner, { bold: style.bold || !!best.mark.style.bold, ...(style.italic || best.mark.style.italic ? { italic: true } : {}) }, runs)
    rest = rest.slice(best.at + best.match[0].length)
  }
}

/** Text split into runs, each with its marks. */
export function inlineRuns(text: string): Run[] {
  const runs: Run[] = []
  walk(text, { bold: false }, runs)
  return runs
}

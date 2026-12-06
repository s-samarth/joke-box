/**
 * The headline at the top of a story: the news in one line, edited in place, with where it came
 * from, how old it is (topical is same day or never) and the keep rate so far.
 */
import { ExternalLink } from 'lucide-react'
import { GrowingText } from '../../components/ui/Field'
import { FRESH_TONES, freshness, type tally } from './arenaMeta'
import type { ArenaDraft } from './useArenaDraft'

interface Props {
  draft: ArenaDraft
  createdAt: string
  counts: ReturnType<typeof tally>
  onChange: (patch: Partial<ArenaDraft>) => void
}

export function HeadlineCard({ draft, createdAt, counts, onChange }: Props) {
  const age = freshness(createdAt)
  const link = draft.link.trim()
  return (
    <header className="rounded-xl border-l-4 border-flare bg-ink-2 px-4 py-3 ring-1 ring-rule-strong">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
        <span className="font-bold text-flare">Headline · <span className={FRESH_TONES[age.tone]}>{age.label}</span></span>
        <span className="text-faint">{counts.written} joke{counts.written === 1 ? '' : 's'} · {counts.kept} starred</span>
      </div>
      <GrowingText aria-label="Headline" name="search-arena-news" autoComplete="off" autoCapitalize="sentences" placeholder="The news, in one plain sentence" maxLength={300} value={draft.headline}
        onChange={(e) => onChange({ headline: e.target.value.replace(/\n/g, ' ') })}
        className="headline mt-1 w-full resize-none bg-transparent text-[26px] leading-[1.1] outline-none placeholder:text-faint/60 sm:text-[32px]" />
      {!draft.headline.trim() && <p className="text-sm text-light">A headline is needed to save.</p>}
      <div className="mt-1 flex items-center gap-2">
        <input aria-label="Link to the story" type="url" inputMode="url" name="arena-link" autoComplete="off" placeholder="Link to the story (optional)" maxLength={1000} value={draft.link} onChange={(e) => onChange({ link: e.target.value })}
          className="h-9 min-w-0 flex-1 bg-transparent text-sm text-dim outline-none placeholder:text-faint/70" />
        {/^https?:\/\//.test(link) && <a href={link} target="_blank" rel="noreferrer" aria-label="Open the story" className="inline-flex size-9 items-center justify-center rounded-md text-faint hover:bg-ink-3 hover:text-paper"><ExternalLink size={15} /></a>}
      </div>
    </header>
  )
}

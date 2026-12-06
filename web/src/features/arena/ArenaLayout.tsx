/**
 * The Arena: every headline you've written topical attempts on, newest first, with how old it
 * is and how many attempts you kept. Search and a filter live in the URL (?q=, ?show=), like the
 * other lists. New opens a sheet (?new=1, so the + button can open it too).
 */
import { CircleHelp, Plus, Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { useArena } from '../../api/arena'
import { Button } from '../../components/ui/Button'
import { ChipRow } from '../../components/ui/ChipRow'
import { Input } from '../../components/ui/Field'
import { EmptyState, PageHead, Spinner } from '../../components/ui/pieces'
import { useRememberedParams } from '../../lib/useRememberedParams'
import { NewHeadlineDialog } from './NewHeadlineDialog'
import { ARENA_FILTERS, arenaFilter, FRESH_TONES, freshness, matchesStory, openChecks, tally, type ArenaFilter } from './arenaMeta'

export function ArenaLayout() {
  const { data: stories, isPending } = useArena()
  const { params, update } = useRememberedParams('arena-filters', ['new'])
  const navigate = useNavigate()
  const setParam = (name: string, value: string | null) => update((p) => { if (value) p.set(name, value); else p.delete(name) })
  const query = params.get('q') ?? ''
  const filter = arenaFilter(params.get('show'))
  const all = stories ?? []
  const shown = all.filter((s) => matchesStory(s, filter, query))
  const active = Boolean(query.trim()) || filter !== 'all'

  return (
    <div className="mx-auto max-w-3xl pb-12">
      <PageHead title="Arena">
        <Button variant="tape" small icon={<Plus size={15} />} onClick={() => setParam('new', '1')}>Headline</Button>
      </PageHead>
      <p className="-mt-3 mb-4 text-[15px] text-dim">Topical jokes: a headline, then as many attempts as it takes. Attempts aren't jokes until you promote one.</p>
      <div className="relative">
        <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint" />
        <Input type="search" aria-label="Search headlines" placeholder="Search headlines, attempts and notes" className="pl-10" value={query} onChange={(e) => setParam('q', e.target.value)} />
      </div>
      <ChipRow className="mt-3 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
        {(Object.keys(ARENA_FILTERS) as ArenaFilter[]).map((k) => (
          <button key={k} type="button" aria-pressed={filter === k} onClick={() => setParam('show', k === 'all' ? null : k)}
            className={`my-px h-9 shrink-0 rounded-full px-3.5 text-sm ring-1 ${filter === k ? 'bg-ink-3 text-paper ring-flare' : 'text-dim ring-rule-strong hover:text-paper'}`}>{ARENA_FILTERS[k]}</button>
        ))}
      </ChipRow>
      <p className="mt-3 mb-1 text-sm text-faint">{active ? `${shown.length} of ${all.length}` : all.length} headline{all.length === 1 ? '' : 's'}</p>
      {isPending && !stories ? (
        <div className="py-10"><Spinner /></div>
      ) : shown.length === 0 ? (
        <EmptyState title={active ? 'Nothing matches' : 'No headlines yet'}
          action={!active && <button type="button" onClick={() => setParam('new', '1')} className="text-tape hover:underline">Add today's headline</button>}>
          {active ? 'Try another word or filter.' : 'Pick a story with a gut reaction in it, write it in one plain sentence, then write ten bad attempts.'}
        </EmptyState>
      ) : (
        <ul className="space-y-2">
          {shown.map((s) => {
            const age = freshness(s.created_at)
            const t = tally(s.items)
            const checks = openChecks(s.items)
            return (
              <li key={s.id}>
                <Link to={`/arena/${s.id}`} className="flex items-start justify-between gap-3 rounded-xl bg-ink-2 px-4 py-3 ring-1 ring-rule hover:ring-flare/60">
                  <span className="min-w-0">
                    <span className="block font-semibold leading-snug">{s.headline}</span>
                    <span className="mt-1 block text-xs text-faint">
                      {[`${t.written} attempt${t.written === 1 ? '' : 's'}`, `${t.kept} kept`, t.promoted ? `${t.promoted} in Jokes` : '', t.notes ? `${t.notes} note${t.notes === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ')}
                      {checks > 0 && <span className="ml-2 inline-flex items-center gap-1 text-amber"><CircleHelp size={12} /> {checks} to check</span>}
                    </span>
                  </span>
                  <span className={`shrink-0 text-xs font-semibold ${FRESH_TONES[age.tone]}`}>{age.label}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      {params.has('new') && <NewHeadlineDialog onClose={() => setParam('new', null)} onSaved={(id) => navigate(`/arena/${id}`)} />}
    </div>
  )
}

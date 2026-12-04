/**
 * Noticing, like Observations: a searchable list with the open noticing beside it (SplitView); on
 * a phone the list gives way to the one you open. Filter by topics (tick any number) and the
 * star, and sort by when each was noticed or last changed. All of it lives in the URL (?q=,
 * ?topics=a,b, ?star=, ?sort=) and is remembered for a while, like the other lists'. New opens a
 * sheet (?new=1, so the + button can open it too).
 */
import { Plus, Search, Star, X } from 'lucide-react'
import { Link, Outlet, useLocation, useNavigate, useParams } from 'react-router'
import { useTopics } from '../../api/library'
import { useNoticings } from '../../api/noticings'
import { Button } from '../../components/ui/Button'
import { ChipRow } from '../../components/ui/ChipRow'
import { Input } from '../../components/ui/Field'
import { Dropdown, type MenuItem } from '../../components/ui/Menu'
import { EmptyState, PageHead, Spinner } from '../../components/ui/pieces'
import { SplitView, WIDE_LIST } from '../../components/ui/SplitView'
import { IdeasSwitch } from '../../layout/IdeasSwitch'
import { formatDate } from '../../lib/time'
import { useRememberedParams } from '../../lib/useRememberedParams'
import { MenuButton } from '../jokes/JokeFilters'
import { NoticingDialog } from './NoticingDialog'
import { TopicsFilter } from './TopicPicker'
import { becameLabel, matchesNoticing, NOTICING_SORTS, noticingSort, previewOf, sortNoticings, STAR_FILTERS, starFilter, titleOf, topicNames, type NoticingSort, type StarFilter } from './noticingMeta'

export function NoticingLayout() {
  const { noticingId } = useParams()
  const { data: noticings, isPending } = useNoticings()
  const { data: topics = [] } = useTopics()
  const { params, update } = useRememberedParams('noticing-filters', ['new'])
  const navigate = useNavigate()
  const setParam = (name: string, value: string | null) => update((p) => { if (value) p.set(name, value); else p.delete(name) })
  const query = params.get('q') ?? ''
  const topicIds = (params.get('topics') ?? '').split(',').filter((id) => topics.some((t) => t.id === id))
  const star = starFilter(params.get('star'))
  const sort = noticingSort(params.get('sort'))
  const kept = new URLSearchParams(useLocation().search)
  kept.delete('new')
  const search = kept.size ? `?${kept}` : ''
  const all = sortNoticings(noticings ?? [], sort)
  const filters = { query, topicIds, star }
  const shown = all.filter((n) => matchesNoticing(n, filters))
  const active = Boolean(query.trim() || topicIds.length || star !== 'all')
  const clear = () => update((p) => { for (const name of ['q', 'topics', 'star']) p.delete(name) })
  const topicCount = (id: string) => all.filter((n) => matchesNoticing(n, { query, star, topicIds: [id] })).length
  const starItems: MenuItem[] = (Object.keys(STAR_FILTERS) as StarFilter[]).map((k) => ({ label: STAR_FILTERS[k], checked: star === k, onSelect: () => setParam('star', k === 'all' ? null : k) }))
  const sortItems: MenuItem[] = (Object.keys(NOTICING_SORTS) as NoticingSort[]).map((k) => ({ label: NOTICING_SORTS[k], checked: sort === k, onSelect: () => setParam('sort', k === 'new' ? null : k) }))
  const meta = (n: (typeof all)[number]) => [topicNames(topics, n.topic_ids).join(', '), becameLabel(n), formatDate(sort === 'changed' || sort === 'unchanged' ? n.updated_at : n.created_at)].filter(Boolean).join(' · ')

  const list = (
    <>
      <IdeasSwitch />
      <PageHead title="Noticing">
        <Button variant="tape" small icon={<Plus size={15} />} onClick={() => setParam('new', '1')}>New</Button>
      </PageHead>
      <div className="relative">
        <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint" />
        <Input type="search" aria-label="Search noticings" placeholder="Search noticings" className="pl-10" value={query} onChange={(e) => setParam('q', e.target.value)} />
      </div>
      <ChipRow className="mt-3 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
        <TopicsFilter value={topicIds} counts={topicCount} onChange={(ids) => setParam('topics', ids.join(',') || null)} />
        <Dropdown align="start" items={starItems} trigger={<span><MenuButton label={star === 'all' ? 'Star' : STAR_FILTERS[star]} on={star !== 'all'} /></span>} />
        <Dropdown align="start" items={sortItems} trigger={<span><MenuButton label={NOTICING_SORTS[sort]} on={false} /></span>} />
        {active && <button type="button" onClick={clear} className="inline-flex h-9 shrink-0 items-center gap-1 px-2 text-sm text-dim hover:text-paper"><X size={14} /> Clear</button>}
      </ChipRow>
      <p className="mt-3 mb-1 text-sm text-faint">{active ? `${shown.length} of ${all.length}` : all.length} noticing{all.length === 1 ? '' : 's'}</p>
      <div className="lg:-mx-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-3">
        {isPending && !noticings ? (
          <div className="py-10"><Spinner /></div>
        ) : shown.length === 0 ? (
          <EmptyState title={active ? 'Nothing matches' : 'Nothing noticed yet'}
            action={!active && <button type="button" onClick={() => setParam('new', '1')} className="text-tape hover:underline">Write the first one</button>}>
            {active ? 'Try another word or change the filters.' : 'Half a thought is fine. Write it down before it fades, and add to it later.'}
          </EmptyState>
        ) : (
          <ul className={`pb-10 ${noticingId ? '' : WIDE_LIST}`}>
            {shown.map((n) => (
              <li key={n.id}>
                <Link to={`/noticing/${n.id}${search}`} viewTransition={!noticingId} aria-current={n.id === noticingId ? 'page' : undefined}
                  className={`flex items-start gap-3 rounded-lg px-3 py-3 ${n.id === noticingId ? 'bg-ink-3' : 'hover:bg-ink-2'}`}>
                  <Star size={16} aria-label={n.starred ? 'Starred' : undefined} className={`mt-1 shrink-0 ${n.starred ? 'fill-tape text-tape' : 'text-faint'}`} />
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="block truncate font-semibold">{titleOf(n)}</span>
                    {previewOf(n) && <span className="mt-0.5 line-clamp-2 text-dim">{previewOf(n)}</span>}
                    <span className="mt-1 block text-xs text-faint">{meta(n)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )

  return (
    <>
      <SplitView list={list} openId={noticingId} closeTo={`/noticing${search}`} noun="noticing"><Outlet /></SplitView>
      {params.has('new') && (
        <NoticingDialog title="New noticing" initial={{ body: '', topic_ids: topicIds }} confirmLabel="Save"
          onClose={() => setParam('new', null)} onSaved={(id) => navigate(`/noticing/${id}${search}`)} />
      )}
    </>
  )
}

/** With none open, a wide screen says what a noticing is for. */
export function NoNoticingSelected() {
  return (
    <div className="mx-auto max-w-2xl pt-10 pb-16">
      <h2 className="headline text-4xl">Noticing</h2>
      <p className="mt-4 text-[15px] leading-relaxed text-dim">
        The raw thing you caught, before it's an observation. Don't judge it yet: write it down, keep adding to the same page, star the ones with energy, and when a line is sharp, make an observation, a premise or a joke from it.
      </p>
    </div>
  )
}

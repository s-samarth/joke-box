/** What came from a noticing: the observations, premises and jokes made from it, each a tap away. */
import { Link } from 'react-router'
import { useJokes } from '../../api/library'
import { useObservations } from '../../api/notebook'
import type { Noticing } from '../../api/noticingTypes'
import { usePremises } from '../../api/premises'
import { firstLine } from './noticingMeta'

export function Became({ noticing }: { noticing: Noticing }) {
  const { data: observations = [] } = useObservations()
  const { data: premises = [] } = usePremises()
  const { data: jokes = [] } = useJokes()
  const rows = [
    ...observations.filter((o) => noticing.observation_ids.includes(o.id)).map((o) => ({ id: o.id, to: `/observations/${o.id}`, kind: 'Observation', dot: 'bg-orchid', text: o.text })),
    ...premises.filter((p) => noticing.premise_ids.includes(p.id)).map((p) => ({ id: p.id, to: `/premises/${p.id}`, kind: 'Premise', dot: 'bg-sky', text: p.take })),
    ...jokes.filter((j) => noticing.joke_ids.includes(j.id)).map((j) => ({ id: j.id, to: `/jokes/${j.id}`, kind: 'Joke', dot: 'bg-ok', text: j.setup })),
  ]
  if (!rows.length) return null
  return (
    <section className="mt-8">
      <h2 className="text-sm text-dim">Became</h2>
      <ul className="mt-2 space-y-1">
        {rows.map((r) => (
          <li key={r.id}>
            <Link to={r.to} className="flex items-start gap-2.5 rounded-lg px-3 py-2 hover:bg-ink-2">
              <span className={`mt-2 size-2 shrink-0 rounded-full ${r.dot}`} aria-hidden />
              <span className="min-w-0"><span className="text-xs text-faint">{r.kind}</span><span className="block truncate">{firstLine(r.text)}</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

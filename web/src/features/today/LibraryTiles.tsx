/**
 * Four shortcuts under the writing box on Home: Noticing, Observations, Premises and Jokes (the
 * order an idea moves in, raw material first), each with how many you have, in the colours they
 * wear on Activity (Noticing's apricot is its own). One tap into any of them, on any screen size.
 */
import { Link } from 'react-router'
import { useJokes } from '../../api/library'
import { useObservations } from '../../api/notebook'
import { useNoticings } from '../../api/noticings'
import { usePremises } from '../../api/premises'
import { KIND_META, KINDS, type Kind } from '../daily/activity'

const TO: Record<Kind, string> = { jokes: '/jokes', premises: '/premises', observations: '/observations' }
const label = (k: Kind) => KIND_META[k].many[0].toUpperCase() + KIND_META[k].many.slice(1)

function Tile({ to, name, dot, count }: { to: string; name: string; dot: string; count: number | undefined }) {
  return (
    <Link to={to} className="min-w-0 rounded-xl bg-ink-2 px-2 py-2.5 min-[400px]:px-3 ring-1 ring-rule transition hover:bg-ink-3 active:bg-ink-3">
      <span className="block truncate text-xs text-dim min-[400px]:text-[13px]">{name}</span>
      <span className="mt-1 flex items-center gap-2">
        <span className={`size-2 shrink-0 rounded-full ${dot}`} />
        <span className="headline text-[24px] tabular min-[400px]:text-[26px]">{count ?? '·'}</span>
      </span>
    </Link>
  )
}

export function LibraryTiles() {
  const counts: Record<Kind, number | undefined> = {
    jokes: useJokes().data?.length,
    premises: usePremises().data?.length,
    observations: useObservations().data?.length,
  }
  const noticings = useNoticings().data?.length
  return (
    <nav aria-label="Your material" className="mt-6 grid grid-cols-4 gap-1.5 min-[400px]:gap-2">
      <Tile to="/noticing" name="Noticing" dot="bg-apricot" count={noticings} />
      {KINDS.map((k) => <Tile key={k} to={TO[k]} name={label(k)} dot={KIND_META[k].dot} count={counts[k]} />)}
    </nav>
  )
}

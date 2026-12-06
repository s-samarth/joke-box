/**
 * What the + button does depends on where you are: on Premises it writes a premise, on Shows it
 * logs a show, on the list of sets it starts a set, on Observations it logs one, on Jokes and
 * inside a set you're building it writes a joke. Anywhere else (or if unsure) it's a new noticing,
 * since that's what you usually have: something noticed, not a joke yet.
 * Pattern: a page opens its sheet from a URL flag (?new=1, ?log=1), so the button needs no
 * knowledge of the page's state, and a link can open the same sheet.
 */
import { useLocation, useNavigate } from 'react-router'
import { useCapture } from '../features/capture/captureContext'

export function useAddAction(): { label: string; run: () => void } {
  const { openCapture, openNoticing } = useCapture()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const on = (section: string) => pathname === section || pathname.startsWith(`${section}/`)
  const withFlag = (path: string, flag: string) => {
    const params = new URLSearchParams(search)
    params.set(flag, '1')
    navigate(`${path}?${params}`, { replace: true })
  }

  if (on('/premises')) return { label: 'New premise', run: () => withFlag(pathname, 'new') }
  if (on('/shows')) return { label: 'Log a show', run: () => withFlag('/shows', 'log') }
  if (pathname === '/sets') return { label: 'New set', run: () => withFlag('/sets', 'new') }
  if (on('/noticing')) return { label: 'New noticing', run: () => withFlag(pathname, 'new') }
  if (on('/arena')) return { label: 'New headline', run: () => withFlag('/arena', 'new') }
  if (on('/observations')) return { label: 'New observation', run: () => withFlag(pathname, 'new') }
  if (on('/jokes') || on('/sets')) return { label: 'New joke', run: () => openCapture() }
  return { label: 'New noticing', run: openNoticing }
}

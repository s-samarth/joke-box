/**
 * The "New joke" sheet, reachable from the + button on Jokes and in a set (and from an observation,
 * to turn it into a joke), and the "New noticing" sheet, the + button's default everywhere else:
 * it opens over the screen you're on and leaves you there, with Open on the toast. The sheets
 * themselves live in NewJokeForm and NoticingDialog; this only opens and closes them.
 * Opened plainly while the Jokes list is filtered to a topic (and subtopic), the joke starts there;
 * filtered to a premise, it rests on that premise. Opened plainly with an unsaved joke waiting
 * (see keptDraft), it picks that up instead.
 */
import { useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { useFeedback } from '../../components/ui/feedbackContext'
import { NO_PREMISE, ON_A_PREMISE } from '../../lib/premises'
import { CaptureContext } from './captureContext'
import { NoticingDialog } from '../noticing/NoticingDialog'
import { NewJokeForm, type Prefill } from './NewJokeForm'

export function CaptureProvider({ children }: { children: ReactNode }) {
  // null = closed. Each open mounts a fresh form; only a kept draft carries text from before.
  const [opening, setOpening] = useState<{ prefill: Prefill; plain: boolean } | null>(null)
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const [noticing, setNoticing] = useState(false)
  const { toast } = useFeedback()
  const navigate = useNavigate()
  const here = (): Prefill => {
    if (!pathname.startsWith('/jokes')) return {}
    const filtered = params.get('premise')
    const premiseId = filtered && filtered !== NO_PREMISE && filtered !== ON_A_PREMISE ? filtered : null
    return { topicId: params.get('topic') ?? undefined, subtopicId: params.get('sub'), premiseId }
  }

  return (
    <CaptureContext.Provider value={{ openCapture: (p) => setOpening({ prefill: p ?? here(), plain: !p }), openNoticing: () => setNoticing(true) }}>
      {children}
      {opening && <NewJokeForm prefill={opening.prefill} plain={opening.plain} onClose={() => setOpening(null)} />}
      {noticing && (
        <NoticingDialog title="New noticing" initial={{ body: '' }} confirmLabel="Save" onClose={() => setNoticing(false)}
          onSaved={(id) => toast('Noticed', { label: 'Open', onClick: () => navigate(`/noticing/${id}`) })} />
      )}
    </CaptureContext.Provider>
  )
}

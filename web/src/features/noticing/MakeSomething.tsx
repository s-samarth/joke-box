/**
 * Make something from a noticing: an observation, a premise, or a joke (self-contained or
 * topical). It starts from the words you selected on the page, else the title or first line, and
 * opens the screen you already know, filed under the noticing's first topic. Whatever you save is
 * linked back, so the noticing shows what it became. The noticing itself stays as it is.
 */
import { ChevronDown, Wand2 } from 'lucide-react'
import { useState } from 'react'
import type { NoticingLinkKind } from '../../api/noticingTypes'
import { useLinkNoticing } from '../../api/noticings'
import { Dropdown, type MenuItem } from '../../components/ui/Menu'
import { useFeedback } from '../../components/ui/feedbackContext'
import { useCapture } from '../capture/captureContext'
import { NewObservationDialog } from '../observations/NewObservationDialog'
import { NewPremiseDialog } from '../premises/NewPremiseDialog'

interface Props {
  noticingId: string
  topicId?: string
  /** The words to start from, read when an item is picked. */
  startWords: () => string
}

export function MakeSomething({ noticingId, topicId, startWords }: Props) {
  const [making, setMaking] = useState<{ kind: 'observation' | 'premise'; words: string } | null>(null)
  const { openCapture } = useCapture()
  const link = useLinkNoticing()
  const { toast } = useFeedback()
  const linked = (kind: NoticingLinkKind) => (targetId: string) => link.mutate({ id: noticingId, kind, targetId, on: true })
  const joke = (types: string[]) => openCapture({ topicId, setup: startWords(), types, onCreated: linked('jokes') })
  const items: MenuItem[] = [
    { label: 'Observation: the exact detail', onSelect: () => setMaking({ kind: 'observation', words: startWords() }) },
    { label: 'Premise: X is Y, because Z', onSelect: () => setMaking({ kind: 'premise', words: startWords() }) },
    { label: 'Self-contained joke', onSelect: () => joke(['One-Liner']) },
    { label: 'Topical joke', onSelect: () => joke(['Topical']) },
  ]
  const done = (what: string) => { setMaking(null); toast(`${what} saved. It's under Became.`) }

  return (
    <>
      <Dropdown align="start" items={items} trigger={
        <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-apricot/15 px-3 text-sm font-semibold text-apricot hover:bg-apricot/25">
          <Wand2 size={15} /> Make something <ChevronDown size={14} />
        </button>
      } />
      {making?.kind === 'observation' && (
        <NewObservationDialog text={making.words} topicId={topicId ?? null} onClose={() => setMaking(null)}
          onCreated={(id) => { linked('observations')(id); done('Observation') }} />
      )}
      {making?.kind === 'premise' && (
        <NewPremiseDialog open startTake={making.words} topicId={topicId ?? null} onOpenChange={(o) => !o && setMaking(null)}
          onCreated={(id) => { linked('premises')(id); done('Premise') }} />
      )}
    </>
  )
}

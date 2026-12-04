/**
 * Move to Noticing: for an observation that's really a raw noticing, not the one sharp line. It
 * opens a noticing filled in from the observation (its words and Notes, its topic unless that's
 * Random) for you to edit first. Saving makes the noticing, hands it what came from the
 * observation, and sends the observation to the Trash, where it waits 30 days.
 */
import { Antenna } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useTopics } from '../../api/library'
import { useDeleteObservation } from '../../api/notebook'
import { useLinkNoticing } from '../../api/noticings'
import type { Observation } from '../../api/types'
import { Button } from '../../components/ui/Button'
import { NoticingDialog } from '../noticing/NoticingDialog'

export function MoveToNoticing({ observation }: { observation: Observation }) {
  const [open, setOpen] = useState(false)
  const { data: topics = [] } = useTopics()
  const link = useLinkNoticing()
  const remove = useDeleteObservation()
  const navigate = useNavigate()
  const random = topics.find((t) => t.is_system)?.id
  const topic = observation.topic_id && observation.topic_id !== random ? [observation.topic_id] : []
  const notes = (observation.extra_notes ?? '').trim()
  const body = notes ? `${observation.text}\n\n${notes}` : observation.text

  const moved = (id: string) => {
    // Queued after the noticing's save, so they reach the server in order (offline too).
    for (const targetId of observation.premise_ids ?? []) link.mutate({ id, kind: 'premises', targetId, on: true })
    for (const targetId of observation.joke_ids ?? []) link.mutate({ id, kind: 'jokes', targetId, on: true })
    remove.mutate(observation.id)
    navigate(`/noticing/${id}`)
  }

  return (
    <>
      <Button variant="quiet" small icon={<Antenna size={15} />} onClick={() => setOpen(true)}>Move to Noticing</Button>
      {open && (
        <NoticingDialog title="Move to Noticing" confirmLabel="Move it" initial={{ body, topic_ids: topic }}
          note="Edit it first if you like. The observation goes to the Trash for 30 days, and what came from it moves to the noticing."
          onClose={() => setOpen(false)} onSaved={moved} />
      )}
    </>
  )
}

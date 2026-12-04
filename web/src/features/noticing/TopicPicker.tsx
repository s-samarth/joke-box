/**
 * Topics for a noticing, from the same list jokes, premises and observations use: none (the
 * default) or as many as fit. Picked ones show as chips with an ×; "+ Topic" ticks more, the menu
 * staying open, and ends in New topic. TopicsFilter is the list's version: tick the topics to see.
 */
import { ChevronDown, Plus, X } from 'lucide-react'
import { useTopics } from '../../api/library'
import { Dropdown, type MenuRow } from '../../components/ui/Menu'
import { topicName } from '../../lib/jokeMeta'
import { useNewTopic } from '../jokes/useNewTopic'

interface Props {
  value: string[]
  onChange: (ids: string[]) => void
}

const toggle = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id])

export function TopicPicker({ value, onChange }: Props) {
  const { data: topics = [] } = useTopics()
  const newTopic = useNewTopic()
  const picked = topics.filter((t) => value.includes(t.id))
  const items: MenuRow[] = [
    ...topics.map((t) => ({ label: topicName(t), checked: value.includes(t.id), keepOpen: true, onSelect: () => onChange(toggle(value, t.id)) })),
    'divider',
    { label: 'New topic…', icon: <Plus size={16} />, onSelect: () => void newTopic().then((t) => t && onChange([...value, t.id])) },
  ]
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {picked.map((t) => (
        <span key={t.id} className="inline-flex h-8 items-center gap-1 rounded-lg bg-ink-3 pr-1 pl-2.5 text-sm">
          {topicName(t)}
          <button type="button" aria-label={`Remove ${topicName(t)}`} onClick={() => onChange(value.filter((i) => i !== t.id))}
            className="inline-flex size-6 items-center justify-center rounded text-faint hover:text-paper"><X size={14} /></button>
        </span>
      ))}
      <Dropdown align="start" items={items} trigger={
        <button type="button" className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-sm text-dim ring-1 ring-rule-strong hover:text-paper">
          <Plus size={14} /> {picked.length ? 'Topic' : 'Add a topic (optional)'}
        </button>
      } />
    </div>
  )
}

/** The list's Topic filter: tick any number; none ticked shows every noticing. */
export function TopicsFilter({ value, onChange, counts }: Props & { counts: (id: string) => number }) {
  const { data: topics = [] } = useTopics()
  const live = value.filter((id) => topics.some((t) => t.id === id))
  const label = live.length === 1 ? topicName(topics.find((t) => t.id === live[0])) : live.length ? `${live.length} topics` : 'Topic'
  const items: MenuRow[] = [
    { label: 'Any topic', checked: !live.length, onSelect: () => onChange([]) },
    'divider',
    ...topics.map((t) => ({ label: topicName(t), checked: live.includes(t.id), count: counts(t.id), keepOpen: true, onSelect: () => onChange(toggle(live, t.id)) })),
  ]
  return (
    <Dropdown align="start" items={items} trigger={
      <button type="button" aria-label={`Topic: ${live.length ? label : 'any'}`} className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm transition ${live.length ? 'bg-paper font-medium text-ink' : 'bg-ink-3 text-dim hover:text-paper'}`}>
        {label} <ChevronDown size={14} />
      </button>
    } />
  )
}

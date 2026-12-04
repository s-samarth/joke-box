/**
 * A noticing's log, like a commit log: each sitting of changes, newest first, with what it did.
 * Words added show just what was added; an edit or the first version shows the whole page as it
 * stood, folded. The page itself never shows timestamps; they live here.
 */
import type { NoticingLogEntry } from '../../api/noticingTypes'
import { changeOf } from './noticingMeta'
import { useNoticingLog } from '../../api/noticings'
import { Modal } from '../../components/ui/Modal'
import { Spinner } from '../../components/ui/pieces'
import { formatDateTime } from '../../lib/time'

const WHAT: Record<NoticingLogEntry['kind'], string> = { created: 'Noticed', added: 'Added to it', edited: 'Edited', title: 'Retitled' }

export function NoticingLog({ noticingId, onClose }: { noticingId: string; onClose: () => void }) {
  const { data: entries, isPending, isError } = useNoticingLog(noticingId)
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title="Log" description="Every change to this noticing, newest first. Changes within a few minutes of each other count as one.">
      {isPending ? <div className="py-8"><Spinner /></div> : isError || !entries ? (
        <p className="text-dim">The log needs a connection. Your page is saved either way.</p>
      ) : (
        <ol className="space-y-4">
          {entries.map((entry, n) => {
            const change = changeOf(entry, entries[n + 1])
            const whole = entry.kind === 'edited' || entry.kind === 'created'
            return (
              <li key={entry.id} className="border-l-2 border-apricot/60 pl-3">
                <p className="text-sm"><span className="font-semibold">{WHAT[entry.kind]}</span> <span className="text-faint">{formatDateTime(entry.updated_at)}</span></p>
                {whole && change.length > 160 ? (
                  <details className="mt-1 text-dim"><summary className="cursor-pointer text-sm">The page as it stood</summary><p className="mt-1 whitespace-pre-wrap">{change}</p></details>
                ) : (
                  <p className="mt-1 whitespace-pre-wrap text-dim">{change}</p>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </Modal>
  )
}

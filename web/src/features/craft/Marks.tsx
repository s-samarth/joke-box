/** One run of a note's line with its marks: bold, italic and code. Links are the caller's. */
import type { ReactNode } from 'react'
import type { Run } from './inline'

export function Marks({ run }: { run: Run }) {
  let out: ReactNode = run.text
  if (run.code) out = <code className="rounded bg-ink-3 px-1 py-px font-mono text-[0.88em]">{out}</code>
  if (run.italic) out = <em className="italic">{out}</em>
  if (run.bold) out = <strong className="font-semibold text-paper">{out}</strong>
  return <>{out}</>
}

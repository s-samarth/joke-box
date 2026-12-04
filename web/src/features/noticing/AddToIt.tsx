/**
 * "Add to this": a box under the page that puts more on the end and saves at once. Enter adds;
 * Shift+Enter starts a new line, for a rant.
 */
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'

export function AddToIt({ onAdd }: { onAdd: (text: string) => void }) {
  const [text, setText] = useState('')
  const add = () => {
    if (!text.trim()) return
    onAdd(text)
    setText('')
  }
  return (
    <div className="mt-6 flex items-end gap-2 rounded-xl bg-ink-2 p-2 ring-1 ring-rule">
      <textarea aria-label="Add to this" rows={1} placeholder="Add to this…" value={text} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); add() } }}
        className="max-h-48 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-[16px] leading-relaxed outline-none placeholder:text-faint" />
      <Button variant="tape" small icon={<Plus size={15} />} disabled={!text.trim()} onClick={add}>Add</Button>
    </div>
  )
}

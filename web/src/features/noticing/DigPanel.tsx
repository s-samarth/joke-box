/**
 * Dig: questions that turn something noticed into a premise, from the Craft note "Finding
 * premises" (Collect, then Interrogate). Tapping one writes it on the end of the page and puts
 * the cursor under it, so the answer lands in the same note. Finish with "because": once a line
 * says why, it's a premise.
 */
const QUESTIONS: [string, string][] = [
  ['What is this really about?', 'Turn the one event into a general idea'],
  ['Why? Why? Why?', 'Dig past the complaint to the weird rule under it'],
  ["What's the unwritten rule?", 'Who made it, who follows it, what if you break it?'],
  ['What do people say, and what do they do?', 'The gap is hypocrisy'],
  ['What are we all pretending?', 'A shared fiction everyone keeps up'],
  ['What assumption broke?', 'Someone expected one thing and got another'],
  ['Take it literally', 'Follow the words exactly and see where they lead'],
  ['Who benefits?', 'Follow the incentive'],
  ['What is this like?', 'Pair it with an unrelated world'],
  ['Flip it', 'Argue the opposite, or swap victim and villain'],
  ['Zoom in, or zoom out', 'One tiny detail, or the whole system'],
  ['What am I embarrassed to admit?', 'Private truths everyone shares'],
  ["Where's the dilemma?", 'A bind with no good option'],
  ['…because', 'Finish a line with why. Then it is a premise'],
]

export function DigPanel({ onAsk }: { onAsk: (question: string) => void }) {
  return (
    <section aria-label="Dig into it" className="mt-4 rounded-xl bg-ink-2 p-3 ring-1 ring-rule">
      <p className="px-1 text-sm text-dim">Pick a question: it goes on the end of the page for you to answer. From your Craft note "Finding premises".</p>
      <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
        {QUESTIONS.map(([question, hint]) => (
          <li key={question}>
            <button type="button" onClick={() => onAsk(question)} className="w-full rounded-lg px-3 py-2 text-left hover:bg-ink-3">
              <span className="block text-[15px]">{question}</span>
              <span className="block text-xs text-faint">{hint}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

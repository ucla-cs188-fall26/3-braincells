import { useState } from 'react'
import { CheckCircleIcon } from '@heroicons/react/20/solid'
import { ChevronDownIcon } from '@heroicons/react/16/solid'
import type { PlanParts, PrototypePanelProps } from './canvas'

// Version C, coach alongside: a checklist beside the canvas that updates while the student draws.
// It never creates boxes, and an unfinished item only ever asks a guiding question.

const SAVE_WORDS = /\b(sav(e|es|ed|ing)|storage|data|databases?)\b/i

const ITEMS: { label: string; prompt: string; isDone: (plan: PlanParts) => boolean }[] = [
  {
    label: 'Who uses it, and what’s their main step?',
    prompt: 'Where does someone start, and where do they go next?',
    // At least 2 boxes joined by an arrow.
    isDone: ({ nodes, edges }) => {
      const ids = new Set(nodes.map((node) => node.id))
      return edges.some((edge) => edge.source !== edge.target && ids.has(edge.source) && ids.has(edge.target))
    },
  },
  {
    label: 'Where is information saved?',
    prompt: 'What should still be there the next time someone opens the app?',
    // A box title or description mentions save, storage, data or database.
    isDone: ({ nodes }) =>
      nodes.some((node) => SAVE_WORDS.test(node.data.title) || SAVE_WORDS.test(node.data.description)),
  },
  {
    label: 'What rules must it follow?',
    prompt: 'What should your app never allow?',
    isDone: ({ rules }) => rules.length > 0,
  },
]

export default function CoachChecklist({ nodes, edges, rules }: PrototypePanelProps) {
  const [open, setOpen] = useState(true)
  const items = ITEMS.map((item) => ({ ...item, done: item.isDone({ nodes, edges, rules }) }))
  const doneCount = items.filter((item) => item.done).length
  const progress = `${doneCount} of ${items.length} done`

  return (
    <section
      aria-label="Plan checklist"
      className="absolute top-3 right-3 z-10 flex max-h-[calc(100%-1.5rem)] w-80 max-w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls="plan-checklist-items"
        onClick={() => setOpen((value) => !value)}
        // The section clips its corners, so the focus outline goes inside.
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-gray-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
      >
        <span className="flex flex-col">
          <span className="text-sm font-semibold">Plan checklist</span>
          <span className="text-xs text-muted">{progress}</span>
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className={`size-4 shrink-0 text-muted transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <p aria-live="polite" className="sr-only">
        {progress}
      </p>

      <div aria-hidden="true" className="h-1 bg-gray-100">
        <div
          className="h-full bg-green-600 transition-[width] duration-500 ease-out motion-reduce:transition-none"
          style={{ width: `${(doneCount / items.length) * 100}%` }}
        />
      </div>

      {open && (
        <ul id="plan-checklist-items" className="flex flex-col gap-2 overflow-y-auto p-3">
          {items.map((item) => (
            <li
              key={item.label}
              className={`flex gap-2.5 rounded-lg border p-2.5 ${item.done ? 'border-transparent' : 'border-gray-200 bg-gray-50'}`}
            >
              {item.done ? (
                <CheckCircleIcon
                  aria-hidden="true"
                  className="size-5 shrink-0 text-green-600 motion-safe:animate-row-in"
                />
              ) : (
                <span aria-hidden="true" className="m-0.5 size-4 shrink-0 rounded-full border-2 border-gray-300" />
              )}
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className={`text-sm font-medium ${item.done ? 'text-muted' : ''}`}>
                  {item.label}
                  <span className="sr-only">{item.done ? ' Done.' : ' Not done yet.'}</span>
                </p>
                {!item.done && <p className="text-xs text-muted">{item.prompt}</p>}
              </div>
            </li>
          ))}
          {doneCount === items.length && (
            <li className="px-2.5 pt-1 text-xs font-medium text-green-700">All three are covered.</li>
          )}
        </ul>
      )}
    </section>
  )
}

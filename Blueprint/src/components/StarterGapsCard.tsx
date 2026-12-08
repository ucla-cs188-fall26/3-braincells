import { XMarkIcon } from '@heroicons/react/16/solid'

// After the AI drafts a starter plan: a few questions the answers left open, so the draft doesn't
// feel finished. They are only prompts; nothing is added to the plan, and the card isn't saved.
export default function StarterGapsCard({ gaps, onClose }: { gaps: string[]; onClose: () => void }) {
  return (
    <aside
      aria-labelledby="starter-gaps-title"
      className="absolute bottom-4 left-3 z-10 w-72 max-w-[calc(100%-1.5rem)] rounded-xl border border-gray-200 bg-white p-4 shadow-lg"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id="starter-gaps-title" className="text-sm font-semibold">
          Still up to you
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="-m-1 rounded p-1 text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <XMarkIcon className="size-4" />
        </button>
      </div>
      <p className="mt-1 text-xs text-muted">Your answers didn’t cover these yet. Add them to your plan:</p>
      <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-4 text-sm">
        {gaps.map((gap) => (
          <li key={gap}>{gap}</li>
        ))}
      </ul>
    </aside>
  )
}

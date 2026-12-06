import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { resetBuild } from '../lib/buildStore'
import { savePlanCheck } from '../lib/planCheck'
import { clearPlan, DEFAULT_PLAN_ID, loadPlan, loadPlanName } from '../lib/planStorage'
import { ROUTES } from '../routes'
import { IDEAS, prototypeSearch, VERSIONS, type Idea, type Version } from './config'

// The /test launcher. Not linked from anywhere. Versions are numbered, not described, so testers
// aren't told what each one is: Version 1 = A (review after), 2 = B (interview first), 3 = C (coach).

const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand'
const BUTTON_STYLE = `rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${FOCUS_RING}`
const EYEBROW_STYLE = 'text-xs font-semibold tracking-wider text-muted uppercase'

// Erases the plan everywhere it lives: its boxes, name, AI check, build and saved-at time in
// localStorage, and the build kept in memory. The canvas isn't mounted here, so nothing else holds it.
function erasePlan(planId: string) {
  clearPlan(planId)
  savePlanCheck(planId, null)
  resetBuild(planId)
}

// What the warning names, so it's clear which plan is about to go.
function describeSavedPlan(planId: string): string | null {
  const boxes = loadPlan(planId)?.nodes.length ?? 0
  if (boxes === 0) return null
  return `“${loadPlanName(planId)}” (${boxes} ${boxes === 1 ? 'box' : 'boxes'})`
}

export default function TestPage() {
  const navigate = useNavigate()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [idea, setIdea] = useState<Idea | null>(null)
  const [pending, setPending] = useState<{ version: Version; label: string; saved: string | null } | null>(
    null,
  )

  const ask = (version: Version, label: string) => {
    setPending({ version, label, saved: describeSavedPlan(DEFAULT_PLAN_ID) })
    dialogRef.current?.showModal()
  }

  const start = () => {
    if (!pending || !idea) return
    erasePlan(DEFAULT_PLAN_ID)
    navigate({ pathname: ROUTES.newPlan, search: prototypeSearch({ version: pending.version, idea }) })
  }

  return (
    <main className="bg-dot-grid flex min-h-screen items-center justify-center px-4 py-12">
      <div className="flex w-120 max-w-full flex-col gap-8 rounded-xl border border-gray-200 bg-white p-8 shadow-lg">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <img src="/logo.svg" alt="" className="size-6" />
            <span className="text-base font-bold">Blueprint</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Test session</h1>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className={`${EYEBROW_STYLE} mb-2`}>Idea</legend>
          {IDEAS.map((option) => (
            <label
              key={option.id}
              className="flex cursor-pointer items-center gap-3 rounded-lg border border-gray-300 px-4 py-3 text-sm transition-colors hover:bg-gray-50 has-checked:border-brand has-checked:bg-blue-50 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
            >
              <input
                type="radio"
                name="idea"
                value={option.id}
                checked={idea === option.id}
                onChange={() => setIdea(option.id)}
                className="size-4 accent-brand focus:outline-none"
              />
              {option.label}
            </label>
          ))}
        </fieldset>

        <div className="flex flex-col gap-2">
          <p className={EYEBROW_STYLE}>Start</p>
          <div className="grid grid-cols-3 gap-2">
            {VERSIONS.map((version, index) => {
              const label = `Version ${index + 1}`
              return (
                <button
                  key={version}
                  type="button"
                  disabled={idea === null}
                  title={idea === null ? 'Pick an idea first' : undefined}
                  onClick={() => ask(version, label)}
                  className={`${BUTTON_STYLE} bg-brand py-3 text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-brand`}
                >
                  {label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby="erase-title"
        onClose={() => setPending(null)}
        className="m-auto w-100 max-w-[calc(100%-2rem)] rounded-xl border border-gray-200 bg-white p-6 text-ink shadow-xl backdrop:bg-ink/40"
      >
        {pending && (
          <div className="flex flex-col gap-4">
            <h2 id="erase-title" className="text-lg font-semibold tracking-tight">
              Erase the saved plan?
            </h2>
            <p className="text-sm">
              Starting {pending.label} erases{' '}
              {pending.saved ? <strong className="font-semibold">{pending.saved}</strong> : 'any plan saved in'}{' '}
              {pending.saved ? 'from this browser' : 'this browser'}, along with its AI check and build.
            </p>
            <p className="text-sm text-muted">
              This includes a real plan, not just a test one. Screenshot it first if you still need it.
            </p>
            <form method="dialog" className="flex justify-end gap-2 pt-2">
              <button type="submit" className={`${BUTTON_STYLE} border border-gray-300 bg-white text-ink hover:bg-gray-50`}>
                Cancel
              </button>
              <button type="button" onClick={start} className={`${BUTTON_STYLE} bg-red-600 text-white hover:bg-red-700`}>
                Erase and start
              </button>
            </form>
          </div>
        )}
      </dialog>
    </main>
  )
}

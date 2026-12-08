import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { draftStarter } from '../lib/api'
import { DEFAULT_PLAN_NAME, savePlanName } from '../lib/planStorage'
import { MAX_RULE_LENGTH } from '../lib/rules'
import {
  describeCreated,
  fallbackStarter,
  MAX_ACTIONS,
  parseActions,
  starterToElements,
  type Answers,
  type PlanParts,
} from '../lib/starterPlan'

// A new, empty plan starts with four questions, one at a time. The AI drafts a starter plan from
// the answers in the student's own words; if it fails, or the student doesn't want to wait, a simple
// version is made from the answers instead. After that the plan is edited as normal.

export type StarterResult = { plan: PlanParts; gaps: string[]; note: string }

type Question = {
  key: keyof Answers
  question: string
  help: string
  placeholder: string
  required: boolean
  multiline?: boolean
  maxLength?: number
}

// The examples are about an app none of the test ideas resemble, so they don't hand out answers.
const QUESTIONS: Question[] = [
  {
    key: 'app',
    question: 'What is your app, and who is it for?',
    help: 'This becomes the name of your plan.',
    placeholder: 'e.g. A study group finder for first-year students',
    required: true,
    maxLength: 60, // the plan name's limit
  },
  {
    key: 'actions',
    question: 'What are the main things a user does?',
    help: `One per line, up to ${MAX_ACTIONS}. Each one becomes a box.`,
    placeholder: 'e.g.\nCreate a group\nJoin a group\nPost a meeting time',
    required: true,
    multiline: true,
  },
  {
    key: 'saved',
    question: 'What information needs to be saved?',
    help: 'Optional. Each kind of thing becomes a storage box.',
    placeholder: 'e.g. Groups, members and meeting times',
    required: false,
    maxLength: 120,
  },
  {
    key: 'never',
    question: 'What should your app never allow?',
    help: 'Optional. This becomes a rule on the box it’s about.',
    placeholder: 'e.g. More than 8 people in one group',
    required: false,
    maxLength: MAX_RULE_LENGTH,
  },
]

const EMPTY_ANSWERS: Answers = { app: '', actions: '', saved: '', never: '' }

const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand'
const BUTTON_STYLE = `rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${FOCUS_RING}`
const LINK_STYLE = `rounded text-sm text-muted underline-offset-2 hover:text-ink hover:underline ${FOCUS_RING}`
const FIELD_STYLE =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-ink placeholder:text-gray-400 focus:border-brand focus:outline-2 focus:outline-brand/20'

type InterviewPanelProps = {
  planId: string
  onDone: (result: StarterResult) => void
  onSkip: () => void
}

export default function InterviewPanel({ planId, onDone, onSkip }: InterviewPanelProps) {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Answers>(EMPTY_ANSWERS)
  const [drafting, setDrafting] = useState(false)
  const request = useRef<AbortController | null>(null)
  const wantsSimple = useRef(false)

  // Leaving the page while drafting drops the request; there is no canvas left to put it on.
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      request.current?.abort()
    }
  }, [])

  const question = QUESTIONS[step]
  const value = answers[question.key]
  const isLast = step === QUESTIONS.length - 1
  const answered = question.key === 'actions' ? parseActions(value).length > 0 : value.trim() !== ''
  const canContinue = !question.required || answered

  const finish = async () => {
    const controller = new AbortController()
    request.current = controller
    wantsSimple.current = false
    setDrafting(true)

    let result: StarterResult
    try {
      const draft = await draftStarter(answers, controller.signal)
      const plan = starterToElements(draft)
      result = { plan, gaps: draft.gaps, note: describeCreated(plan, 'drafted') }
    } catch {
      if (!mounted.current) return
      const plan = fallbackStarter(answers)
      result = { plan, gaps: [], note: describeCreated(plan, wantsSimple.current ? 'simple' : 'failed') }
    }
    savePlanName(planId, answers.app.trim() || DEFAULT_PLAN_NAME)
    onDone(result)
  }

  const chooseSimpleVersion = () => {
    wantsSimple.current = true
    request.current?.abort()
  }

  const next = (event?: FormEvent) => {
    event?.preventDefault()
    if (!canContinue || drafting) return
    if (isLast) void finish()
    else setStep(step + 1)
  }

  // In the list of actions Enter starts a new line, so Ctrl/Cmd + Enter moves on instead.
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing) next()
  }

  const fieldProps = {
    id: 'interview-answer',
    autoFocus: true,
    value,
    maxLength: question.maxLength,
    placeholder: question.placeholder,
    'aria-describedby': 'interview-help',
    onChange: (event: { target: { value: string } }) =>
      setAnswers((current) => ({ ...current, [question.key]: event.target.value })),
  }

  return (
    // Covers the canvas, so clicks don't add boxes behind the questions.
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-canvas/70 p-4 backdrop-blur-[2px]">
      {drafting ? (
        <div
          role="status"
          className="flex w-120 max-w-full flex-col items-center gap-4 rounded-xl border border-gray-200 bg-white p-6 text-center shadow-xl"
        >
          <span
            aria-hidden="true"
            className="size-8 animate-spin rounded-full border-4 border-brand/20 border-t-brand"
          />
          <p className="text-xl font-semibold tracking-tight">Drafting your plan from your answers…</p>
          <button type="button" onClick={chooseSimpleVersion} className={LINK_STYLE}>
            Use a simple version instead
          </button>
        </div>
      ) : (
        <form
          onSubmit={next}
          aria-labelledby="interview-question"
          className="flex w-120 max-w-full flex-col gap-5 rounded-xl border border-gray-200 bg-white p-6 shadow-xl"
        >
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs font-semibold tracking-wider text-muted uppercase">
              Question {step + 1} of {QUESTIONS.length}
            </p>
            <div aria-hidden="true" className="flex gap-1">
              {QUESTIONS.map((_, index) => (
                <span
                  key={index}
                  className={`h-1.5 w-6 rounded-full ${index <= step ? 'bg-brand' : 'bg-gray-200'}`}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label id="interview-question" htmlFor="interview-answer" className="text-xl font-semibold tracking-tight">
              {question.question}
            </label>
            <p id="interview-help" className="text-sm text-muted">
              {question.help}
            </p>
          </div>

          {/* Keyed by step, so each question starts focused. */}
          {question.multiline ? (
            <textarea key={step} rows={5} onKeyDown={handleKeyDown} className={`${FIELD_STYLE} resize-none`} {...fieldProps} />
          ) : (
            <input key={step} className={FIELD_STYLE} {...fieldProps} />
          )}

          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={onSkip} className={LINK_STYLE}>
              Skip, I’ll draw it myself
            </button>
            <div className="flex gap-2">
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => setStep(step - 1)}
                  className={`${BUTTON_STYLE} border border-gray-300 bg-white text-ink hover:bg-gray-50`}
                >
                  Back
                </button>
              )}
              <button
                type="submit"
                disabled={!canContinue}
                className={`${BUTTON_STYLE} bg-brand text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-brand`}
              >
                {isLast ? 'Draft my plan' : 'Next'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  )
}

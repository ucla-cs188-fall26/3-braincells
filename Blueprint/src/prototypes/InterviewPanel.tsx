import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { BlockNodeType } from '../components/BlockNode'
import type { LabeledEdgeType } from '../components/LabeledEdge'
import { DEFAULT_PLAN_NAME, savePlanName } from '../lib/planStorage'
import { addRule, MAX_RULE_LENGTH } from '../lib/rules'
import type { PlanParts, PrototypePanelProps } from './canvas'

// Version B, interview first: on an empty canvas, four questions one at a time. The answers become
// starter boxes, with no AI call; after that the plan is edited normally.

type Answers = { app: string; actions: string; saved: string; rule: string }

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
    help: 'One per line. Each one becomes a box.',
    placeholder: 'e.g.\nCreate a group\nJoin a group\nPost a meeting time',
    required: true,
    multiline: true,
  },
  {
    key: 'saved',
    question: 'What information needs to be saved?',
    help: 'Optional. This becomes a storage box.',
    placeholder: 'e.g. Groups, members and meeting times',
    required: false,
    maxLength: 120,
  },
  {
    key: 'rule',
    question: 'What must always be true?',
    help: 'Optional. This becomes a rule.',
    placeholder: 'e.g. A group has at most 8 members',
    required: false,
    maxLength: MAX_RULE_LENGTH,
  },
]

const EMPTY_ANSWERS: Answers = { app: '', actions: '', saved: '', rule: '' }
const MAX_TITLE_LENGTH = 60
const COLUMN_GAP = 300 // Home screen | actions | storage, left to right
const ROW_GAP = 110 // between action boxes
const NOTE_SECONDS = 10 // same as the note after an AI check

const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand'
const BUTTON_STYLE = `rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${FOCUS_RING}`
const FIELD_STYLE =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-ink placeholder:text-gray-400 focus:border-brand focus:outline-2 focus:outline-brand/20'

// One action per line. Bullets and numbering people type out of habit are dropped, and so are repeats.
function parseActions(text: string): string[] {
  const seen = new Set<string>()
  const actions: string[] = []
  for (const line of text.split('\n')) {
    const action = line
      .replace(/^\s*([-*•]|\d+[.)])\s*/, '')
      .trim()
      .slice(0, MAX_TITLE_LENGTH)
    if (!action || seen.has(action.toLowerCase())) continue
    seen.add(action.toLowerCase())
    actions.push(action[0].toUpperCase() + action.slice(1))
  }
  return actions
}

const box = (title: string, description: string, x: number, y: number): BlockNodeType => ({
  id: crypto.randomUUID(),
  type: 'block',
  position: { x, y },
  origin: [0.5, 0.5], // positioned by its center, like every other box
  data: { title, description, editing: false },
})

const arrow = (source: BlockNodeType, target: BlockNodeType): LabeledEdgeType => ({
  id: crypto.randomUUID(),
  source: source.id,
  target: target.id,
  sourceHandle: 'right',
  targetHandle: 'left',
  type: 'labeled',
  data: { label: '', editing: false },
})

// A Home screen box with an arrow to each action, then a storage box that every action points to
// (if question 3 was answered). The rule goes on the storage box, or else on the first action.
function starterPlan(answers: Answers): PlanParts {
  const actions = parseActions(answers.actions)
  const home = box('Home screen', 'Where users start', 0, 0)
  const actionBoxes = actions.map((title, index) =>
    box(title, '', COLUMN_GAP, (index - (actions.length - 1) / 2) * ROW_GAP),
  )
  const saved = answers.saved.trim()
  const storage = saved ? box('Saved data', saved, COLUMN_GAP * 2, 0) : null
  const ruleBox = storage ?? actionBoxes[0]

  return {
    nodes: [home, ...actionBoxes, ...(storage ? [storage] : [])],
    edges: [
      ...actionBoxes.map((action) => arrow(home, action)),
      ...(storage ? actionBoxes.map((action) => arrow(action, storage)) : []),
    ],
    rules: ruleBox ? addRule([], ruleBox.id, answers.rule) : [],
  }
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// "Made 5 boxes, 6 arrows and 1 rule from your answers."
function describeCreated({ nodes, edges, rules }: PlanParts) {
  const parts = [count(nodes.length, 'box', 'boxes'), count(edges.length, 'arrow', 'arrows')]
  if (rules.length > 0) parts.push(count(rules.length, 'rule', 'rules'))
  const list = `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
  return `Made ${list} from your answers. Change anything you like.`
}

export default function InterviewPanel({ planId, nodes, replacePlan }: PrototypePanelProps) {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Answers>(EMPTY_ANSWERS)
  const [skipped, setSkipped] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(null), NOTE_SECONDS * 1000)
    return () => clearTimeout(timer)
  }, [note])

  const question = QUESTIONS[step]
  const value = answers[question.key]
  const isLast = step === QUESTIONS.length - 1
  const answered = question.key === 'actions' ? parseActions(value).length > 0 : value.trim() !== ''
  const canContinue = !question.required || answered

  const finish = () => {
    const plan = starterPlan(answers)
    savePlanName(planId, answers.app.trim() || DEFAULT_PLAN_NAME)
    replacePlan(plan)
    setNote(describeCreated(plan))
    setStep(0)
    setAnswers(EMPTY_ANSWERS)
  }

  const next = (event?: FormEvent) => {
    event?.preventDefault()
    if (!canContinue) return
    if (isLast) finish()
    else setStep(step + 1)
  }

  // In the list of actions Enter starts a new line, so Ctrl/Cmd + Enter moves on instead.
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing) next()
  }

  const showForm = nodes.length === 0 && !skipped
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
    <>
      {showForm && (
        // Covers the canvas, so clicks don't add boxes behind the questions.
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-canvas/70 p-4 backdrop-blur-[2px]">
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
              <button
                type="button"
                onClick={() => setSkipped(true)}
                className={`rounded text-sm text-muted underline-offset-2 hover:text-ink hover:underline ${FOCUS_RING}`}
              >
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
                  {isLast ? 'Make my plan' : 'Next'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {note && (
        <div
          role="status"
          className="absolute bottom-4 left-1/2 z-10 max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-lg"
        >
          {note}
        </div>
      )}
    </>
  )
}

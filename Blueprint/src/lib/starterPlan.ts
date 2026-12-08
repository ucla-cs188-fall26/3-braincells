import type { BlockNodeType } from '../components/BlockNode'
import type { LabeledEdgeType } from '../components/LabeledEdge'
import { isRecord } from './planCheck'
import { addRule, type Rule } from './rules'
import { sidesBetween } from './suggestions'

// "Interview first": a new plan starts with four questions, and the answers become a starter plan.
// The AI drafts it in the student's own words (POST /api/starter); if that fails, a simple version
// is built here from the answers with no AI.

export type PlanParts = { nodes: BlockNodeType[]; edges: LabeledEdgeType[]; rules: Rule[] }

export type Answers = { app: string; actions: string; saved: string; never: string }

// What the backend sends back. Boxes have short keys that the links and rules point at.
export type StarterDraft = {
  boxes: { key: string; title: string; description: string }[]
  links: { from: string; to: string; label: string }[]
  rules: { boxKey: string; text: string }[]
  gaps: string[] // questions the answers leave open, for the "Still up to you" card
}

export const MAX_ACTIONS = 12 // same limit as the backend
const MAX_TITLE_LENGTH = 60
const COLUMN_GAP = 300 // left to right, in the order a user moves through the plan
const ROW_GAP = 110 // between boxes in the same column

// One action per line. Bullets and numbering people type out of habit are dropped, and so are repeats.
export function parseActions(text: string): string[] {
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
  return actions.slice(0, MAX_ACTIONS)
}

// What /api/starter expects.
export const starterRequest = (answers: Answers) => ({
  app: answers.app.trim(),
  actions: parseActions(answers.actions),
  saved: answers.saved.trim(),
  never: answers.never.trim(),
})

const box = (title: string, description: string, x: number, y: number): BlockNodeType => ({
  id: crypto.randomUUID(),
  type: 'block',
  position: { x, y },
  origin: [0.5, 0.5], // positioned by its center, like every other box
  data: { title, description, editing: false },
})

const arrow = (source: BlockNodeType, target: BlockNodeType, label = ''): LabeledEdgeType => {
  const [sourceHandle, targetHandle] = sidesBetween(source.position, target.position)
  return {
    id: crypto.randomUUID(),
    source: source.id,
    target: target.id,
    sourceHandle,
    targetHandle,
    type: 'labeled',
    data: { label, editing: false },
  }
}

// The simple version, with no AI: a Home screen box with an arrow to each action, then a storage
// box that every action points to (if something needs saving). The rule goes on the storage box,
// or else on the first action.
export function fallbackStarter(answers: Answers): PlanParts {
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
    rules: ruleBox ? addRule([], ruleBox.id, answers.never) : [],
  }
}

const UNEXPECTED = 'The AI sent back something unexpected.'
const isString = (value: unknown): value is string => typeof value === 'string'

// Keeps only well-formed parts of the backend's answer. Throws if there is no usable box.
export function parseStarter(raw: unknown): StarterDraft {
  if (!isRecord(raw) || !Array.isArray(raw.boxes)) throw new Error(UNEXPECTED)
  const list = (value: unknown) => (Array.isArray(value) ? value.filter(isRecord) : [])
  const boxes = list(raw.boxes)
    .filter((item) => isString(item.key) && isString(item.title) && item.title.trim() !== '')
    .map((item) => ({
      key: item.key as string,
      title: (item.title as string).trim(),
      description: isString(item.description) ? item.description.trim() : '',
    }))
  if (boxes.length === 0) throw new Error(UNEXPECTED)
  return {
    boxes,
    links: list(raw.links)
      .filter((item) => isString(item.from) && isString(item.to))
      .map((item) => ({
        from: item.from as string,
        to: item.to as string,
        label: isString(item.label) ? item.label.trim() : '',
      })),
    rules: list(raw.rules)
      .filter((item) => isString(item.boxKey) && isString(item.text))
      .map((item) => ({ boxKey: item.boxKey as string, text: item.text as string })),
    gaps: (Array.isArray(raw.gaps) ? raw.gaps : []).filter(isString).filter((gap) => gap.trim() !== ''),
  }
}

// Which column each box goes in: the longest chain of arrows leading to it, so arrows mostly point
// left to right. Boxes with no arrows at all go in a column of their own at the end.
function columnsFor(draft: StarterDraft): Map<string, number> {
  const keys = new Set(draft.boxes.map((item) => item.key))
  const links = draft.links.filter((link) => keys.has(link.from) && keys.has(link.to) && link.from !== link.to)
  const column = new Map(draft.boxes.map((item) => [item.key, 0]))
  // Each pass can only push a box one step further; stopping after one pass per box keeps a
  // loop of arrows from pushing forever.
  for (let pass = 0; pass < draft.boxes.length; pass++) {
    let moved = false
    for (const link of links) {
      const next = column.get(link.from)! + 1
      if (next > column.get(link.to)!) {
        column.set(link.to, next)
        moved = true
      }
    }
    if (!moved) break
  }
  const linked = new Set(links.flatMap((link) => [link.from, link.to]))
  const lastColumn = Math.max(0, ...[...linked].map((key) => column.get(key)!))
  for (const item of draft.boxes) {
    if (!linked.has(item.key) && linked.size > 0) column.set(item.key, lastColumn + 1)
  }
  return column
}

// Turns the AI's draft into boxes, arrows and rules on the canvas. Starter boxes are ordinary boxes,
// not suggestions: they come from the student's own answers, so they look like the student's own.
export function starterToElements(draft: StarterDraft): PlanParts {
  const column = columnsFor(draft)
  const byColumn = new Map<number, StarterDraft['boxes']>()
  for (const item of draft.boxes) {
    const index = column.get(item.key)!
    byColumn.set(index, [...(byColumn.get(index) ?? []), item])
  }

  const nodes = new Map<string, BlockNodeType>()
  for (const [index, items] of byColumn) {
    items.forEach((item, row) => {
      const y = (row - (items.length - 1) / 2) * ROW_GAP
      nodes.set(item.key, box(item.title, item.description, index * COLUMN_GAP, y))
    })
  }

  const edges = draft.links.flatMap((link) => {
    const source = nodes.get(link.from)
    const target = nodes.get(link.to)
    return source && target && source !== target ? [arrow(source, target, link.label)] : []
  })

  let rules: Rule[] = []
  for (const rule of draft.rules) {
    const target = nodes.get(rule.boxKey)
    if (target) rules = addRule(rules, target.id, rule.text)
  }

  // Keep the order the AI gave, so tabbing through the boxes follows the plan.
  return { nodes: draft.boxes.map((item) => nodes.get(item.key)!), edges, rules }
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// "5 boxes, 6 arrows and 1 rule"
function listParts({ nodes, edges, rules }: PlanParts) {
  const parts = [count(nodes.length, 'box', 'boxes'), count(edges.length, 'arrow', 'arrows')]
  if (rules.length > 0) parts.push(count(rules.length, 'rule', 'rules'))
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

// The note shown after the starter plan appears. It says the plan is a first draft, so students
// keep working on it instead of treating it as done.
export function describeCreated(plan: PlanParts, how: 'drafted' | 'simple' | 'failed') {
  const yours = 'It’s yours to change: drag, rename, delete, and add what’s missing.'
  if (how === 'drafted') return `Here’s a first draft from your answers: ${listParts(plan)}. ${yours}`
  const intro = how === 'failed' ? 'The AI couldn’t draft your plan, so here’s' : 'Here’s'
  return `${intro} a simple version from your answers: ${listParts(plan)}. ${yours}`
}

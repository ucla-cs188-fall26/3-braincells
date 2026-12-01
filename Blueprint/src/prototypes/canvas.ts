import type { ComponentType } from 'react'
import type { BlockNodeType } from '../components/BlockNode'
import type { LabeledEdgeType } from '../components/LabeledEdge'
import type { Rule } from '../lib/rules'
import CoachChecklist from './CoachChecklist'
import type { Version } from './config'
import InterviewPanel from './InterviewPanel'

export type PlanParts = { nodes: BlockNodeType[]; edges: LabeledEdgeType[]; rules: Rule[] }

export type PrototypePanelProps = PlanParts & {
  planId: string
  replacePlan: (plan: PlanParts) => void // swaps in a whole new plan and brings it into view
}

// What a prototype changes about the Plan canvas. Without one, the canvas is the normal app.
export type CanvasPrototype = {
  hideCheck?: boolean // no "Check with AI" button, results or issue badges
  Panel?: ComponentType<PrototypePanelProps> // drawn over the canvas
}

// A. Review after: the normal flow, with the real AI check (needs the backend).
// B. Interview first: questions on an empty canvas turn into starter boxes.
// C. Coach alongside: a live checklist that never creates boxes.
const CANVAS_PROTOTYPES: Record<Version, CanvasPrototype> = {
  a: {},
  b: { hideCheck: true, Panel: InterviewPanel },
  c: { hideCheck: true, Panel: CoachChecklist },
}

export const canvasPrototype = (version: Version) => CANVAS_PROTOTYPES[version]

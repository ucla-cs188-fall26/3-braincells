import { useLocation } from 'react-router'
import BlueprintCanvas from '../components/BlueprintCanvas'
import { canvasPrototype } from '../prototypes/canvas'
import { readPrototype } from '../prototypes/config'

export default function NewPlanPage() {
  // ?proto=a|b|c swaps in a prototype for testing; without it this is the normal canvas.
  const prototype = readPrototype(useLocation().search)
  return (
    <main className="min-h-0 flex-1 px-6 pt-3 pb-6">
      <BlueprintCanvas proto={prototype ? canvasPrototype(prototype.version) : undefined} />
    </main>
  )
}

// Prototype testing (see docs/parallel-prototyping.md). Everything in src/prototypes/ is temporary:
// once a version is chosen, integrate it properly and delete this folder and the /test route.

export const VERSIONS = ['a', 'b', 'c'] as const
export type Version = (typeof VERSIONS)[number]

export const IDEAS = [
  { id: 'assignments', label: 'Assignment tracker' },
  { id: 'recipes', label: 'Recipe saver' },
  { id: 'workouts', label: 'Workout log' },
] as const
export type Idea = (typeof IDEAS)[number]['id']

// The idea is the app the tester was asked to plan. The versions don't change with it; it rides
// along in the URL so each screenshot's address says what was being tested.
export type Prototype = { version: Version; idea: Idea }

export const TEST_PATH = '/test'

const isVersion = (value: string | null): value is Version => VERSIONS.some((version) => version === value)
const isIdea = (value: string | null): value is Idea => IDEAS.some((idea) => idea.id === value)

// The prototype a URL's ?proto=a|b|c&idea=… asks for, or null for the normal app.
// An unknown idea falls back to the first one, so ?proto alone still works.
export function readPrototype(search: string): Prototype | null {
  const params = new URLSearchParams(search)
  const version = params.get('proto')
  if (!isVersion(version)) return null
  const idea = params.get('idea')
  return { version, idea: isIdea(idea) ? idea : IDEAS[0].id }
}

// The query string that selects a prototype, e.g. "?proto=b&idea=recipes".
export const prototypeSearch = ({ version, idea }: Prototype) =>
  `?${new URLSearchParams({ proto: version, idea })}`

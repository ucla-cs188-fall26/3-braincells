import { useLayoutEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { prototypeSearch, readPrototype } from './config'

// Keeps ?proto and ?idea in the URL while moving between the Plan, Build and Understand steps, so
// the version being tested survives in-app navigation. The prototype is the one the plan steps were
// opened with; leaving them (e.g. back to the homepage) ends it. Without ?proto this does nothing.
export function useKeepPrototype() {
  const location = useLocation()
  const navigate = useNavigate()
  const [prototype] = useState(() => readPrototype(location.search))

  // A layout effect, so the step never paints once without the prototype.
  useLayoutEffect(() => {
    if (!prototype || readPrototype(location.search)) return
    navigate(
      { pathname: location.pathname, search: prototypeSearch(prototype), hash: location.hash },
      { replace: true, state: location.state },
    )
  }, [prototype, location, navigate])
}

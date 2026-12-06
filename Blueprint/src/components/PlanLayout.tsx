import { Outlet } from 'react-router'
import { useKeepPrototype } from '../prototypes/useKeepPrototype'
import PlanHeader from './PlanHeader'

export default function PlanLayout() {
  useKeepPrototype() // prototype testing only: keeps ?proto across the steps
  return (
    <div className="flex h-screen flex-col bg-white">
      <PlanHeader />
      <Outlet />
    </div>
  )
}

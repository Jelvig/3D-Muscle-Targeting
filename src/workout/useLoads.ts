import { useMemo } from 'react'
import { useStore } from '../state/store'
import { LEVEL_COLORS } from './heat'
import { loadsFor } from './plan'
import { itemsShown, useWorkout } from './store'

/** The exercises the body is coloured by: the open day, or the whole plan. */
export function useItems() {
  const { days, dayId, wholePlan } = useWorkout()
  return useMemo(() => itemsShown(days, dayId, wholePlan), [days, dayId, wholePlan])
}

export function useLoads() {
  const items = useItems()
  return useMemo(() => loadsFor(items), [items])
}

/** Colour for every loaded muscle, or nothing outside the workout tab. */
export function useLoadColors(): [id: string, color: string][] {
  const planning = useStore((s) => s.tab === 'workout')
  const loads = useLoads()
  return useMemo(() => (planning ? loads.filter((l) => l.load > 0).map((l) => [l.id, LEVEL_COLORS[l.level]]) : []), [planning, loads])
}

import { create } from 'zustand'
import { exerciseById, sideOf } from '../data'
import { load, save } from '../lib/storage'
import { useStore } from '../state/store'
import { clampReps, clampSets, newItem, readDays, type Day, type PlanItem } from './plan'

const PLAN_KEY = 'muscle-atlas-plan'

let made = 0
const newId = () => `${Date.now().toString(36)}-${made++}`
const newDay = (n: number): Day => ({ id: newId(), name: `Day ${n}`, items: [] })

/** One more than the highest "Day N", so deleting a day never makes two with the same name. */
const nextNumber = (days: Day[]) => Math.max(days.length, ...days.map((d) => Number(/^Day (\d+)$/.exec(d.name)?.[1] ?? 0))) + 1

interface WorkoutState {
  days: Day[]
  dayId: string
  /** Colour the body by the whole plan instead of the open day. */
  wholePlan: boolean
  /** The muscle whose load is explained. */
  focusId: string | null
  /** Search text in the exercise picker. */
  find: string
  openDay: (id: string) => void
  addDay: () => void
  copyDay: () => void
  renameDay: (name: string) => void
  removeDay: () => void
  toggleExercise: (exerciseId: string) => void
  changeItem: (exerciseId: string, change: Partial<Omit<PlanItem, 'exerciseId'>>) => void
  setWholePlan: (on: boolean) => void
  /** `turn` also turns the body so the muscle can be seen. */
  focus: (id: string | null, turn?: boolean) => void
  setFind: (find: string) => void
}

const saved = readDays(load(PLAN_KEY))
const days = saved.length ? saved : [newDay(1)]

export const useWorkout = create<WorkoutState>((set) => {
  const edit = (change: (day: Day) => Day) => set((s) => ({ days: s.days.map((d) => (d.id === s.dayId ? change(d) : d)) }))
  const append = (make: (s: WorkoutState) => Day) =>
    set((s) => {
      const day = make(s)
      return { days: [...s.days, day], dayId: day.id, wholePlan: false }
    })
  return {
    days,
    dayId: days[0]!.id,
    wholePlan: false,
    focusId: null,
    find: '',
    openDay: (dayId) => set({ dayId, wholePlan: false }),
    addDay: () => append((s) => newDay(nextNumber(s.days))),
    copyDay: () => append((s) => ({ ...newDay(nextNumber(s.days)), items: s.days.find((d) => d.id === s.dayId)!.items })),
    renameDay: (name) => edit((d) => ({ ...d, name })),
    removeDay: () =>
      set((s) => {
        const at = s.days.findIndex((d) => d.id === s.dayId)
        const left = s.days.filter((d) => d.id !== s.dayId)
        const kept = left.length ? left : [newDay(1)]
        return { days: kept, dayId: kept[Math.min(at, kept.length - 1)]!.id }
      }),
    toggleExercise: (exerciseId) =>
      edit((d) => ({
        ...d,
        items: d.items.some((i) => i.exerciseId === exerciseId)
          ? d.items.filter((i) => i.exerciseId !== exerciseId)
          : [...d.items, newItem(exerciseById.get(exerciseId)!)],
      })),
    changeItem: (exerciseId, change) =>
      edit((d) => ({
        ...d,
        items: d.items.map((i) => {
          if (i.exerciseId !== exerciseId) return i
          const next = { ...i, ...change }
          return { ...next, sets: clampSets(next.sets), reps: clampReps(exerciseById.get(exerciseId)!, next.reps) }
        }),
      })),
    setWholePlan: (wholePlan) => set({ wholePlan }),
    focus: (focusId, turn = false) => {
      if (focusId && turn) useStore.getState().look(sideOf(focusId))
      set({ focusId })
    },
    setFind: (find) => set({ find }),
  }
})

useWorkout.subscribe((s, before) => {
  if (s.days !== before.days) save(PLAN_KEY, s.days)
})

/** The exercises the body is coloured by. Memoize on the result's inputs, since it builds a new list. */
export const itemsShown = (days: Day[], dayId: string, wholePlan: boolean) =>
  wholePlan ? days.flatMap((d) => d.items) : (days.find((d) => d.id === dayId)?.items ?? [])

import { create } from 'zustand'
import { exerciseById, sideOf } from '../data'
import { load, save } from '../lib/storage'
import { useStore } from '../state/store'
import { clampReps, clampSets, itemsOf, joinNext, move, newBlock, newId, readDays, splitBlock, type Block, type Day } from './plan'

const PLAN_KEY = 'muscle-atlas-plan'

const newDay = (n: number): Day => ({ id: newId(), name: `Day ${n}`, blocks: [] })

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
  /** The block that picked exercises join. Otherwise each one starts on its own. */
  intoBlock: string | null
  openDay: (id: string) => void
  addDay: () => void
  copyDay: () => void
  renameDay: (name: string) => void
  removeDay: () => void
  toggleExercise: (exerciseId: string) => void
  setReps: (exerciseId: string, reps: number) => void
  changeBlock: (id: string, change: Partial<Pick<Block, 'sets' | 'rest'>>) => void
  joinNext: (id: string) => void
  splitBlock: (id: string) => void
  moveBlock: (id: string, by: 1 | -1) => void
  /** Moves an exercise within its block. */
  moveStep: (exerciseId: string, by: 1 | -1) => void
  setIntoBlock: (id: string | null) => void
  setWholePlan: (on: boolean) => void
  /** `turn` also turns the body so the muscle can be seen. */
  focus: (id: string | null, turn?: boolean) => void
  setFind: (find: string) => void
}

const saved = readDays(load(PLAN_KEY))
const days = saved.length ? saved : [newDay(1)]

export const useWorkout = create<WorkoutState>((set) => {
  const edit = (change: (day: Day) => Day) => set((s) => ({ days: s.days.map((d) => (d.id === s.dayId ? change(d) : d)) }))
  const editBlocks = (change: (blocks: Block[]) => Block[]) => edit((d) => ({ ...d, blocks: change(d.blocks) }))
  const append = (make: (s: WorkoutState) => Day) =>
    set((s) => {
      const day = make(s)
      return { days: [...s.days, day], dayId: day.id, wholePlan: false, intoBlock: null }
    })
  return {
    days,
    dayId: days[0]!.id,
    wholePlan: false,
    focusId: null,
    find: '',
    intoBlock: null,
    openDay: (dayId) => set({ dayId, wholePlan: false, intoBlock: null }),
    addDay: () => append((s) => newDay(nextNumber(s.days))),
    copyDay: () => append((s) => ({ ...newDay(nextNumber(s.days)), blocks: s.days.find((d) => d.id === s.dayId)!.blocks })),
    renameDay: (name) => edit((d) => ({ ...d, name })),
    removeDay: () =>
      set((s) => {
        const at = s.days.findIndex((d) => d.id === s.dayId)
        const left = s.days.filter((d) => d.id !== s.dayId)
        const kept = left.length ? left : [newDay(1)]
        return { days: kept, dayId: kept[Math.min(at, kept.length - 1)]!.id, intoBlock: null }
      }),
    toggleExercise: (exerciseId) =>
      set((s) => {
        const day = s.days.find((d) => d.id === s.dayId)!
        const planned = day.blocks.some((b) => b.steps.some((x) => x.exerciseId === exerciseId))
        const fresh = newBlock(exerciseById.get(exerciseId)!)
        const blocks = planned
          ? day.blocks.map((b) => ({ ...b, steps: b.steps.filter((x) => x.exerciseId !== exerciseId) })).filter((b) => b.steps.length)
          : day.blocks.some((b) => b.id === s.intoBlock)
            ? day.blocks.map((b) => (b.id === s.intoBlock ? { ...b, steps: [...b.steps, ...fresh.steps] } : b))
            : [...day.blocks, fresh]
        return {
          days: s.days.map((d) => (d === day ? { ...d, blocks } : d)),
          intoBlock: blocks.some((b) => b.id === s.intoBlock) ? s.intoBlock : null,
        }
      }),
    setReps: (exerciseId, reps) =>
      editBlocks((blocks) =>
        blocks.map((b) => ({ ...b, steps: b.steps.map((x) => (x.exerciseId === exerciseId ? { ...x, reps: clampReps(exerciseById.get(exerciseId)!, reps) } : x)) })),
      ),
    changeBlock: (id, change) => editBlocks((blocks) => blocks.map((b) => (b.id === id ? { ...b, ...change, sets: clampSets(change.sets ?? b.sets) } : b))),
    joinNext: (id) => editBlocks((blocks) => joinNext(blocks, id)),
    splitBlock: (id) => {
      set({ intoBlock: null })
      editBlocks((blocks) => splitBlock(blocks, id))
    },
    moveBlock: (id, by) => editBlocks((blocks) => move(blocks, blocks.findIndex((b) => b.id === id), by)),
    moveStep: (exerciseId, by) =>
      editBlocks((blocks) => blocks.map((b) => ({ ...b, steps: move(b.steps, b.steps.findIndex((x) => x.exerciseId === exerciseId), by) }))),
    setIntoBlock: (intoBlock) => set({ intoBlock }),
    setWholePlan: (wholePlan) => set({ wholePlan, intoBlock: null }),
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
  wholePlan ? days.flatMap(itemsOf) : days.filter((d) => d.id === dayId).flatMap(itemsOf)

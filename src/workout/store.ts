import { create } from 'zustand'
import { sideOf } from '../data'
import { load, save } from '../lib/storage'
import { useStore } from '../state/store'
import { GOALS, type Goal } from './goals'
import { PARTS, partOf } from './parts'
import { clampSets, itemsOf, joinNext, MAX_DAYS, move, newBlock, newId, readDays, splitBlock, type Block, type Day } from './plan'

const PLAN_KEY = 'muscle-atlas-plan'
const ASIDE_KEY = 'muscle-atlas-plan-aside'
const GOAL_KEY = 'muscle-atlas-goal'

const newDay = (n: number): Day => ({ id: newId(), name: `Day ${n}`, blocks: [] })

/** One more than the highest "Day N", so deleting a day never makes two with the same name. */
const nextNumber = (days: Day[]) => Math.max(days.length, ...days.map((d) => Number(/^Day (\d+)$/.exec(d.name)?.[1] ?? 0))) + 1

interface WorkoutState {
  days: Day[]
  /** Days past the number a week that someone picked. They come back when the number goes up. */
  aside: Day[]
  dayId: string
  goal: Goal
  /** The evaluation is open. It shows the open day, or the whole week. */
  evaluating: boolean
  wholePlan: boolean
  /** The muscle whose load is explained. */
  focusId: string | null
  /** The body part to pick exercises for. Search text takes over from it. */
  partId: string
  find: string
  /** The block that picked exercises join. Otherwise each one starts on its own. */
  intoBlock: string | null
  openDay: (id: string) => void
  setDayCount: (count: number) => void
  copyDay: () => void
  renameDay: (name: string) => void
  removeDay: () => void
  setGoal: (goal: Goal) => void
  evaluate: (open: boolean) => void
  openPart: (id: string) => void
  /** Goes to the body part that holds a muscle. */
  findFor: (muscleId: string) => void
  toggleExercise: (exerciseId: string, sets?: number) => void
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

/** Fills up to `count` days, first with the ones set aside. */
function withCount(days: Day[], aside: Day[], count: number): { days: Day[]; aside: Day[] } {
  const all = [...days, ...aside]
  while (all.length < count) all.push(newDay(nextNumber(all)))
  // Empty days are not worth keeping out of sight.
  return { days: all.slice(0, count), aside: all.slice(count).filter((d) => d.blocks.length) }
}

/** Where a copy of the open day goes: the first empty day, or a new one while the week has room. */
export const copyTarget = ({ days, dayId }: Pick<WorkoutState, 'days' | 'dayId'>): Day | 'new' | undefined =>
  days.find((d) => d.id !== dayId && !d.blocks.length) ?? (days.length < MAX_DAYS ? 'new' : undefined)

const saved = readDays(load(PLAN_KEY))
const { days } = withCount(saved, [], saved.length || 3)
const START = { days, aside: readDays(load(ASIDE_KEY)), goal: GOALS.find((g) => g === load(GOAL_KEY)) ?? 'hypertrophy' }

export const useWorkout = create<WorkoutState>((set) => {
  const edit = (change: (day: Day) => Day) => set((s) => ({ days: s.days.map((d) => (d.id === s.dayId ? change(d) : d)) }))
  const editBlocks = (change: (blocks: Block[]) => Block[]) => edit((d) => ({ ...d, blocks: change(d.blocks) }))
  return {
    ...START,
    dayId: days[0]!.id,
    evaluating: false,
    wholePlan: false,
    focusId: null,
    partId: PARTS[0]!.id,
    find: '',
    intoBlock: null,
    openDay: (dayId) => set({ dayId, intoBlock: null }),
    setDayCount: (count) =>
      set((s) => {
        const next = withCount(s.days, s.aside, count)
        const open = next.days.some((d) => d.id === s.dayId)
        return { ...next, ...(open ? {} : { dayId: next.days.at(-1)!.id, intoBlock: null }) }
      }),
    copyDay: () =>
      set((s) => {
        const { blocks } = s.days.find((d) => d.id === s.dayId)!
        const to = copyTarget(s)
        if (!to) return s
        const day = { ...(to === 'new' ? newDay(nextNumber([...s.days, ...s.aside])) : to), blocks }
        return { days: to === 'new' ? [...s.days, day] : s.days.map((d) => (d === to ? day : d)), dayId: day.id, intoBlock: null }
      }),
    setGoal: (goal) => set({ goal }),
    evaluate: (evaluating) => {
      if (evaluating) useStore.getState().look('full')
      set({ evaluating, wholePlan: false, focusId: null })
    },
    openPart: (partId) => set({ partId, find: '' }),
    findFor: (muscleId) => set({ partId: partOf(muscleId).id, find: '', evaluating: false }),
    renameDay: (name) => edit((d) => ({ ...d, name })),
    removeDay: () =>
      set((s) => {
        const at = s.days.findIndex((d) => d.id === s.dayId)
        const left = s.days.filter((d) => d.id !== s.dayId)
        const kept = left.length ? left : [newDay(1)]
        return { days: kept, dayId: kept[Math.min(at, kept.length - 1)]!.id, intoBlock: null }
      }),
    toggleExercise: (exerciseId, sets) =>
      set((s) => {
        const day = s.days.find((d) => d.id === s.dayId)!
        const planned = day.blocks.some((b) => b.steps.some((x) => x.exerciseId === exerciseId))
        const fresh = newBlock(exerciseId, sets)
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
  if (s.aside !== before.aside) save(ASIDE_KEY, s.aside)
  if (s.goal !== before.goal) save(GOAL_KEY, s.goal)
})

/** The exercises the body is coloured by. Memoize on the result's inputs, since it builds a new list. */
export const itemsShown = (days: Day[], dayId: string, wholePlan: boolean) =>
  wholePlan ? days.flatMap(itemsOf) : days.filter((d) => d.id === dayId).flatMap(itemsOf)

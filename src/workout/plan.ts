import { exerciseById, muscleById, muscles } from '../data'
import { motions } from '../demos/motions'
import { amountFor, restFor, type Goal } from './goals'

export interface Step {
  exerciseId: string
}

/**
 * Exercises done back to back: one set of each, a rest, then around again. An exercise on its
 * own is a block of one, so its rounds are its sets.
 */
export interface Block {
  id: string
  steps: Step[]
  sets: number
  /** Seconds of rest between sets, or between rounds. Left out, it follows the goal. */
  rest?: number
}

export interface Day {
  id: string
  name: string
  blocks: Block[]
}

/** One exercise with the sets its block gives it. */
export interface PlanItem extends Step {
  sets: number
}

export const itemsOf = (day: Day): PlanItem[] => day.blocks.flatMap((b) => b.steps.map((s) => ({ ...s, sets: b.sets })))
export const setsIn = (day: Day) => day.blocks.reduce((n, b) => n + b.sets * b.steps.length, 0)
export const dayName = (day: Day) => day.name.trim() || 'Untitled day'

/** What to call each block of two or more. Exercises on their own go by their name. */
export function blockNames(day: Day): Map<string, string> {
  return new Map(day.blocks.filter((b) => b.steps.length > 1).map((b, i) => [b.id, `Block ${i + 1}`]))
}

export const MAX_DAYS = 7
export const SETS = [1, 20] as const
export const RESTS = [0, 15, 30, 45, 60, 90, 120, 180, 240, 300]

const clamp = (n: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, Math.round(n)))
export const clampSets = (n: number) => clamp(n, SETS)

const REST_LIMITS = [0, 300] as const

let made = 0
export const newId = () => `${Date.now().toString(36)}-${made++}`

export const START_SETS = 3
export const newBlock = (exerciseId: string, sets = START_SETS): Block => ({ id: newId(), steps: [{ exerciseId }], sets })

/** The rest someone picked, or the longest one that the goal asks for. */
export const restOf = (b: Block, goal: Goal) => b.rest ?? Math.max(...b.steps.map((s) => restFor(exerciseById.get(s.exerciseId)!, goal)))

/** Joins a block to the one after it. The first one sets the rounds, and the longer picked rest stays. */
export function joinNext(blocks: Block[], id: string): Block[] {
  const at = blocks.findIndex((b) => b.id === id)
  const [a, b] = [blocks[at], blocks[at + 1]]
  if (!a || !b) return blocks
  const rests = [a.rest, b.rest].filter((r) => r !== undefined)
  return [...blocks.slice(0, at), { id: a.id, sets: a.sets, steps: [...a.steps, ...b.steps], ...(rests.length && { rest: Math.max(...rests) }) }, ...blocks.slice(at + 2)]
}

export const splitBlock = (blocks: Block[], id: string): Block[] =>
  blocks.flatMap((b) => (b.id === id ? b.steps.map((step, i) => ({ ...b, id: i ? newId() : b.id, steps: [step] })) : b))

/** Swaps something with its neighbour. Past either end nothing changes. */
export function move<T>(list: T[], at: number, by: 1 | -1): T[] {
  const [a, b] = [list[at], list[at + by]]
  if (a === undefined || b === undefined) return list
  return list.map((x, i) => (i === at ? b : i === at + by ? a : x))
}

/** Reads a saved plan, dropping anything that no longer makes sense. */
export function readDays(saved: unknown): Day[] {
  if (!Array.isArray(saved)) return []
  return saved.flatMap((d): Day[] => {
    if (!d || typeof d.id !== 'string' || typeof d.name !== 'string') return []
    // Plans saved before there were blocks list each exercise with its own sets and rest.
    const raw = Array.isArray(d.blocks) ? d.blocks : Array.isArray(d.items) ? d.items.map((i: unknown) => ({ ...(i as object), steps: [i] })) : null
    if (!raw) return []
    const seen = new Set<string>()
    const blocks = (raw as (Block | null)[]).flatMap((b): Block[] => {
      if (!b || !Array.isArray(b.steps) || !Number.isFinite(b.sets)) return []
      const steps = b.steps.flatMap((s): Step[] => {
        const e = exerciseById.get(s?.exerciseId)
        if (!e || seen.has(e.id)) return []
        seen.add(e.id)
        return [{ exerciseId: e.id }]
      })
      // Plans that still hold reps are from before goals, when every block got a rest whether picked or not.
      const picked = Number.isFinite(b.rest) && !b.steps.some((s) => s && 'reps' in s)
      return steps.length ? [{ id: typeof b.id === 'string' ? b.id : newId(), steps, sets: clampSets(b.sets), ...(picked && { rest: clamp(b.rest!, REST_LIMITS) }) }] : []
    })
    return [{ id: d.id, name: d.name, blocks }]
  })
}

/* ---------- Load ---------- */

// A set counts the same for every goal: fewer reps come with more weight, and more reps with less.

/** Helping muscles are further from their limit than the ones an exercise is for. */
const HELPER = 0.7

export const itemLoad = (item: PlanItem, muscleId: string): number => {
  const target = exerciseById.get(item.exerciseId)!.targets.find((t) => t.muscleId === muscleId)
  if (!target) return 0
  return item.sets * (target.score / 100) * (target.role === 'primary' ? 1 : HELPER)
}

/** The most a muscle can do in one short exercise. Keeps a single set from showing as a heavy day. */
const FULL_LOAD = 3

export const LEVELS = ['None', 'Minimal', 'Light', 'Moderate', 'High', 'Most'] as const
export type Level = (typeof LEVELS)[number]

export interface MuscleLoad {
  id: string
  /** Sets this muscle got, each weighted by how hard the exercise works it. */
  load: number
  /** 0 to 1 against the hardest worked muscle in the plan. */
  share: number
  level: Level
}

export const levelOf = (share: number): Level => (share <= 0 ? 'None' : LEVELS[Math.min(5, Math.ceil(share * 5 - 1e-9))]!)

/** Load on every muscle and tendon, heaviest first. Tendons are measured against the hardest worked muscle. */
export function loadsFor(items: PlanItem[]): MuscleLoad[] {
  const raw = muscles.map(({ id }) => ({ id, load: items.reduce((sum, i) => sum + itemLoad(i, id), 0) }))
  const top = Math.max(FULL_LOAD, ...raw.filter((r) => muscleById.get(r.id)!.type === 'muscle').map((r) => r.load))
  return raw
    .map((r) => {
      const share = Math.min(1, r.load / top)
      return { ...r, share, level: levelOf(share) }
    })
    .sort((a, b) => b.load - a.load)
}

/** Which exercises load a muscle, hardest first. */
export function sourcesOf(items: PlanItem[], muscleId: string): { name: string; load: number }[] {
  const byName = new Map<string, number>()
  for (const i of items) {
    const load = itemLoad(i, muscleId)
    const { name } = exerciseById.get(i.exerciseId)!
    if (load > 0) byName.set(name, (byName.get(name) ?? 0) + load)
  }
  return [...byName].map(([name, load]) => ({ name, load })).sort((a, b) => b.load - a.load)
}

/* ---------- Time ---------- */

export const WARM_UP = 5 * 60
/** Walking over, setting the weight and getting into place. */
const SET_UP = 45
/** Quick reps that the demos show slowly. */
const FAST: Record<string, number> = { single_leg_hop: 1, kettlebell_swing: 2, bicycle_crunch: 2, russian_twist: 2 }
const REP = 3.2

/** Moving to the next exercise of a block, with everything already set out. */
const CHANGE_OVER = 10

function stepSeconds({ exerciseId }: Step, goal: Goal): number {
  const e = exerciseById.get(exerciseId)!
  const rep = e.timed ? 1 : (FAST[e.id] ?? motions[e.demo]?.seconds ?? REP)
  return amountFor(e, goal).typical * rep * (e.perSide ? 2 : 1)
}

export function blockSeconds(block: Block, goal: Goal): number {
  const { steps, sets } = block
  const round = steps.reduce((sum, s) => sum + stepSeconds(s, goal), 0) + (steps.length - 1) * CHANGE_OVER
  return steps.length * SET_UP + sets * round + (sets - 1) * restOf(block, goal)
}

/** How long a day takes, with a warm-up. */
export const daySeconds = (day: Day, goal: Goal): number => (day.blocks.length ? WARM_UP + day.blocks.reduce((sum, b) => sum + blockSeconds(b, goal), 0) : 0)

export const restText = (s: number) => (s === 0 ? 'None' : s < 60 ? `${s} sec` : `${s / 60} min`)

export function minutes(seconds: number): string {
  const total = Math.round(seconds / 60)
  if (total < 60) return `${total} min`
  const [h, m] = [Math.floor(total / 60), total % 60]
  return m ? `${h} h ${m} min` : `${h} h`
}

/** "chest, triceps and front delts": the muscles that get the most, heaviest first. */
export function mostlyWorks(items: PlanItem[], count = 3): string {
  const names = loadsFor(items)
    .filter((l) => l.load > 0 && muscleById.get(l.id)!.type === 'muscle')
    .slice(0, count)
    .map((l) => muscleById.get(l.id)!.commonName.toLowerCase())
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? '')
}

import { exerciseById, muscleById, muscles, type Exercise } from '../data'
import { motions } from '../demos/motions'

export interface PlanItem {
  exerciseId: string
  sets: number
  /** Reps, or seconds for exercises that are held or carried. */
  reps: number
  /** Seconds of rest between sets. */
  rest: number
}

export interface Day {
  id: string
  name: string
  items: PlanItem[]
}

export const LIMITS = { sets: [1, 20], reps: [1, 100], seconds: [5, 600] } as const
export const RESTS = [0, 15, 30, 45, 60, 90, 120, 180, 240, 300]

const clamp = (n: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, Math.round(n)))
export const clampSets = (n: number) => clamp(n, LIMITS.sets)
export const clampReps = (e: Exercise, n: number) => clamp(n, e.timed ? LIMITS.seconds : LIMITS.reps)

export function newItem(e: Exercise): PlanItem {
  const heavy = !!e.compound && e.equipment.some((set) => set.includes('barbells'))
  return {
    exerciseId: e.id,
    sets: 3,
    reps: e.timed ? 30 : heavy && e.difficulty === 'Expert' ? 5 : heavy ? 8 : 10,
    rest: heavy ? 120 : e.compound ? 90 : 60,
  }
}

/** Reads a saved plan, dropping anything that no longer makes sense. */
export function readDays(saved: unknown): Day[] {
  if (!Array.isArray(saved)) return []
  return saved.flatMap((d): Day[] => {
    if (!d || typeof d.id !== 'string' || typeof d.name !== 'string' || !Array.isArray(d.items)) return []
    const items = (d.items as PlanItem[]).flatMap((i): PlanItem[] => {
      const e = exerciseById.get(i?.exerciseId)
      if (!e || ![i.sets, i.reps, i.rest].every(Number.isFinite)) return []
      return [{ exerciseId: e.id, sets: clampSets(i.sets), reps: clampReps(e, i.reps), rest: clamp(i.rest, [0, 300]) }]
    })
    return [{ id: d.id, name: d.name, items }]
  })
}

/* ---------- Load ---------- */

/** A set of ten reps, or thirty seconds, counts as one. Longer sets add load, but less and less. */
function effort(e: Exercise, reps: number) {
  const size = reps / (e.timed ? 30 : 10)
  return Math.min(1.5, Math.max(0.35, Math.sqrt(size)))
}

/** Helping muscles are further from their limit than the ones an exercise is for. */
const HELPER = 0.7

export const itemLoad = (item: PlanItem, muscleId: string): number => {
  const e = exerciseById.get(item.exerciseId)!
  const target = e.targets.find((t) => t.muscleId === muscleId)
  if (!target) return 0
  return item.sets * effort(e, item.reps) * (target.score / 100) * (target.role === 'primary' ? 1 : HELPER)
}

/** The most a muscle can do in one short exercise. Keeps a single set from showing as a heavy day. */
const FULL_LOAD = 3

export const LEVELS = ['None', 'Minimal', 'Light', 'Moderate', 'High', 'Most'] as const
export type Level = (typeof LEVELS)[number]

export interface MuscleLoad {
  id: string
  /** Ten-rep sets this muscle got, each weighted by how hard the exercise works it. */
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

export function itemSeconds(item: PlanItem): number {
  const e = exerciseById.get(item.exerciseId)!
  const rep = e.timed ? 1 : (FAST[e.id] ?? motions[e.demo]?.seconds ?? REP)
  const work = item.reps * rep * (e.perSide ? 2 : 1)
  return SET_UP + item.sets * work + (item.sets - 1) * item.rest
}

/** How long a day takes, with a warm-up. */
export const daySeconds = (items: PlanItem[]): number => (items.length ? WARM_UP + items.reduce((sum, i) => sum + itemSeconds(i), 0) : 0)

export function minutes(seconds: number): string {
  const total = Math.round(seconds / 60)
  if (total < 60) return `${total} min`
  const [h, m] = [Math.floor(total / 60), total % 60]
  return m ? `${h} h ${m} min` : `${h} h`
}

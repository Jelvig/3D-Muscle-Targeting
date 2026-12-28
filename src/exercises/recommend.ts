import { DIFFICULTIES, type Difficulty, type EquipmentId, type Exercise, type Target } from '../data/types'

/** Below this score an exercise touches the muscle but is not worth recommending for it. */
export const MIN_SCORE = 40
const LIMIT = 3

export interface Pick {
  exercise: Exercise
  target: Target
  /** The gear set to show in the demo: one the user owns, or bodyweight for a fallback. */
  gear: EquipmentId[]
}

export interface Recommendation {
  /** Best first within a level. The chosen level comes first, then easier ones. */
  picks: Pick[]
  /** True when nothing matched the user's equipment and these are bodyweight alternatives. */
  isFallback: boolean
  /** The best exercise the user is missing gear for, when it would beat their current top pick. */
  upgrade?: Pick
}

const rankOf = (level: Difficulty) => DIFFICULTIES.indexOf(level)

/**
 * Exercises at the chosen level, then the next lower one, and so on. Harder ones only appear
 * when there is nothing at or below the level, starting with the easiest of them.
 */
function rank(muscleId: string, level: Difficulty, exercises: Exercise[], gearFor: (e: Exercise) => EquipmentId[] | undefined): Pick[] {
  const picks: Pick[] = []
  for (const exercise of exercises) {
    const target = exercise.targets.find((t) => t.muscleId === muscleId)
    const gear = gearFor(exercise)
    if (target && gear && target.score >= MIN_SCORE) picks.push({ exercise, target, gear })
  }
  const chosen = rankOf(level)
  const levelOf = (p: Pick) => rankOf(p.exercise.difficulty)
  const within = picks.filter((p) => levelOf(p) <= chosen)
  const byScore = (a: Pick, b: Pick) => b.target.score - a.target.score
  if (within.length) return within.sort((a, b) => levelOf(b) - levelOf(a) || byScore(a, b))
  return picks.sort((a, b) => levelOf(a) - levelOf(b) || byScore(a, b))
}

export function recommend(muscleId: string, owned: ReadonlySet<EquipmentId>, level: Difficulty, exercises: Exercise[]): Recommendation {
  const matches = rank(muscleId, level, exercises, (e) => ownedSet(e, owned))
  if (matches.length === 0) {
    const bodyweight = rank(muscleId, level, exercises, (e) => ownedSet(e, new Set(['bodyweight'])))
    return { picks: bodyweight.slice(0, LIMIT), isFallback: true }
  }

  const best = rank(muscleId, level, exercises, (e) => ownedSet(e, owned) ?? e.equipment[0])[0]!
  const top = matches[0]!
  const beats = best.exercise.difficulty !== top.exercise.difficulty || best.target.score > top.target.score
  return {
    picks: matches.slice(0, LIMIT),
    isFallback: false,
    upgrade: beats ? best : undefined,
  }
}

/** The first set of gear for this exercise that the user owns all of. */
export const ownedSet = (e: Exercise, owned: ReadonlySet<EquipmentId>) => e.equipment.find((set) => set.every((id) => owned.has(id)))

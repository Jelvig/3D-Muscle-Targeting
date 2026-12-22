import type { EquipmentId, Exercise, Target } from '../data/types'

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
  picks: Pick[]
  /** True when nothing matched the user's equipment and these are bodyweight alternatives. */
  isFallback: boolean
  /** The best exercise the user is missing gear for, when it would beat their current top pick. */
  upgrade?: Pick
}

function rank(muscleId: string, exercises: Exercise[], gearFor: (e: Exercise) => EquipmentId[] | undefined): Pick[] {
  const picks: Pick[] = []
  for (const exercise of exercises) {
    const target = exercise.targets.find((t) => t.muscleId === muscleId)
    const gear = gearFor(exercise)
    if (target && gear && target.score >= MIN_SCORE) picks.push({ exercise, target, gear })
  }
  return picks.sort((a, b) => b.target.score - a.target.score)
}

export function recommend(muscleId: string, owned: ReadonlySet<EquipmentId>, exercises: Exercise[]): Recommendation {
  const matches = rank(muscleId, exercises, (e) => e.equipment.find((set) => set.every((id) => owned.has(id))))
  const best = rank(muscleId, exercises, (e) => e.equipment[0])[0]

  if (matches.length === 0) {
    const bodyweight = rank(muscleId, exercises, (e) =>
      e.equipment.find((set) => set.every((id) => id === 'bodyweight')),
    )
    return { picks: bodyweight.slice(0, LIMIT), isFallback: true }
  }

  const top = matches[0]!
  return {
    picks: matches.slice(0, LIMIT),
    isFallback: false,
    upgrade: best && best.target.score > top.target.score ? best : undefined,
  }
}

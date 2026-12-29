import { DIFFICULTIES, exercises, muscleById, topTarget, type Difficulty, type EquipmentId, type Exercise } from '../data'
import { MIN_SCORE, ownedSet } from '../exercises/recommend'

export interface Part {
  id: string
  label: string
  muscles: string[]
}

/** Body parts the way people split a week, top to bottom. Every muscle and tendon is in one of them. */
export const PARTS: Part[] = [
  { id: 'chest', label: 'Chest', muscles: ['pectoralis_major'] },
  { id: 'back', label: 'Back', muscles: ['latissimus_dorsi', 'rhomboids', 'trapezius'] },
  { id: 'shoulders', label: 'Shoulders', muscles: ['anterior_deltoid', 'lateral_deltoid', 'posterior_deltoid', 'rotator_cuff'] },
  { id: 'biceps', label: 'Biceps', muscles: ['biceps_brachii'] },
  { id: 'triceps', label: 'Triceps', muscles: ['triceps_brachii'] },
  { id: 'forearms', label: 'Forearms', muscles: ['forearms'] },
  { id: 'core', label: 'Core', muscles: ['rectus_abdominis', 'obliques'] },
  { id: 'lower_back', label: 'Lower back', muscles: ['erector_spinae'] },
  { id: 'glutes', label: 'Glutes', muscles: ['glutes'] },
  { id: 'quads', label: 'Quads', muscles: ['quadriceps'] },
  { id: 'hamstrings', label: 'Hamstrings', muscles: ['hamstrings'] },
  { id: 'inner_thighs', label: 'Inner thighs', muscles: ['adductors'] },
  { id: 'hip_flexors', label: 'Hip flexors', muscles: ['hip_flexors'] },
  { id: 'calves', label: 'Calves', muscles: ['calves'] },
  { id: 'shins', label: 'Shins', muscles: ['tibialis_anterior'] },
  { id: 'tendons', label: 'Tendons', muscles: ['achilles_tendon', 'patellar_tendon', 'quadriceps_tendon', 'rotator_cuff_tendons', 'biceps_tendon'] },
]

export const partById = new Map(PARTS.map((p) => [p.id, p]))
export const partOf = (muscleId: string) => PARTS.find((p) => p.muscles.includes(muscleId))!

/** How well an exercise trains a part, or 0 when it only helps. Tendons rarely lead, so any real load counts. */
function fit(e: Exercise, part: Part): number {
  const top = topTarget(e)
  return Math.max(
    0,
    ...e.targets
      .filter((t) => part.muscles.includes(t.muscleId) && (t.muscleId === top || (t.score >= MIN_SCORE && (t.role === 'primary' || muscleById.get(t.muscleId)!.type === 'tendon'))))
      .map((t) => t.score),
  )
}

const BIG_LIFT = 20

/** Exercises for a part with this gear: the ones up to the person's level first, then harder ones. Best first, with a lead for big lifts that train the part directly. */
export function exercisesFor(part: Part, owned: ReadonlySet<EquipmentId>, level: Difficulty): Exercise[] {
  const rank = (e: Exercise) => DIFFICULTIES.indexOf(e.difficulty)
  const over = (e: Exercise) => Math.max(0, rank(e) - DIFFICULTIES.indexOf(level))
  const worth = (e: Exercise) => fit(e, part) + (e.compound ? BIG_LIFT : 0)
  return exercises
    .filter((e) => fit(e, part) > 0 && ownedSet(e, owned))
    .sort((a, b) => over(a) - over(b) || worth(b) - worth(a) || a.name.localeCompare(b.name))
}

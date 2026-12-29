import exercisesJson from './exercises.json'
import musclesJson from './muscles.json'
import sourcesJson from './sources.json'
import type { EquipmentId, Exercise, Muscle, Source } from './types'

export * from './types'

export const muscles = musclesJson as Muscle[]
export const exercises = exercisesJson as Exercise[]
export const sources = sourcesJson as Record<string, Source>

export const muscleById = new Map(muscles.map((m) => [m.id, m]))

export const exerciseById = new Map(exercises.map((e) => [e.id, e]))

/** Muscles and tendons that are easiest to see from behind. */
export const BACK_SIDE = new Set([
  'posterior_deltoid', 'triceps_brachii', 'trapezius', 'latissimus_dorsi', 'rhomboids', 'rotator_cuff',
  'rotator_cuff_tendons', 'erector_spinae', 'glutes', 'hamstrings', 'calves', 'achilles_tendon',
])
export const sideOf = (muscleId: string) => (BACK_SIDE.has(muscleId) ? 'back' : 'front')

/** The muscle an exercise trains hardest. */
export const topTarget = (e: Exercise) =>
  e.targets.reduce((a, b) => (b.role === 'primary' && (a.role !== 'primary' || b.score > a.score) ? b : a)).muscleId

export const equipmentLabels: Record<EquipmentId, string> = {
  bodyweight: 'Bodyweight',
  dumbbells: 'Dumbbells',
  kettlebells: 'Kettlebells',
  barbells: 'Barbells',
  resistance_bands: 'Bands',
  cables: 'Cables',
  machines: 'Machines',
  pull_up_bar: 'Pull-up bar',
  dip_bar: 'Dip bar',
}

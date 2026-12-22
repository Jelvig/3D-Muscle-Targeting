import exercisesJson from './exercises.json'
import musclesJson from './muscles.json'
import sourcesJson from './sources.json'
import type { EquipmentId, Exercise, Muscle, Source } from './types'

export * from './types'

export const muscles = musclesJson as Muscle[]
export const exercises = exercisesJson as Exercise[]
export const sources = sourcesJson as Record<string, Source>

export const muscleById = new Map(muscles.map((m) => [m.id, m]))

export const equipmentLabels: Record<EquipmentId, string> = {
  bodyweight: 'Bodyweight',
  dumbbells: 'Dumbbells',
  kettlebells: 'Kettlebells',
  barbells: 'Barbells',
  resistance_bands: 'Bands',
  pull_up_bar: 'Pull-up bar',
  dip_bar: 'Dip bar',
}

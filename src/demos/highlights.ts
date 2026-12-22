import type { Exercise } from '../data/types'
import { muscleById } from '../data'
import type { Highlights } from './DemoFigure'

/** Full strength for primary muscles and the selected one, softer for the rest. */
export function highlightsFor(exercise: Exercise, selectedId?: string): Highlights {
  const out: Highlights = {}
  for (const t of exercise.targets) {
    const isTendon = muscleById.get(t.muscleId)?.type === 'tendon'
    if (t.muscleId === selectedId) out[t.muscleId] = 1
    else if (isTendon) continue
    else if (t.role === 'primary') out[t.muscleId] = 1
    else if (t.score >= 40) out[t.muscleId] = 0.42
  }
  return out
}

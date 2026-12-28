import { muscleById, type Exercise, type Target } from '../data'
import { COLORS } from '../lib/colors'

export type Role = 'primary' | 'secondary' | 'tendon'

export const roleOf = (t: Target): Role => (muscleById.get(t.muscleId)?.type === 'tendon' ? 'tendon' : t.role)

/** What an exercise works in one role, hardest worked first. */
export const targetsFor = (e: Exercise, role: Role) => e.targets.filter((t) => roleOf(t) === role).sort((a, b) => b.score - a.score)

/** Colour for each muscle and tendon, keyed by id. Anything missing stays grey. */
export type Highlights = Record<string, string>

/** Everything an exercise works. `soloId` lights one muscle alone. A picked tendon turns yellow. */
export function highlightsFor(exercise: Exercise, soloId?: string | null, pickedId = soloId): Highlights {
  const out: Highlights = {}
  for (const t of exercise.targets) {
    if (soloId && t.muscleId !== soloId) continue
    const role = roleOf(t)
    out[t.muscleId] = role === 'tendon' && t.muscleId === pickedId ? COLORS.tendonPicked : COLORS[role]
  }
  return out
}

export const EQUIPMENT_IDS = [
  'bodyweight',
  'dumbbells',
  'kettlebells',
  'barbells',
  'resistance_bands',
  'cables',
  'machines',
  'pull_up_bar',
  'dip_bar',
] as const

export type EquipmentId = (typeof EQUIPMENT_IDS)[number]

/** Easiest first. */
export const DIFFICULTIES = ['Beginner', 'Intermediate', 'Expert'] as const

export type Difficulty = (typeof DIFFICULTIES)[number]

export interface Muscle {
  id: string
  commonName: string
  anatomicalName: string
  type: 'muscle' | 'tendon'
  group: string
  description: string
}

export interface Source {
  label: string
  title: string
  url: string
}

export interface Target {
  muscleId: string
  role: 'primary' | 'secondary'
  /** 0 to 100, comparable only with other exercises for the same muscle. */
  score: number
  /** Present only when a published source measured this exercise for this muscle. */
  evidence?: { source: string; finding: string }
}

export interface Exercise {
  id: string
  name: string
  /** Alternative sets of gear. The exercise is available when the user owns everything in any one set. */
  equipment: EquipmentId[][]
  difficulty: Difficulty
  /** Key into the demo motion library. */
  demo: string
  targets: Target[]
  /** Works two or more joints under load, such as a squat, row or clean. */
  compound?: boolean
  /** Worked one side at a time, so a set takes both sides. */
  perSide?: boolean
  /** Held or carried for a time, and planned in seconds. */
  timed?: boolean
  instructions: string[]
  breathing: string
  mistakes: string[]
  /** Anything needed beyond the equipment filter, such as a bench. */
  setup?: string
}

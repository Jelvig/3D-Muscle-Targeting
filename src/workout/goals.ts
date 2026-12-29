import type { Exercise } from '../data'

export const GOALS = ['strength', 'hypertrophy', 'fit'] as const
export type Goal = (typeof GOALS)[number]

interface GoalInfo {
  label: string
  /** What the button says under its name. */
  hint: string
  /** How heavy to go, in one sentence. */
  weight: string
  reps: Amount
  seconds: Amount
  /** Seconds of rest after big lifts and after everything else. */
  rest: { compound: number; other: number }
}

export interface Amount {
  text: string
  /** One number for the time estimate. */
  typical: number
}

/**
 * Rep ranges are the ones asked for: low for strength, 8 to 12 for hypertrophy and 12 or more to get
 * fit. Strength uses the heavy end that the ACSM position stand on progression points to (1 to 6),
 * without its maximal singles and doubles. Rests follow it too, shortened a little for strength.
 * https://pubmed.ncbi.nlm.nih.gov/19204579/
 */
export const goals: Record<Goal, GoalInfo> = {
  strength: {
    label: 'Strength',
    hint: '3 to 6 reps, heavy',
    weight: 'Go heavy. Pick a weight you could lift one or two more times at most.',
    reps: { text: '3 to 6', typical: 5 },
    seconds: { text: '15 to 30', typical: 25 },
    rest: { compound: 180, other: 120 },
  },
  hypertrophy: {
    label: 'Hypertrophy',
    hint: '8 to 12 reps, builds muscle',
    weight: 'Pick a weight that makes the last two reps hard.',
    reps: { text: '8 to 12', typical: 10 },
    seconds: { text: '30 to 45', typical: 40 },
    rest: { compound: 120, other: 60 },
  },
  fit: {
    label: 'Get fit',
    hint: '12 or more reps, lighter',
    weight: 'Go lighter and keep moving. Stop when your form slips.',
    reps: { text: '12 or more', typical: 15 },
    seconds: { text: '45 to 60', typical: 50 },
    rest: { compound: 60, other: 30 },
  },
}

/** Fast barbell lifts stay low whatever the goal, because tired reps go wrong with a bar overhead. */
const TECHNICAL = new Set(['barbell_power_clean', 'barbell_hang_clean', 'barbell_squat_clean', 'barbell_clean_and_jerk', 'barbell_power_snatch'])
const FEW: Amount = { text: '3 to 5', typical: 4 }

export const amountFor = (e: Exercise, goal: Goal): Amount => (e.timed ? goals[goal].seconds : TECHNICAL.has(e.id) ? FEW : goals[goal].reps)

/** "8 to 12 reps per side" */
export const amountText = (e: Exercise, goal: Goal) => `${amountFor(e, goal).text} ${e.timed ? 'seconds' : 'reps'}${e.perSide ? ' per side' : ''}`

const loadable = (e: Exercise) => e.equipment.some((set) => set.some((g) => g !== 'bodyweight' && g !== 'pull_up_bar' && g !== 'dip_bar'))

export function weightText(e: Exercise, goal: Goal): string {
  if (TECHNICAL.has(e.id)) return 'Reps stay low for this lift whatever the goal, so every one is fast and clean.'
  if (e.timed && goal !== 'fit') return loadable(e) ? 'Go heavy enough that the last few seconds are hard.' : 'Add weight or pick a harder version if the last few seconds feel easy.'
  if (goal === 'strength' && !loadable(e)) return 'Add weight, slow it down or pick a harder version, so the last rep is tough.'
  if (goal === 'hypertrophy' && !loadable(e)) return 'Slow it down or pick a harder version if the last two reps feel easy.'
  return goals[goal].weight
}

export const restFor = (e: Exercise, goal: Goal) => goals[goal].rest[e.compound ? 'compound' : 'other']

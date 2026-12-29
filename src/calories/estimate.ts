export type Sex = 'male' | 'female'

export const AIMS = ['lose', 'maintain', 'gain'] as const
export type Aim = (typeof AIMS)[number]
export const aims: Record<Aim, { label: string; hint: string; factor: number }> = {
  lose: { label: 'Lose weight', hint: '15% fewer calories', factor: 0.85 },
  maintain: { label: 'Maintain', hint: 'Stay where you are', factor: 1 },
  gain: { label: 'Gain weight', hint: '15% more calories', factor: 1.15 },
}

/** The usual multipliers on calories burned at rest. */
export const ACTIVITIES = ['little', 'light', 'moderate', 'very'] as const
export type Activity = (typeof ACTIVITIES)[number]
export const activities: Record<Activity, { label: string; hint: string; factor: number }> = {
  little: { label: 'Little', hint: 'Mostly sitting', factor: 1.2 },
  light: { label: 'Light', hint: '1 to 3 workouts a week', factor: 1.375 },
  moderate: { label: 'Moderate', hint: '3 to 5 workouts a week', factor: 1.55 },
  very: { label: 'Very active', hint: '6 or 7 hard workouts a week', factor: 1.725 },
}

/** What we assume about someone who does not say. */
export const TYPICAL = { age: 35, activity: 'light' } as const

export interface Person {
  sex: Sex
  heightCm: number
  weightKg: number
  aim: Aim
  age?: number
  activity?: Activity
}

export const LB = 0.45359237
export const INCH = 2.54
/** Adults only: the formula was made from people aged 19 to 78. */
export const LIMITS = { heightCm: [120, 230], weightKg: [30, 320], age: [18, 100] } as const
export const within = (n: number, [min, max]: readonly [number, number]) => Number.isFinite(n) && n >= min && n <= max

export interface Range {
  low: number
  high: number
  /** Halfway, for one number to aim at. */
  middle: number
}

export interface Estimate {
  maintain: number
  /** Calories a day for the goal. */
  calories: number
  /** Grams a day. */
  protein: Range
  fat: Range
  carbs: Range
  /** The goal was to lose weight, but the person is already underweight. */
  heldAtMaintain: boolean
  /** Fewer calories than most adults should eat without advice. */
  low: boolean
  /** So heavy for their height that the low end of the protein range is plenty. */
  proteinLowEnd: boolean
}

const PROTEIN_PER_LB = { low: 0.8, high: 1.2 }
const FAT_SHARE = { low: 0.3, high: 1 / 3 }

const range = (low: number, high: number): Range => ({ low: Math.round(low), high: Math.round(high), middle: Math.round((low + high) / 2) })
const tens = (n: number) => Math.round(n / 10) * 10

/** Calories at rest, by Mifflin and St Jeor, 1990. https://pubmed.ncbi.nlm.nih.gov/2305711/ */
export const atRest = ({ sex, heightCm, weightKg, age = TYPICAL.age }: Person) => 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161)

export function estimate(p: Person): Estimate {
  const bmi = p.weightKg / (p.heightCm / 100) ** 2
  const heldAtMaintain = p.aim === 'lose' && bmi < 18.5
  const maintain = atRest(p) * activities[p.activity ?? TYPICAL.activity].factor
  const calories = tens(maintain * (heldAtMaintain ? 1 : aims[p.aim].factor))
  const pounds = p.weightKg / LB
  const protein = range(pounds * PROTEIN_PER_LB.low, pounds * PROTEIN_PER_LB.high)
  const fat = range((calories * FAT_SHARE.low) / 9, (calories * FAT_SHARE.high) / 9)
  // Carbs take what is left, so they are lowest when protein and fat are highest.
  const left = (proteinG: number, fatShare: number) => Math.max(0, calories * (1 - fatShare) - proteinG * 4) / 4
  const carbs = {
    low: Math.round(left(pounds * PROTEIN_PER_LB.high, FAT_SHARE.high)),
    high: Math.round(left(pounds * PROTEIN_PER_LB.low, FAT_SHARE.low)),
    middle: Math.round(left(pounds * ((PROTEIN_PER_LB.low + PROTEIN_PER_LB.high) / 2), (FAT_SHARE.low + FAT_SHARE.high) / 2)),
  }
  return {
    maintain: tens(maintain),
    calories,
    protein,
    fat,
    carbs,
    heldAtMaintain,
    low: calories < (p.sex === 'male' ? 1500 : 1200),
    proteinLowEnd: bmi >= 30,
  }
}

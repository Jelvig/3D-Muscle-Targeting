import { describe, expect, it } from 'vitest'
import { atRest, estimate, INCH, LB, type Person } from './estimate'

const man: Person = { sex: 'male', heightCm: 70 * INCH, weightKg: 180 * LB, aim: 'maintain' }
const woman: Person = { sex: 'female', heightCm: 65 * INCH, weightKg: 140 * LB, aim: 'maintain' }

describe('calories', () => {
  it('follows the published equation', () => {
    expect(atRest({ sex: 'male', heightCm: 180, weightKg: 80, age: 30, aim: 'maintain' })).toBe(800 + 1125 - 150 + 5)
    expect(atRest({ sex: 'female', heightCm: 165, weightKg: 60, age: 30, aim: 'maintain' })).toBe(600 + 1031.25 - 150 - 161)
  })

  it('takes 15% off to lose and adds 15% to gain', () => {
    const { calories } = estimate(man)
    expect(estimate({ ...man, aim: 'lose' }).calories / calories).toBeCloseTo(0.85, 2)
    expect(estimate({ ...man, aim: 'gain' }).calories / calories).toBeCloseTo(1.15, 2)
    expect(estimate({ ...man, aim: 'gain' }).maintain).toBe(calories)
  })

  it('assumes a typical age and activity until told', () => {
    expect(estimate(man)).toEqual(estimate({ ...man, age: 35, activity: 'light' }))
    expect(estimate({ ...man, activity: 'very' }).calories).toBeGreaterThan(estimate(man).calories)
    expect(estimate({ ...man, age: 60 }).calories).toBeLessThan(estimate(man).calories)
  })

  it('gives 0.8 to 1.2 g of protein a pound and 30% to a third of calories as fat', () => {
    const e = estimate(man)
    expect(e.protein).toEqual({ low: 144, high: 216, middle: 180 })
    expect((e.fat.low * 9) / e.calories).toBeCloseTo(0.3, 2)
    expect((e.fat.high * 9) / e.calories).toBeCloseTo(1 / 3, 2)
  })

  it('fills the rest with carbs, so the parts add up', () => {
    for (const p of [man, woman, { ...man, aim: 'lose' as const }, { ...woman, aim: 'gain' as const }]) {
      const { calories, protein, fat, carbs } = estimate(p)
      for (const [a, b, c] of [[protein.middle, fat.middle, carbs.middle], [protein.high, fat.high, carbs.low], [protein.low, fat.low, carbs.high]]) {
        expect(Math.abs(a! * 4 + b! * 9 + c! * 4 - calories)).toBeLessThan(10)
      }
    }
  })

  it('does not cut calories for someone underweight, and flags very low numbers', () => {
    const thin = estimate({ ...woman, weightKg: 45, aim: 'lose' })
    expect(thin).toMatchObject({ heldAtMaintain: true, calories: thin.maintain })
    expect(estimate({ ...woman, heightCm: 150, weightKg: 50, age: 70, activity: 'little', aim: 'lose' }).low).toBe(true)
    expect(estimate(man)).toMatchObject({ heldAtMaintain: false, low: false, proteinLowEnd: false })
  })

  it('never goes below zero carbs', () => {
    expect(estimate({ ...woman, heightCm: 150, weightKg: 300, age: 80, activity: 'little', aim: 'lose' }).carbs.low).toBeGreaterThanOrEqual(0)
  })
})

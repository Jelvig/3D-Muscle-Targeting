import { describe, expect, it } from 'vitest'
import { exerciseById, exercises } from '../data'
import { LEVEL_COLORS } from './heat'
import { daySeconds, itemSeconds, levelOf, loadsFor, minutes, newItem, readDays, sourcesOf, type PlanItem } from './plan'

const item = (exerciseId: string, sets = 3, reps = 10, rest = 60): PlanItem => ({ exerciseId, sets, reps, rest })
const of = (items: PlanItem[], id: string) => loadsFor(items).find((l) => l.id === id)!

describe('workout load', () => {
  it('puts most load on what the exercises train and none on the rest', () => {
    const plan = [item('barbell_bench_press'), item('barbell_curl')]
    expect(of(plan, 'pectoralis_major').level).toBe('Most')
    expect(of(plan, 'calves')).toMatchObject({ load: 0, share: 0, level: 'None' })
    expect(of(plan, 'triceps_brachii').load).toBeLessThan(of(plan, 'pectoralis_major').load)
  })

  it('grows with sets and reps, and adds up across exercises', () => {
    const chest = (items: PlanItem[]) => of(items, 'pectoralis_major').load
    expect(chest([item('push_up', 4)])).toBeGreaterThan(chest([item('push_up', 3)]))
    expect(chest([item('push_up', 3, 15)])).toBeGreaterThan(chest([item('push_up', 3, 10)]))
    expect(chest([item('push_up'), item('barbell_bench_press')])).toBeCloseTo(chest([item('push_up')]) + chest([item('barbell_bench_press')]))
  })

  it('does not show one light set as a heavy day', () => {
    expect(of([item('barbell_bench_press', 1)], 'pectoralis_major').level).toBe('Light')
  })

  it('names the exercises behind a load, hardest first', () => {
    expect(sourcesOf([item('barbell_curl'), item('barbell_bench_press'), item('push_up', 1)], 'pectoralis_major').map((s) => s.name)).toEqual(['Barbell Bench Press', 'Push-Up'])
  })

  it('gives each level and colour in order', () => {
    expect([0, 0.01, 0.2, 0.21, 0.5, 0.8, 1].map(levelOf)).toEqual(['None', 'Minimal', 'Minimal', 'Light', 'Moderate', 'High', 'Most'])
    expect(new Set(Object.values(LEVEL_COLORS)).size).toBe(6)
  })
})

describe('workout time', () => {
  it('counts reps, rest between sets, both sides and a warm-up', () => {
    // 45 s to set up, 3 sets of 10 reps at 3.2 s, and 2 rests.
    expect(itemSeconds(item('barbell_curl'))).toBeCloseTo(45 + 96 + 120)
    expect(itemSeconds(item('plank', 2, 30, 30))).toBe(45 + 60 + 30)
    expect(itemSeconds(item('concentration_curl', 1))).toBeCloseTo(45 + 64)
    expect(daySeconds([item('barbell_curl')])).toBeCloseTo(300 + 261)
    expect(daySeconds([])).toBe(0)
  })

  it('reads well', () => {
    expect([1500, 3600, 4500].map(minutes)).toEqual(['25 min', '1 h', '1 h 15 min'])
  })

  it('gives every exercise a believable default', () => {
    for (const e of exercises) {
      const m = itemSeconds(newItem(e)) / 60
      expect(m, e.id).toBeGreaterThan(2)
      expect(m, e.id).toBeLessThan(11)
    }
  })
})

describe('saved plans', () => {
  it('survives bad data', () => {
    expect(readDays(null)).toEqual([])
    expect(readDays([{ id: 'a', name: 'Legs', items: [item('back_squat', 500, 5), item('gone'), null] }, 7])).toEqual([{ id: 'a', name: 'Legs', items: [item('back_squat', 20, 5)] }])
    expect(exerciseById.has('gone')).toBe(false)
  })
})

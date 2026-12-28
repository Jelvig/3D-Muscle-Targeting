import { describe, expect, it } from 'vitest'
import { exercises } from '../data'
import { LEVEL_COLORS } from './heat'
import { blockNames, blockSeconds, daySeconds, itemsOf, joinNext, levelOf, loadsFor, minutes, move, newBlock, readDays, sourcesOf, splitBlock, type Block, type Day, type PlanItem } from './plan'

const item = (exerciseId: string, sets = 3, reps = 10): PlanItem => ({ exerciseId, sets, reps })
const block = (ids: string[], sets = 3, reps = 10, rest = 60): Block => ({ id: ids.join('+'), steps: ids.map((exerciseId) => ({ exerciseId, reps })), sets, rest })
const day = (...blocks: Block[]): Day => ({ id: 'd', name: 'Day 1', blocks })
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
    expect(blockSeconds(block(['barbell_curl']))).toBeCloseTo(45 + 96 + 120)
    expect(blockSeconds(block(['plank'], 2, 30, 30))).toBe(45 + 60 + 30)
    expect(blockSeconds(block(['concentration_curl'], 1))).toBeCloseTo(45 + 64)
    expect(daySeconds(day(block(['barbell_curl'])))).toBeCloseTo(300 + 261)
    expect(daySeconds(day())).toBe(0)
  })

  it('reads well', () => {
    expect([1500, 3600, 4500].map(minutes)).toEqual(['25 min', '1 h', '1 h 15 min'])
  })

  it('gives every exercise a believable default', () => {
    for (const e of exercises) {
      const m = blockSeconds(newBlock(e)) / 60
      expect(m, e.id).toBeGreaterThan(2)
      expect(m, e.id).toBeLessThan(11)
    }
  })
})

describe('blocks', () => {
  const curl = block(['barbell_curl'], 3, 10, 60)
  const press = block(['barbell_bench_press'], 4, 8, 120)
  const plank = block(['plank'], 2, 30, 30)

  it('joins neighbours, keeping the first one’s rounds and the longer rest', () => {
    const [joined, rest] = joinNext([curl, press, plank], curl.id)
    expect(joined).toMatchObject({ id: curl.id, sets: 3, rest: 120, steps: [...curl.steps, ...press.steps] })
    expect(rest).toBe(plank)
    expect(joinNext([curl], curl.id)).toEqual([curl])
  })

  it('splits back into exercises with their own ids', () => {
    const parts = splitBlock(joinNext([curl, press], curl.id), curl.id)
    expect(parts.map((b) => b.steps)).toEqual([curl.steps, press.steps])
    expect(new Set(parts.map((b) => b.id)).size).toBe(2)
  })

  it('gives every exercise in a block its rounds', () => {
    expect(itemsOf(day(block(['barbell_curl', 'plank'], 4), press)).map((i) => i.sets)).toEqual([4, 4, 4])
  })

  it('takes less time together than apart, since the rest is shared', () => {
    const apart = [block(['barbell_curl']), block(['push_up'])]
    // Two set-ups, 3 rounds of two sets with a 10 s change, and 2 rests.
    expect(blockSeconds(block(['barbell_curl', 'push_up']))).toBeCloseTo(90 + 3 * (32 + 32 + 10) + 120)
    expect(blockSeconds(block(['barbell_curl', 'push_up']))).toBeLessThan(apart.reduce((n, b) => n + blockSeconds(b), 0))
  })

  it('numbers only real blocks, and moves within the ends', () => {
    expect([...blockNames(day(curl, block(['push_up', 'plank']), press, block(['pull_up', 'chin_up']))).values()]).toEqual(['Block 1', 'Block 2'])
    expect(move([1, 2, 3], 0, 1)).toEqual([2, 1, 3])
    expect(move([1, 2, 3], 0, -1)).toEqual([1, 2, 3])
  })
})

describe('saved plans', () => {
  it('survives bad data', () => {
    expect(readDays(null)).toEqual([])
    const saved = day(block(['back_squat', 'gone'], 500, 5), block(['gone']), block(['back_squat']))
    expect(readDays([{ ...saved, blocks: [...saved.blocks, null] }, 7])).toEqual([day({ ...saved.blocks[0]!, sets: 20, steps: [{ exerciseId: 'back_squat', reps: 5 }] })])
  })

  it('opens plans saved before there were blocks', () => {
    const [old] = readDays([{ id: 'a', name: 'Legs', items: [{ exerciseId: 'back_squat', sets: 4, reps: 5, rest: 120 }, { exerciseId: 'plank', sets: 2, reps: 30, rest: 30 }, null] }])
    expect(old!.blocks).toMatchObject([{ sets: 4, rest: 120, steps: [{ exerciseId: 'back_squat', reps: 5 }] }, { sets: 2, rest: 30, steps: [{ exerciseId: 'plank', reps: 30 }] }])
  })
})

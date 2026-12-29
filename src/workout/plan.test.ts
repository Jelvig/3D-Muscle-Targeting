import { describe, expect, it } from 'vitest'
import { EQUIPMENT_IDS, exerciseById, exercises, muscles } from '../data'
import { amountText, GOALS, weightText } from './goals'
import { LEVEL_COLORS } from './heat'
import { exercisesFor, partOf, PARTS } from './parts'
import { blockNames, blockSeconds, daySeconds, itemsOf, joinNext, levelOf, loadsFor, minutes, mostlyWorks, move, newBlock, readDays, restOf, sourcesOf, splitBlock, type Block, type Day, type PlanItem } from './plan'

const item = (exerciseId: string, sets = 3): PlanItem => ({ exerciseId, sets })
const block = (ids: string[], sets = 3, rest?: number): Block => ({ id: ids.join('+'), steps: ids.map((exerciseId) => ({ exerciseId })), sets, ...(rest !== undefined && { rest }) })
const day = (...blocks: Block[]): Day => ({ id: 'd', name: 'Day 1', blocks })
const of = (items: PlanItem[], id: string) => loadsFor(items).find((l) => l.id === id)!

describe('workout load', () => {
  it('puts most load on what the exercises train and none on the rest', () => {
    const plan = [item('barbell_bench_press'), item('barbell_curl')]
    expect(of(plan, 'pectoralis_major').level).toBe('Most')
    expect(of(plan, 'calves')).toMatchObject({ load: 0, share: 0, level: 'None' })
    expect(of(plan, 'triceps_brachii').load).toBeLessThan(of(plan, 'pectoralis_major').load)
  })

  it('grows with sets, and adds up across exercises', () => {
    const chest = (items: PlanItem[]) => of(items, 'pectoralis_major').load
    expect(chest([item('push_up', 4)])).toBeGreaterThan(chest([item('push_up', 3)]))
    expect(chest([item('push_up'), item('barbell_bench_press')])).toBeCloseTo(chest([item('push_up')]) + chest([item('barbell_bench_press')]))
  })

  it('does not show one light set as a heavy day', () => {
    expect(of([item('barbell_bench_press', 1)], 'pectoralis_major').level).toBe('Light')
  })

  it('says what a day mostly works', () => {
    expect(mostlyWorks([item('barbell_bench_press', 4), item('barbell_curl', 2)], 1)).toBe('chest')
    expect(mostlyWorks([item('barbell_bench_press')], 2)).toMatch(/^chest and /)
    expect(mostlyWorks([])).toBe('')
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
    // 45 s to set up, 3 sets of about 10 reps at 3.2 s, and 2 rests.
    expect(blockSeconds(block(['barbell_curl'], 3, 60), 'hypertrophy')).toBeCloseTo(45 + 96 + 120)
    expect(blockSeconds(block(['plank'], 2, 30), 'hypertrophy')).toBe(45 + 80 + 30)
    expect(blockSeconds(block(['concentration_curl'], 1), 'hypertrophy')).toBeCloseTo(45 + 64)
    expect(daySeconds(day(block(['barbell_curl'], 3, 60)), 'hypertrophy')).toBeCloseTo(300 + 261)
    expect(daySeconds(day(), 'fit')).toBe(0)
  })

  it('reads well', () => {
    expect([1500, 3600, 4500].map(minutes)).toEqual(['25 min', '1 h', '1 h 15 min'])
  })

  it('gives every exercise a believable default', () => {
    for (const goal of GOALS) for (const e of exercises) {
      const m = blockSeconds(newBlock(e.id), goal) / 60
      expect(m, `${e.id} ${goal}`).toBeGreaterThan(2)
      expect(m, `${e.id} ${goal}`).toBeLessThan(15)
    }
  })
})

describe('blocks', () => {
  const curl = block(['barbell_curl'], 3, 60)
  const press = block(['barbell_bench_press'], 4, 120)
  const plank = block(['plank'], 2, 30)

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
    const together = blockSeconds(block(['barbell_curl', 'push_up'], 3, 60), 'hypertrophy')
    // Two set-ups, 3 rounds of two sets with a 10 s change, and 2 rests.
    expect(together).toBeCloseTo(90 + 3 * (32 + 32 + 10) + 120)
    expect(together).toBeLessThan(2 * blockSeconds(block(['barbell_curl'], 3, 60), 'hypertrophy'))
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
    const saved = day(block(['back_squat', 'gone'], 500, 45), block(['gone']), block(['back_squat']))
    expect(readDays([{ ...saved, blocks: [...saved.blocks, null] }, 7])).toEqual([day({ ...saved.blocks[0]!, sets: 20, steps: [{ exerciseId: 'back_squat' }] })])
  })

  it('opens plans from before blocks and goals, and lets the goal set reps and rest', () => {
    const [old] = readDays([{ id: 'a', name: 'Legs', items: [{ exerciseId: 'back_squat', sets: 4, reps: 5, rest: 120 }, { exerciseId: 'plank', sets: 2, reps: 30, rest: 30 }, null] }])
    expect(old!.blocks.map(({ sets, steps, rest }) => ({ sets, steps, rest }))).toEqual([
      { sets: 4, steps: [{ exerciseId: 'back_squat' }], rest: undefined },
      { sets: 2, steps: [{ exerciseId: 'plank' }], rest: undefined },
    ])
  })
})

describe('goals', () => {
  const text = (id: string) => GOALS.map((g) => amountText(exerciseById.get(id)!, g))

  it('sets the reps', () => {
    expect(text('barbell_bench_press')).toEqual(['3 to 6 reps', '8 to 12 reps', '12 or more reps'])
    expect(text('plank')).toEqual(['15 to 30 seconds', '30 to 45 seconds', '45 to 60 seconds'])
    expect(text('concentration_curl')[1]).toBe('8 to 12 reps per side')
  })

  it('keeps fast barbell lifts low', () => {
    expect(new Set(text('barbell_power_snatch'))).toEqual(new Set(['3 to 5 reps']))
    expect(weightText(exerciseById.get('barbell_power_snatch')!, 'fit')).toMatch(/stay low/)
  })

  it('sets the rest, unless someone picked one', () => {
    expect(GOALS.map((g) => restOf(block(['back_squat']), g))).toEqual([180, 120, 60])
    expect(restOf(block(['back_squat', 'plank'], 3, 15), 'strength')).toBe(15)
    expect(restOf(joinNext([block(['back_squat']), block(['barbell_curl'])], 'back_squat')[0]!, 'hypertrophy')).toBe(120)
  })
})

describe('body parts', () => {
  const all = new Set(EQUIPMENT_IDS)

  it('hold every muscle once, and every exercise can be reached', () => {
    expect(PARTS.flatMap((p) => p.muscles).sort()).toEqual(muscles.map((m) => m.id).sort())
    expect(new Set(PARTS.flatMap((p) => exercisesFor(p, all, 'Beginner').map((e) => e.id))).size).toBe(exercises.length)
  })

  it('only list exercises for the gear, easier ones first', () => {
    const chest = partOf('pectoralis_major')
    expect(exercisesFor(chest, new Set(['bodyweight']), 'Beginner').every((e) => e.equipment.some((set) => set.every((g) => g === 'bodyweight')))).toBe(true)
    const list = exercisesFor(chest, all, 'Beginner')
    expect(list[0]!.difficulty).toBe('Beginner')
    expect(list.at(-1)!.difficulty).not.toBe('Beginner')
  })
})

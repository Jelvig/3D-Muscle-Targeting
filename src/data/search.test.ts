import { describe, expect, it } from 'vitest'
import { DIFFICULTIES, exercises } from '.'
import { search } from './search'

const ids = (q: string) => search(q).exercises.map((e) => e.id)

describe('search', () => {
  it.each([
    ['kettlebell swings', 'kettlebell_swing'],
    ['lat pull downs with the cable', 'cable_lat_pulldown'],
    ['Pull-Up', 'pull_up'],
    ['pullups', 'pull_up'],
    ['seated cable rows', 'seated_cable_row'],
    ['ketlebell swing', 'kettlebell_swing'],
  ])('"%s" finds %s first', (query, id) => {
    expect(ids(query)[0]).toBe(id)
  })

  it('finds every exercise for a piece of equipment', () => {
    for (const [word, gear] of [['kettlebell', 'kettlebells'], ['cables', 'cables'], ['barbell', 'barbells']] as const) {
      const all = exercises.filter((e) => e.equipment.flat().includes(gear)).map((e) => e.id)
      expect(ids(word)).toEqual(expect.arrayContaining(all))
      expect(new Set(search('', gear).exercises.map((e) => e.id))).toEqual(new Set(all))
    }
  })

  it('finds compound lifts, alone or with equipment', () => {
    expect(ids('barbell clean')).toEqual(expect.arrayContaining(['barbell_power_clean', 'barbell_squat_clean']))
    expect(ids('kettlebell snatch')[0]).toBe('kettlebell_snatch')
    const found = search('compound', 'kettlebells').exercises
    expect(found.map((e) => e.id)).toEqual(expect.arrayContaining(['kettlebell_clean', 'kettlebell_swing']))
    expect(found.every((e) => e.compound)).toBe(true)
  })

  it('mixes equipment and muscles', () => {
    const found = search('cable chest').exercises
    expect(found.length).toBeGreaterThan(1)
    for (const e of found) {
      expect(e.equipment.flat()).toContain('cables')
      expect(e.targets.map((t) => t.muscleId)).toContain('pectoralis_major')
    }
  })

  it('offers matching muscles', () => {
    expect(search('biceps').muscles.map((m) => m.id)).toContain('biceps_brachii')
  })

  it('lists equipment from easiest to hardest', () => {
    const levels = search('', 'barbells').exercises.map((e) => DIFFICULTIES.indexOf(e.difficulty))
    expect(levels).toEqual([...levels].sort((a, b) => a - b))
  })

  it('returns nothing for nonsense and for an empty search', () => {
    expect(search('xyzzy qwfp').exercises).toEqual([])
    expect(search('  ').exercises).toEqual([])
  })

  it('can find every exercise by its own name', () => {
    for (const e of exercises) expect(ids(e.name)[0]).toBe(e.id)
  })
})

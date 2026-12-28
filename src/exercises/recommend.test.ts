import { describe, expect, it } from 'vitest'
import { DIFFICULTIES, exercises, muscles, sources, EQUIPMENT_IDS, type EquipmentId } from '../data'
import modelMap from '../../public/model/model-map.json'
import { motions } from '../demos/motions'
import { MIN_SCORE, recommend } from './recommend'

const everything = new Set<EquipmentId>(EQUIPMENT_IDS)

describe('exercise data', () => {
  const muscleIds = new Set(muscles.map((m) => m.id))

  it('has unique ids and complete content', () => {
    expect(new Set(exercises.map((e) => e.id)).size).toBe(exercises.length)
    for (const e of exercises) {
      expect(e.instructions.length, e.id).toBeGreaterThanOrEqual(3)
      expect(e.mistakes.length, e.id).toBeGreaterThanOrEqual(2)
      expect(e.breathing, e.id).toBeTruthy()
      expect(DIFFICULTIES).toContain(e.difficulty)
      expect(e.equipment.length, e.id).toBeGreaterThan(0)
      expect(e.targets.some((t) => t.role === 'primary'), e.id).toBe(true)
    }
  })

  it('only references known muscles, equipment, sources and demos', () => {
    for (const e of exercises) {
      expect(motions[e.demo], `${e.id} demo ${e.demo}`).toBeDefined()
      for (const id of e.equipment.flat()) expect(EQUIPMENT_IDS).toContain(id)
      for (const t of e.targets) {
        expect(muscleIds.has(t.muscleId), `${e.id} ${t.muscleId}`).toBe(true)
        expect(t.score).toBeGreaterThan(0)
        expect(t.score).toBeLessThanOrEqual(100)
        if (t.evidence) expect(sources[t.evidence.source], e.id).toBeDefined()
      }
    }
  })

  it('matches the ids in the 3D model', () => {
    const modelIds = new Set(Object.values(modelMap.meshes).map((m) => m.id))
    modelIds.delete('context')
    expect([...modelIds].sort()).toEqual([...muscleIds].sort())
  })

  it.each(muscles.map((m) => m.id))('%s has three ranked exercises and a bodyweight fallback', (id) => {
    expect(recommend(id, everything, 'Expert', exercises).picks).toHaveLength(3)
    const fallback = recommend(id, new Set(), 'Beginner', exercises)
    expect(fallback.isFallback).toBe(true)
    expect(fallback.picks.length).toBeGreaterThan(0)
  })
})

describe('recommend', () => {
  it('returns picks in descending order for that muscle', () => {
    const scores = recommend('glutes', everything, 'Beginner', exercises).picks.map((p) => p.target.score)
    expect(scores).toEqual([...scores].sort((a, b) => b - a))
    expect(Math.min(...scores)).toBeGreaterThanOrEqual(MIN_SCORE)
  })

  it('shows only exercises the user has all the gear for', () => {
    const owned = new Set<EquipmentId>(['kettlebells'])
    for (const m of muscles) {
      const r = recommend(m.id, owned, 'Expert', exercises)
      if (r.isFallback) continue
      for (const p of r.picks) expect(p.gear).toEqual(['kettlebells'])
    }
  })

  it('falls back to bodyweight when nothing matches', () => {
    const r = recommend('tibialis_anterior', new Set<EquipmentId>(['barbells']), 'Beginner', exercises)
    expect(r.isFallback).toBe(true)
    expect(r.picks.every((p) => p.gear.join() === 'bodyweight')).toBe(true)
  })

  it('points out a better exercise the user lacks gear for', () => {
    const upgrade = recommend('latissimus_dorsi', new Set<EquipmentId>(['dumbbells']), 'Intermediate', exercises).upgrade
    expect(upgrade?.exercise.difficulty).toBe('Intermediate')
    expect(upgrade?.gear).not.toContain('dumbbells')
    expect(recommend('latissimus_dorsi', everything, 'Intermediate', exercises).upgrade).toBeUndefined()
  })
})

describe('levels', () => {
  const levels = (r: ReturnType<typeof recommend>) => r.picks.map((p) => DIFFICULTIES.indexOf(p.exercise.difficulty))

  it('starts at the chosen level, then steps down, and never goes harder', () => {
    for (const m of muscles) {
      for (const [i, level] of DIFFICULTIES.entries()) {
        const shown = levels(recommend(m.id, everything, level, exercises))
        expect(shown, m.id).toEqual([...shown].sort((a, b) => b - a))
        expect(Math.max(...shown), m.id).toBeLessThanOrEqual(i)
      }
    }
  })

  it('drops to the next lower level when the chosen one is empty', () => {
    const only = (d: string) => exercises.filter((e) => e.difficulty !== d)
    expect(levels(recommend('pectoralis_major', everything, 'Expert', exercises))[0]).toBe(2)
    expect(levels(recommend('pectoralis_major', everything, 'Expert', only('Expert')))[0]).toBe(1)
    expect(levels(recommend('tibialis_anterior', everything, 'Expert', exercises))[0]).toBe(0)
  })

  it('offers the easiest harder level only when nothing at or below fits', () => {
    const none = exercises.filter((e) => e.difficulty !== 'Beginner')
    const shown = levels(recommend('pectoralis_major', everything, 'Beginner', none))
    expect(shown[0]).toBe(1)
  })

  it('needs every item in a set of gear', () => {
    const ids = (owned: EquipmentId[]) => recommend('latissimus_dorsi', new Set(owned), 'Expert', exercises).picks.map((p) => p.exercise.id)
    expect(ids(['pull_up_bar'])).not.toContain('weighted_pull_up')
    expect(ids(['pull_up_bar', 'dumbbells'])).toContain('weighted_pull_up')
  })
})

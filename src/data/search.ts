import { equipmentLabels, exercises as allExercises, muscleById, muscles } from '.'
import { DIFFICULTIES, type EquipmentId, type Exercise, type Muscle } from './types'

/** Everyday words people type that are not in our own labels. */
const EQUIPMENT_WORDS: Partial<Record<EquipmentId, string>> = {
  bodyweight: 'body weight no equipment calisthenics',
  resistance_bands: 'resistance elastic',
  cables: 'cable machine pulley',
  machines: 'gym machine plate loaded selectorized',
  pull_up_bar: 'pullup chin',
}
const MUSCLE_WORDS: Record<string, string> = {
  pectoralis_major: 'pecs',
  anterior_deltoid: 'shoulders deltoids',
  lateral_deltoid: 'shoulders deltoids lateral',
  posterior_deltoid: 'shoulders deltoids posterior',
  biceps_brachii: 'arms',
  triceps_brachii: 'arms',
  forearms: 'arms wrist grip',
  trapezius: 'back trapezius',
  latissimus_dorsi: 'back',
  rhomboids: 'back',
  rotator_cuff: 'shoulders',
  rectus_abdominis: 'core stomach abdominals',
  obliques: 'core',
  erector_spinae: 'core spine',
  glutes: 'legs butt bum',
  hip_flexors: 'legs',
  adductors: 'legs groin adductors',
  quadriceps: 'legs thighs',
  hamstrings: 'legs thighs',
  calves: 'legs calf',
  tibialis_anterior: 'legs',
}
const FILLER = new Set(['a', 'an', 'and', 'at', 'exercise', 'exercises', 'for', 'in', 'of', 'on', 'the', 'to', 'using', 'with', 'workout', 'workouts'])

const stem = (w: string) => (w.length > 3 ? w.replace(/s$/, '') : w)
const words = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).map(stem)

interface Field {
  words: string[]
  /** All words run together, so "pull downs" finds "Pulldown". */
  joined: string
}
const field = (text: string): Field => {
  const w = words(text)
  return { words: w, joined: w.join('') }
}

function has(f: Field, token: string, loose: boolean) {
  if (f.words.some((w) => w.startsWith(token))) return true
  if (token.length >= 3 && f.joined.includes(token)) return true
  return loose && token.length >= 5 && f.words.some((w) => nearly(w, token))
}

/** One letter wrong, missing, extra or swapped. */
function nearly(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const [x, y] = [a.slice(i), b.slice(i)]
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2))
}

const muscleField = new Map(muscles.map((m) => [m.id, field(`${m.commonName} ${m.anatomicalName} ${MUSCLE_WORDS[m.id] ?? ''}`)]))
const equipmentField = (id: EquipmentId) => field(`${equipmentLabels[id]} ${EQUIPMENT_WORDS[id] ?? ''}`)

const index = allExercises.map((exercise) => ({
  exercise,
  name: field(exercise.name),
  // Equipment, plus the kind of exercise, so "compound barbell" works.
  gear: [...[...new Set(exercise.equipment.flat())].map(equipmentField), ...(exercise.compound ? [field('compound')] : [])],
}))

export interface SearchResult {
  exercises: Exercise[]
  muscles: Muscle[]
}

const easiestFirst = (a: Exercise, b: Exercise) =>
  DIFFICULTIES.indexOf(a.difficulty) - DIFFICULTIES.indexOf(b.difficulty) || a.name.localeCompare(b.name)

/**
 * Find exercises by name, equipment or muscle, in any mix: "kettlebell swing", "cable chest".
 * Every word has to match something. Name matches come first.
 */
export function search(query: string, gear?: EquipmentId | null): SearchResult {
  const all = words(query)
  const meaningful = all.filter((w) => !FILLER.has(w))
  const tokens = meaningful.length ? meaningful : all
  const pool = gear ? index.filter((e) => e.exercise.equipment.some((set) => set.includes(gear))) : index
  if (!tokens.length) return { exercises: gear ? pool.map((e) => e.exercise).sort(easiestFirst) : [], muscles: [] }

  const run = (loose: boolean): SearchResult => {
    const hits: { exercise: Exercise; rank: number; score: number }[] = []
    for (const e of pool) {
      let rank = e.name.joined === tokens.join('') ? 0 : 1
      let score = 0
      const found = tokens.every((t) => {
        if (has(e.name, t, loose)) return true
        if (e.gear.some((g) => has(g, t, loose))) {
          rank = Math.max(rank, 2)
          return true
        }
        const best = Math.max(0, ...e.exercise.targets.filter((x) => has(muscleField.get(x.muscleId)!, t, loose)).map((x) => x.score))
        rank = Math.max(rank, 3)
        score += best
        return best > 0
      })
      if (found) hits.push({ exercise: e.exercise, rank, score })
    }
    return {
      exercises: hits.sort((a, b) => a.rank - b.rank || b.score - a.score || easiestFirst(a.exercise, b.exercise)).map((h) => h.exercise),
      muscles: gear ? [] : [...muscleField].filter(([, f]) => tokens.every((t) => has(f, t, loose))).map(([id]) => muscleById.get(id)!),
    }
  }

  const exact = run(false)
  return exact.exercises.length || exact.muscles.length ? exact : run(true)
}

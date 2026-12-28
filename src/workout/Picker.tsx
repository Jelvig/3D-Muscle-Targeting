import { useEffect, useMemo, useState } from 'react'
import { DIFFICULTIES, EQUIPMENT_IDS, equipmentLabels, exercises, muscleById, sideOf, topTarget, type EquipmentId, type Exercise } from '../data'
import { search } from '../data/search'
import { DemoView } from '../demos/DemoView'
import { highlightsFor, targetsFor } from '../demos/highlights'
import { gearText, showingGear } from '../exercises/gear'
import { useStore } from '../state/store'
import { CloseIcon } from './FocusCard'
import { blockNames, dayName, itemsOf, type Day } from './plan'
import { useWorkout } from './store'

const PAGE = 24

/** Before anyone searches: big lifts first and easiest first, taking turns between muscles so the top covers the whole body. */
const suggested = (() => {
  const easiest = [...exercises].sort((a, b) => DIFFICULTIES.indexOf(a.difficulty) - DIFFICULTIES.indexOf(b.difficulty))
  const turns = new Map<string, number>()
  const place = new Map(
    easiest.map((e) => {
      const key = `${!!e.compound} ${topTarget(e)}`
      const turn = turns.get(key) ?? 0
      turns.set(key, turn + 1)
      return [e.id, turn + (e.compound ? 0 : 1000)]
    }),
  )
  return easiest.sort((a, b) => place.get(a.id)! - place.get(b.id)!)
})()

/** Search the exercises and put them in the open day. */
export function Picker({ day }: { day: Day }) {
  const { find, setFind, toggleExercise, wholePlan, intoBlock, setIntoBlock } = useWorkout()
  const [gear, setGear] = useState<EquipmentId | null>(null)
  const [shown, setShown] = useState(PAGE)
  useEffect(() => setShown(PAGE), [find, gear])

  const results = useMemo(() => (find.trim() || gear ? search(find, gear).exercises : suggested), [find, gear])
  const block = intoBlock ? blockNames(day).get(intoBlock) : undefined
  const added = new Set(itemsOf(day).map((i) => i.exerciseId))

  return (
    <section id="add-exercises" aria-label="Add exercises" className="scroll-mt-4">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h2 className="text-lg leading-tight font-semibold">Add to {block ? `${block} of ${dayName(day)}` : dayName(day)}</h2>
        {block && <button className="min-h-9 shrink-0 rounded-lg bg-ink px-3 text-sm font-semibold text-ground hover:bg-ink/90" onClick={() => setIntoBlock(null)}>Done</button>}
      </div>
      <div className="mt-3 flex gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            type="search"
            value={find}
            onChange={(e) => setFind(e.target.value)}
            aria-label="Search exercises to add"
            placeholder="Exercise or muscle"
            autoComplete="off"
            enterKeyHint="search"
            className="min-h-11 w-full rounded-lg bg-surface pr-10 pl-3.5 text-base text-ink placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
          />
          {find && (
            <button aria-label="Clear the search" className="absolute top-0.5 right-0.5 grid size-10 place-items-center rounded-lg text-muted hover:text-ink" onClick={() => setFind('')}>
              <CloseIcon />
            </button>
          )}
        </div>
        <select
          value={gear ?? ''}
          onChange={(e) => setGear((e.target.value || null) as EquipmentId | null)}
          aria-label="Equipment"
          className="min-h-11 rounded-lg bg-surface px-2 text-[15px] font-medium text-ink"
        >
          <option value="">All equipment</option>
          {EQUIPMENT_IDS.map((id) => <option key={id} value={id}>{equipmentLabels[id]}</option>)}
        </select>
      </div>
      {results.length === 0 && <p className="mt-4 text-[15px] text-muted" role="status">No exercises match. Try a shorter name or a muscle.</p>}
      <ul className="mt-3 space-y-2">
        {results.slice(0, shown).map((e) => (
          <Choice key={e.id} exercise={e} gear={gear} added={added.has(e.id)} onToggle={() => {
            toggleExercise(e.id)
            // Adding while every day shows would change a day out of sight.
            if (wholePlan) useWorkout.getState().openDay(day.id)
          }} />
        ))}
      </ul>
      {results.length > shown && (
        <button className="mt-3 min-h-11 w-full rounded-lg bg-surface text-[15px] font-medium hover:bg-raised" onClick={() => setShown(shown + PAGE)}>
          Show more
        </button>
      )}
    </section>
  )
}

function Choice({ exercise, gear, added, onToggle }: { exercise: Exercise; gear: EquipmentId | null; added: boolean; onToggle: () => void }) {
  const equipment = useStore((s) => s.equipment)
  const highlights = useMemo(() => highlightsFor(exercise), [exercise])
  const main = targetsFor(exercise, 'primary').map((t) => muscleById.get(t.muscleId)!.commonName)
  return (
    <li>
      <button
        aria-pressed={added}
        aria-label={`${added ? 'Remove' : 'Add'} ${exercise.name}`}
        className={`flex w-full items-center gap-3 rounded-xl p-2 pr-3 text-left ${added ? 'bg-raised' : 'bg-surface hover:bg-raised'}`}
        onClick={onToggle}
      >
        <DemoView demo={exercise.demo} gear={showingGear(exercise, equipment, gear)} highlights={highlights} from={sideOf(topTarget(exercise))} playing={false} label="" className="size-16 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block leading-snug font-semibold">{exercise.name}</span>
          <span className="mt-0.5 block text-sm leading-snug text-muted">{exercise.difficulty} · {gearText(exercise)}</span>
          <span className="block text-sm leading-snug text-work">{main.join(', ')}</span>
        </span>
        <span className={`shrink-0 text-sm font-semibold ${added ? 'text-muted' : ''}`}>{added ? 'Added' : 'Add'}</span>
      </button>
    </li>
  )
}

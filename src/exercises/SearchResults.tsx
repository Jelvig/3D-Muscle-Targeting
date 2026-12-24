import { useMemo } from 'react'
import { DIFFICULTIES, equipmentLabels, muscleById, sideOf, topTarget, type Exercise } from '../data'
import { search } from '../data/search'
import { DemoView } from '../demos/DemoView'
import { highlightsFor, targetsFor } from '../demos/highlights'
import { useStore } from '../state/store'
import { gearText, showingGear } from './gear'
import { GearFilter } from './GearFilter'

function Result({ exercise }: { exercise: Exercise }) {
  const openExercise = useStore((s) => s.openExercise)
  const equipment = useStore((s) => s.equipment)
  const gearFilter = useStore((s) => s.gearFilter)
  const highlights = useMemo(() => highlightsFor(exercise), [exercise])
  const main = targetsFor(exercise, 'primary').map((t) => muscleById.get(t.muscleId)!.commonName)
  return (
    <li>
      <button className="flex w-full items-center gap-3 rounded-xl bg-surface p-2 pl-3.5 text-left hover:bg-raised" onClick={() => openExercise(exercise.id)}>
        <span className="min-w-0 flex-1">
          <span className="block leading-snug font-semibold">{exercise.name}</span>
          <span className="mt-0.5 block text-sm text-muted">{exercise.difficulty} · {gearText(exercise)}</span>
          <span className="mt-0.5 block text-sm text-work">{main.join(', ')}</span>
        </span>
        <DemoView
          demo={exercise.demo}
          gear={showingGear(exercise, equipment, gearFilter)}
          highlights={highlights}
          from={sideOf(topTarget(exercise))}
          playing={false}
          label=""
          className="size-20 shrink-0"
        />
      </button>
    </li>
  )
}

export function SearchResults() {
  const query = useStore((s) => s.query)
  const gearFilter = useStore((s) => s.gearFilter)
  const select = useStore((s) => s.select)
  const { exercises, muscles } = useMemo(() => search(query, gearFilter), [query, gearFilter])
  // Browsing a whole kind of equipment reads best by level. A typed search keeps the best match first.
  const groups = query.trim()
    ? [{ title: '', items: exercises }]
    : DIFFICULTIES.map((d) => ({ title: d as string, items: exercises.filter((e) => e.difficulty === d) })).filter((g) => g.items.length)

  return (
    <div>
      <GearFilter oneRow />
      {muscles.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-medium text-muted">Muscles and tendons</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {muscles.map((m) => (
              <button
                key={m.id}
                className={`min-h-10 rounded-lg bg-surface px-3 text-[15px] font-medium hover:text-ground ${m.type === 'tendon' ? 'hover:bg-tendon-picked' : 'hover:bg-work'}`}
                onClick={() => select(m.id, true)}
              >
                {m.commonName}
              </button>
            ))}
          </div>
        </div>
      )}
      <h2 className="mt-5 font-semibold" role="status">
        {exercises.length === 0
          ? 'No exercises match'
          : `${exercises.length} ${gearFilter ? `${equipmentLabels[gearFilter].toLowerCase()} ` : ''}${exercises.length === 1 ? 'exercise' : 'exercises'}`}
      </h2>
      {exercises.length === 0 && (
        <p className="mt-1.5 text-[15px] leading-normal text-muted">
          Try a shorter name, a piece of equipment or a muscle{gearFilter ? ', or turn off the equipment filter above' : ''}.
        </p>
      )}
      {groups.map(({ title, items }) => (
        <section key={title}>
          {title && <h3 className="mt-4 text-sm font-medium text-muted">{title}</h3>}
          <ul className="mt-2 space-y-2">
            {items.map((e) => <Result key={e.id} exercise={e} />)}
          </ul>
        </section>
      ))}
    </div>
  )
}

import { useMemo, useState } from 'react'
import { equipmentLabels, exercises, muscleById, type Muscle } from '../data'
import { useStore } from '../state/store'
import { Credits } from './Credits'
import { ExerciseCard } from './ExerciseCard'
import { MuscleList } from './MuscleList'
import { recommend } from './recommend'

function MuscleDetail({ muscle }: { muscle: Muscle }) {
  const equipment = useStore((s) => s.equipment)
  const select = useStore((s) => s.select)
  const { picks, isFallback, upgrade } = useMemo(() => recommend(muscle.id, equipment, exercises), [muscle.id, equipment])
  // Undefined means "the first card", so a new top pick opens when the filter changes.
  const [openId, setOpenId] = useState<string | null | undefined>(undefined)
  const shown = openId === undefined || (openId && !picks.some((p) => p.exercise.id === openId)) ? picks[0]?.exercise.id : openId
  const isTendon = muscle.type === 'tendon'
  const name = muscle.commonName.toLowerCase()

  return (
    <div>
      <button className="-ml-2 min-h-9 rounded-md px-2 text-sm font-medium text-muted hover:text-ink" onClick={() => select(null)}>
        ← All muscles
      </button>
      <h2 className={`wide mt-1 text-4xl leading-none font-bold ${isTendon ? 'text-tendon' : 'text-work'}`}>{muscle.commonName}</h2>
      <p className="mt-2 text-sm text-muted italic">{muscle.anatomicalName}</p>
      <p className="mt-2 text-[15px] leading-normal">{muscle.description}</p>

      {isFallback && (
        <p className="mt-4 rounded-lg bg-raised p-3 text-[15px] leading-normal" role="status">
          {equipment.size === 0
            ? 'You have no equipment selected, so these are bodyweight options.'
            : `Nothing for this ${muscle.type} fits the equipment you picked, so these are the closest bodyweight options.`}
        </p>
      )}

      <h3 className="mt-5 mb-2 font-semibold">
        {isTendon ? 'Best ways to load it' : `Best ${picks.length === 1 ? 'exercise' : `${picks.length} exercises`} ${isFallback ? 'with bodyweight' : 'for your equipment'}`}
      </h3>
      <ol className="space-y-2">
        {picks.map((pick, i) => (
          <ExerciseCard
            key={pick.exercise.id}
            pick={pick}
            rank={i + 1}
            open={shown === pick.exercise.id}
            onToggle={() => setOpenId(shown === pick.exercise.id ? null : pick.exercise.id)}
          />
        ))}
      </ol>

      {upgrade && (
        <p className="mt-3 text-sm leading-normal text-muted">
          The top exercise for this {muscle.type} is the {upgrade.exercise.name}. Turn on{' '}
          {upgrade.gear.map((g) => equipmentLabels[g].toLowerCase()).join(' and ')} to see it.
        </p>
      )}
      <p className="mt-3 text-sm leading-normal text-muted">
        {isTendon
          ? 'Tendons adapt slowly. Use slow, controlled reps and add weight a little at a time. This is general fitness information, not rehab advice. See a professional if the tendon hurts.'
          : `Scores run from 0 to 100 and only compare exercises for the ${name}.`}
      </p>
    </div>
  )
}

export function ExercisePanel() {
  const selectedId = useStore((s) => s.selectedId)
  const muscle = selectedId ? muscleById.get(selectedId) : undefined
  return (
    <div className="p-5 lg:p-6">
      {muscle ? <MuscleDetail key={muscle.id} muscle={muscle} /> : <MuscleList />}
      <Credits />
    </div>
  )
}

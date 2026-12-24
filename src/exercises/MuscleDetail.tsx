import { Fragment, useMemo, useState } from 'react'
import { DIFFICULTIES, exercises, type Difficulty, type Muscle } from '../data'
import { useStore } from '../state/store'
import { ExerciseCard } from './ExerciseCard'
import { setText } from './gear'
import { LevelPicker } from './LevelPicker'
import { recommend } from './recommend'

const rankOf = (d: Difficulty) => DIFFICULTIES.indexOf(d)

function otherLevelNote(shown: Difficulty, wanted: Difficulty, muscle: Muscle) {
  const missing = `No ${wanted.toLowerCase()} exercise for this ${muscle.type} fits your equipment`
  return rankOf(shown) < rankOf(wanted)
    ? `${missing}, so this starts at ${shown.toLowerCase()}.`
    : `${missing}. These are harder, so start light and go slowly.`
}

export function MuscleDetail({ muscle }: { muscle: Muscle }) {
  const equipment = useStore((s) => s.equipment)
  const level = useStore((s) => s.level)
  const select = useStore((s) => s.select)
  const { picks, isFallback, upgrade } = useMemo(() => recommend(muscle.id, equipment, level, exercises), [muscle.id, equipment, level])
  // Undefined means "the first card", so a new top pick opens when the filter or level changes.
  const [openId, setOpenId] = useState<string | null | undefined>(undefined)
  const shown = openId === undefined || (openId && !picks.some((p) => p.exercise.id === openId)) ? picks[0]?.exercise.id : openId
  const top = picks[0]!.exercise.difficulty
  const isTendon = muscle.type === 'tendon'
  const name = muscle.commonName.toLowerCase()

  return (
    <div>
      <button className="-ml-2 min-h-9 rounded-md px-2 text-sm font-medium text-muted hover:text-ink" onClick={() => select(null)}>
        ← All muscles
      </button>
      <h2 className={`wide mt-1 text-4xl leading-none font-bold ${isTendon ? 'text-tendon-picked' : 'text-work'}`}>{muscle.commonName}</h2>
      <p className="mt-2 text-sm text-muted italic">{muscle.anatomicalName}</p>
      <p className="mt-2 text-[15px] leading-normal">{muscle.description}</p>

      {isFallback && (
        <p className="mt-4 rounded-lg bg-raised p-3 text-[15px] leading-normal" role="status">
          {equipment.size === 0
            ? 'You have no equipment selected, so these are bodyweight options.'
            : `Nothing for this ${muscle.type} fits the equipment you picked, so these are the closest bodyweight options.`}
        </p>
      )}

      <h3 className="mt-5 mb-2 text-sm font-medium text-muted">Your level</h3>
      <LevelPicker />

      <h3 className="mt-5 mb-2 font-semibold">
        {isTendon ? 'Best ways to load it' : `Best ${picks.length === 1 ? 'exercise' : `${picks.length} exercises`} ${isFallback ? 'with bodyweight' : 'for your equipment'}`}
      </h3>
      {top !== level && <p className="mb-3 text-[15px] leading-normal" role="status">{otherLevelNote(top, level, muscle)}</p>}
      <ol className="space-y-2">
        {picks.map((pick, i) => (
          <Fragment key={pick.exercise.id}>
            {i > 0 && pick.exercise.difficulty !== picks[i - 1]!.exercise.difficulty && (
              <li className="pt-2 text-sm font-medium text-muted">{pick.exercise.difficulty} options</li>
            )}
            <ExerciseCard
              pick={pick}
              rank={i + 1}
              open={shown === pick.exercise.id}
              onToggle={() => setOpenId(shown === pick.exercise.id ? null : pick.exercise.id)}
            />
          </Fragment>
        ))}
      </ol>

      {upgrade && (
        <p className="mt-3 text-sm leading-normal text-muted">
          The top {upgrade.exercise.difficulty.toLowerCase()} exercise for this {muscle.type} is the {upgrade.exercise.name}. It needs{' '}
          {setText(upgrade.gear).toLowerCase()}.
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

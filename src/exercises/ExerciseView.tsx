import { muscleById, type Exercise } from '../data'
import { useStore } from '../state/store'
import { ExerciseDetails } from './ExerciseDetails'
import { Finding } from './Finding'
import { gearText, showingGear } from './gear'

/** One exercise, with everything it works lit on the main body too. */
export function ExerciseView({ exercise }: { exercise: Exercise }) {
  const { selectedId, query, gearFilter, equipment, soloId, openExercise, setSolo, select } = useStore()
  const cameFrom = selectedId ? muscleById.get(selectedId)!.commonName : query.trim() || gearFilter ? 'Results' : 'All muscles'
  const solo = soloId && soloId !== selectedId ? muscleById.get(soloId) : undefined
  const studied = exercise.targets.filter((t) => t.evidence)

  return (
    <div>
      <button className="-ml-2 min-h-9 rounded-md px-2 text-sm font-medium text-muted hover:text-ink" onClick={() => openExercise(null)}>
        ← {cameFrom}
      </button>
      <h2 className="wide mt-1 text-3xl leading-tight font-bold">{exercise.name}</h2>
      <p className="mt-1.5 mb-4 text-sm text-muted">{exercise.difficulty} · {gearText(exercise)}{exercise.compound && ' · Compound'}</p>

      <ExerciseDetails exercise={exercise} gear={showingGear(exercise, equipment, gearFilter)} soloId={soloId} onSolo={setSolo} />

      {solo && (
        <button className="mt-4 min-h-11 w-full rounded-lg bg-raised px-4 text-[15px] font-medium hover:bg-line" onClick={() => select(solo.id, true)}>
          Best exercises for {solo.commonName.toLowerCase()}
        </button>
      )}
      {studied.length > 0 && (
        <>
          <h4 className="mt-4 text-sm font-semibold">What studies found</h4>
          <ul className="mt-1.5 space-y-2 text-sm leading-normal text-muted">
            {studied.map((t) => (
              <li key={t.muscleId}>
                <span className="text-ink">{muscleById.get(t.muscleId)!.commonName}:</span> <Finding evidence={t.evidence!} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

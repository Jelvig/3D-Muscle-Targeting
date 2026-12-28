import { useMemo, useState } from 'react'
import { muscleById, sideOf } from '../data'
import { DemoView } from '../demos/DemoView'
import { highlightsFor } from '../demos/highlights'
import { useStore } from '../state/store'
import { ExerciseDetails } from './ExerciseDetails'
import { Finding } from './Finding'
import { setText } from './gear'
import type { Pick } from './recommend'

interface Props {
  pick: Pick
  rank: number
  open: boolean
  onToggle: () => void
}

export function ExerciseCard({ pick, rank, open, onToggle }: Props) {
  const { exercise, target, gear } = pick
  const openExercise = useStore((s) => s.openExercise)
  const [soloId, setSolo] = useState<string | null>(null)
  const highlights = useMemo(() => highlightsFor(exercise, null, target.muscleId), [exercise, target.muscleId])
  const isTendon = muscleById.get(target.muscleId)?.type === 'tendon'
  const bodyId = `exercise-${exercise.id}`

  return (
    <li className="overflow-hidden rounded-xl bg-surface">
      <h3>
        <button className="flex w-full items-center gap-3 p-3 text-left hover:bg-raised/60" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
          <span className="wide w-7 shrink-0 text-center text-3xl font-bold text-ink">{rank}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-base leading-snug font-semibold">{exercise.name}</span>
            <span className="mt-0.5 block text-sm text-muted">
              {exercise.difficulty} · {setText(gear)}
            </span>
            <span className="mt-2 flex items-center gap-2">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
                <span className={`block h-full rounded-full ${isTendon ? 'bg-tendon-picked' : 'bg-work'}`} style={{ width: `${target.score}%` }} />
              </span>
              <span className="w-24 shrink-0 text-right text-sm text-muted tabular-nums">
                {target.score} {target.evidence ? 'studied' : 'estimate'}
              </span>
            </span>
          </span>
          {!open && (
            <DemoView demo={exercise.demo} gear={gear} highlights={highlights} from={sideOf(target.muscleId)} playing={false} label="" className="size-20 shrink-0" />
          )}
        </button>
      </h3>

      {open && (
        <div id={bodyId} className="px-4 pb-4">
          <ExerciseDetails exercise={exercise} gear={gear} focusId={target.muscleId} soloId={soloId} onSolo={setSolo} />
          <button className="mt-4 min-h-11 w-full rounded-lg bg-raised px-4 text-[15px] font-medium hover:bg-line" onClick={() => openExercise(exercise.id)}>
            Light all of this up on the main body
          </button>
          <p className="mt-4 border-t border-line pt-3 text-sm leading-normal text-muted">
            {target.evidence ? (
              <Finding evidence={target.evidence} />
            ) : (
              'This score is our estimate from how the movement loads the body. We have no study for it on this muscle.'
            )}
          </p>
        </div>
      )}
    </li>
  )
}

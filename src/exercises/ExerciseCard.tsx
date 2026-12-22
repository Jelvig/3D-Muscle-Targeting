import { useMemo, useState } from 'react'
import { equipmentLabels, muscleById, sources } from '../data'
import { DemoFigure } from '../demos/DemoFigure'
import { highlightsFor } from '../demos/highlights'
import type { Pick } from './recommend'

const names = (pick: Pick, role: 'primary' | 'secondary') =>
  pick.exercise.targets
    .filter((t) => t.role === role && muscleById.get(t.muscleId)?.type === 'muscle')
    .map((t) => muscleById.get(t.muscleId)!.commonName)
    .join(', ')

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

interface Props {
  pick: Pick
  rank: number
  open: boolean
  onToggle: () => void
}

export function ExerciseCard({ pick, rank, open, onToggle }: Props) {
  const { exercise, target, gear } = pick
  const [playing, setPlaying] = useState(() => !reducedMotion())
  const highlights = useMemo(() => highlightsFor(exercise, target.muscleId), [exercise, target.muscleId])
  const isTendon = muscleById.get(target.muscleId)?.type === 'tendon'
  const source = target.evidence && sources[target.evidence.source]
  const secondary = names(pick, 'secondary')
  const bodyId = `exercise-${exercise.id}`

  return (
    <li className="overflow-hidden rounded-xl bg-surface">
      <h3>
        <button className="flex w-full items-center gap-3 p-3 text-left hover:bg-raised/60" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
          <span className="wide w-7 shrink-0 text-center text-3xl font-bold text-ink">{rank}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-base leading-snug font-semibold">{exercise.name}</span>
            <span className="mt-0.5 block text-sm text-muted">
              {exercise.difficulty} · {gear.map((g) => equipmentLabels[g]).join(' + ')}
            </span>
            <span className="mt-2 flex items-center gap-2">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
                <span className={`block h-full rounded-full ${isTendon ? 'bg-tendon' : 'bg-work'}`} style={{ width: `${target.score}%` }} />
              </span>
              <span className="w-24 shrink-0 text-right text-sm text-muted tabular-nums">
                {target.score} {source ? 'studied' : 'estimate'}
              </span>
            </span>
          </span>
          {!open && (
            <DemoFigure demo={exercise.demo} gear={gear[0]!} highlights={highlights} playing={false} still={0.42} label="" className="h-16 w-16 shrink-0" />
          )}
        </button>
      </h3>

      {open && (
        <div id={bodyId} className="px-4 pb-4">
          <div className="relative rounded-lg bg-ground">
            <DemoFigure
              demo={exercise.demo}
              gear={gear[0]!}
              highlights={highlights}
              playing={playing}
              label={`Animated figure doing the ${exercise.name}, with the working muscles lit up`}
              className="h-56 w-full"
            />
            <button className="absolute top-2 right-2 min-h-9 rounded-md bg-raised px-3 text-sm font-medium text-ink hover:bg-line" onClick={() => setPlaying(!playing)}>
              {playing ? 'Pause' : 'Play'}
            </button>
          </div>

          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted">Main</dt>
            <dd>{names(pick, 'primary')}</dd>
            {secondary && (
              <>
                <dt className="text-muted">Also works</dt>
                <dd>{secondary}</dd>
              </>
            )}
            {exercise.setup && (
              <>
                <dt className="text-muted">Setup</dt>
                <dd>{exercise.setup}</dd>
              </>
            )}
          </dl>

          <h4 className="mt-4 text-sm font-semibold">How to do it</h4>
          <ol className="mt-1.5 list-decimal space-y-1.5 pl-5 text-[15px] leading-normal marker:text-muted">
            {exercise.instructions.map((step) => <li key={step}>{step}</li>)}
          </ol>

          <h4 className="mt-4 text-sm font-semibold">Breathing</h4>
          <p className="mt-1 text-[15px] leading-normal">{exercise.breathing}</p>

          <h4 className="mt-4 text-sm font-semibold">Common mistakes</h4>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[15px] leading-normal marker:text-muted">
            {exercise.mistakes.map((m) => <li key={m}>{m}</li>)}
          </ul>

          <p className="mt-4 border-t border-line pt-3 text-sm leading-normal text-muted">
            {source && target.evidence ? (
              <>
                {target.evidence.finding}.{' '}
                <a className="text-ink underline decoration-line underline-offset-2 hover:decoration-ink" href={source.url} target="_blank" rel="noreferrer" title={source.title}>
                  {source.label}
                </a>
              </>
            ) : (
              'This score is our estimate from how the movement loads the body. We have no study for it on this muscle.'
            )}
          </p>
        </div>
      )}
    </li>
  )
}

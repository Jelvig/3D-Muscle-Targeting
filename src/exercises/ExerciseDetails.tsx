import { useMemo, useState } from 'react'
import { muscleById, sideOf, topTarget, type EquipmentId, type Exercise } from '../data'
import { DemoView } from '../demos/DemoView'
import { highlightsFor, targetsFor, type Role } from '../demos/highlights'

const ROLES: { role: Role; title: string; dot: string }[] = [
  { role: 'primary', title: 'Main', dot: 'bg-work' },
  { role: 'secondary', title: 'Also works', dot: 'bg-help' },
  { role: 'tendon', title: 'Loads tendons', dot: 'bg-tendon' },
]

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

interface Props {
  exercise: Exercise
  gear: EquipmentId[]
  /** The muscle whose side the demo starts on. */
  focusId?: string
  soloId: string | null
  onSolo: (id: string | null) => void
}

/** The demo, everything the exercise works, and how to do it. */
export function ExerciseDetails({ exercise, gear, focusId, soloId, onSolo }: Props) {
  const [playing, setPlaying] = useState(() => !reducedMotion())
  const [hoverId, setHoverId] = useState<string | null>(null)
  const highlights = useMemo(() => highlightsFor(exercise, hoverId ?? soloId), [exercise, hoverId, soloId])

  return (
    <>
      <div className="relative">
        <DemoView
          demo={exercise.demo}
          gear={gear}
          highlights={highlights}
          from={sideOf(soloId ?? focusId ?? topTarget(exercise))}
          playing={playing}
          turnable
          label={`3D figure doing the ${exercise.name}, with the working muscles lit up`}
          className="h-80 w-full"
        />
        <button className="absolute top-2 right-2 min-h-9 rounded-md bg-raised px-3 text-sm font-medium text-ink hover:bg-line" onClick={() => setPlaying(!playing)}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <p className="pointer-events-none absolute bottom-2 left-3 text-sm text-muted">Drag to turn</p>
      </div>

      <div className="mt-3 space-y-2.5">
        {ROLES.map(({ role, title, dot }) => {
          const targets = targetsFor(exercise, role)
          if (!targets.length) return null
          return (
            <div key={role} className="grid grid-cols-[6.5rem_1fr] items-baseline">
              <h4 className="text-sm text-muted">{title}</h4>
              <div className="flex flex-wrap gap-1.5">
                {targets.map(({ muscleId }) => (
                  <button
                    key={muscleId}
                    aria-pressed={soloId === muscleId}
                    title="Light up only this one"
                    className={`flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-sm font-medium ${soloId === muscleId ? 'bg-ink text-ground' : 'bg-raised hover:bg-line'}`}
                    onClick={() => onSolo(soloId === muscleId ? null : muscleId)}
                    onPointerEnter={(e) => e.pointerType === 'mouse' && setHoverId(muscleId)}
                    onPointerLeave={() => setHoverId(null)}
                  >
                    <span className={`size-2.5 rounded-full ${dot}`} />
                    {muscleById.get(muscleId)!.commonName}
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {exercise.setup && <p className="mt-4 text-[15px] leading-normal">{exercise.setup}</p>}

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
    </>
  )
}

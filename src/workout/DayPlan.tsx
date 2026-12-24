import { useEffect, useState } from 'react'
import { exerciseById } from '../data'
import { useStore } from '../state/store'
import { CloseIcon } from './FocusCard'
import { daySeconds, itemSeconds, LIMITS, minutes, RESTS, WARM_UP, type Day, type PlanItem } from './plan'
import { useWorkout } from './store'

export function DayPlan({ day }: { day: Day }) {
  const { days, renameDay, copyDay, removeDay } = useWorkout()
  const [sure, setSure] = useState(false)
  const sets = day.items.reduce((n, i) => n + i.sets, 0)
  const quiet = 'min-h-10 rounded-lg px-3 text-sm font-medium text-muted hover:bg-surface hover:text-ink'
  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
        <input
          value={day.name}
          onChange={(e) => renameDay(e.target.value)}
          aria-label="Name of this day"
          maxLength={40}
          className="wide -ml-2 min-h-11 min-w-0 flex-1 rounded-lg bg-transparent px-2 text-2xl font-bold hover:bg-surface focus:bg-surface"
        />
        {day.items.length > 0 && <button className={quiet} onClick={copyDay}>Copy to a new day</button>}
        {(days.length > 1 || day.items.length > 0) && (
          <button className={quiet} onBlur={() => setSure(false)} onClick={() => (sure || !day.items.length ? removeDay() : setSure(true))}>
            {sure ? `Yes, ${days.length > 1 ? 'delete' : 'clear'} it` : days.length > 1 ? 'Delete day' : 'Clear day'}
          </button>
        )}
      </div>

      {day.items.length === 0 ? (
        <p className="mt-2 max-w-prose text-[15px] leading-normal text-muted">
          Pick exercises from the list and set how many sets and reps you’ll do. The body changes color to show where the load goes.
        </p>
      ) : (
        <>
          <p className="mt-1 text-[15px] leading-normal" role="status">
            <span className="font-semibold">About {minutes(daySeconds(day.items))}</span>
            <span className="text-muted"> for {sets} {sets === 1 ? 'set' : 'sets'}, with a {WARM_UP / 60} min warm-up, rest and moving between exercises.</span>
          </p>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {day.items.map((item) => <Row key={item.exerciseId} item={item} />)}
          </ul>
        </>
      )}
    </div>
  )
}

function Row({ item }: { item: PlanItem }) {
  const { changeItem, toggleExercise } = useWorkout()
  const openExercise = useStore((s) => s.openExercise)
  const e = exerciseById.get(item.exerciseId)!
  const [min, max] = e.timed ? LIMITS.seconds : LIMITS.reps
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3 xl:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div>
        <button className="text-left leading-snug font-semibold hover:underline" title="See how to do it" onClick={() => openExercise(e.id)}>
          {e.name}
        </button>
        <p className="text-sm text-muted">About {minutes(itemSeconds(item))}</p>
      </div>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2 max-xl:col-span-2 max-xl:row-start-2">
        <Stepper label="Sets" name={`Sets of ${e.name}`} value={item.sets} min={LIMITS.sets[0]} max={LIMITS.sets[1]} onChange={(sets) => changeItem(e.id, { sets })} />
        <Stepper
          label={`${e.timed ? 'Seconds' : 'Reps'}${e.perSide ? ' per side' : ''}`}
          name={`${e.timed ? 'Seconds' : 'Reps'} of ${e.name}`}
          value={item.reps}
          min={min}
          max={max}
          step={e.timed ? 5 : 1}
          onChange={(reps) => changeItem(e.id, { reps })}
        />
        <label className="block text-[13px] text-muted">
          Rest
          <select
            value={item.rest}
            onChange={(ev) => changeItem(e.id, { rest: Number(ev.target.value) })}
            aria-label={`Rest between sets of ${e.name}`}
            className="mt-1 block h-10 rounded-lg bg-surface px-2 text-[15px] font-medium text-ink"
          >
            {[...new Set([...RESTS, item.rest])].sort((a, b) => a - b).map((s) => (
              <option key={s} value={s}>{s === 0 ? 'None' : s < 60 ? `${s} sec` : `${s / 60} min`}</option>
            ))}
          </select>
        </label>
      </div>
      <button aria-label={`Remove ${e.name}`} className="grid size-10 place-items-center rounded-lg text-muted hover:bg-surface hover:text-ink max-xl:col-start-2 max-xl:row-start-1" onClick={() => toggleExercise(e.id)}>
        <CloseIcon />
      </button>
    </li>
  )
}

interface StepperProps {
  label: string
  name: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
}

function Stepper({ label, name, value, min, max, step = 1, onChange }: StepperProps) {
  // Typing goes through half-finished numbers, so the plan only changes when the text is a usable one.
  const [text, setText] = useState(String(value))
  useEffect(() => setText(String(value)), [value])
  const button = 'grid w-9 place-items-center text-lg text-muted hover:text-ink disabled:opacity-30'
  return (
    <div role="group" aria-label={name} className="text-[13px] text-muted">
      {label}
      <div className="mt-1 flex h-10 rounded-lg bg-surface">
        <button className={button} aria-label="Fewer" disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>−</button>
        <input
          inputMode="numeric"
          value={text}
          aria-label={name}
          className="w-9 bg-transparent text-center text-[15px] font-semibold text-ink tabular-nums"
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const next = e.target.value.replace(/\D/g, '')
            setText(next)
            if (Number(next) >= min && Number(next) <= max) onChange(Number(next))
          }}
          onBlur={() => setText(String(value))}
        />
        <button className={button} aria-label="More" disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>+</button>
      </div>
    </div>
  )
}

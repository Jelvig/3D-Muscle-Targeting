import { useEffect, useState } from 'react'
import { exerciseById } from '../data'
import { useStore } from '../state/store'
import { ExportButton } from './ExportButton'
import { CloseIcon } from './FocusCard'
import { blockNames, blockSeconds, daySeconds, LIMITS, minutes, RESTS, restText, setsIn, WARM_UP, type Block, type Day, type Step } from './plan'
import { useWorkout } from './store'

const quiet = 'min-h-10 rounded-lg px-3 text-sm font-medium text-muted hover:bg-surface hover:text-ink'

export function DayPlan({ day }: { day: Day }) {
  const { days, renameDay, copyDay, removeDay, joinNext } = useWorkout()
  const [sure, setSure] = useState(false)
  const sets = setsIn(day)
  const names = blockNames(day)
  const empty = day.blocks.length === 0
  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
        <input
          value={day.name}
          onChange={(e) => renameDay(e.target.value)}
          aria-label="Name of this day"
          maxLength={40}
          className="wide -ml-2 min-h-11 min-w-0 flex-1 rounded-lg bg-transparent px-2 text-2xl font-bold hover:bg-surface focus:bg-surface max-sm:basis-full"
        />
        {!empty && <ExportButton days={[day]} label="Export PDF" />}
        {!empty && <button className={quiet} onClick={copyDay}>Copy to a new day</button>}
        {(days.length > 1 || !empty) && (
          <button className={quiet} onBlur={() => setSure(false)} onClick={() => (sure || empty ? removeDay() : setSure(true))}>
            {sure ? `Yes, ${days.length > 1 ? 'delete' : 'clear'} it` : days.length > 1 ? 'Delete day' : 'Clear day'}
          </button>
        )}
      </div>

      {empty ? (
        <p className="mt-2 max-w-prose text-[15px] leading-normal text-muted">
          Pick exercises from the list and set how many sets and reps you’ll do. The body changes color to show where the load goes.
        </p>
      ) : (
        <>
          <p className="mt-1 text-[15px] leading-normal" role="status">
            <span className="font-semibold">About {minutes(daySeconds(day))}</span>
            <span className="text-muted"> for {sets} {sets === 1 ? 'set' : 'sets'}, with a {WARM_UP / 60} min warm-up, rest and moving between exercises.</span>
          </p>
          <ol className="mt-3">
            {day.blocks.map((block, i) => (
              <li key={block.id}>
                {i > 0 && (
                  <div className="relative grid h-11 place-items-center">
                    <span className="absolute inset-x-0 top-1/2 h-px bg-line" aria-hidden="true" />
                    <button
                      className="relative min-h-9 rounded-full border border-line bg-ground px-3.5 text-[13px] font-medium text-muted hover:border-muted hover:text-ink"
                      aria-label={`Do ${title(day.blocks[i - 1]!, names)} and ${title(block, names)} together`}
                      onClick={() => joinNext(day.blocks[i - 1]!.id)}
                    >
                      Do together
                    </button>
                  </div>
                )}
                <BlockView block={block} name={names.get(block.id)} first={i === 0} last={i === day.blocks.length - 1} />
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}

const title = (b: Block, names: Map<string, string>) => names.get(b.id) ?? exerciseById.get(b.steps[0]!.exerciseId)!.name

function BlockView({ block, name, first, last }: { block: Block; name?: string; first: boolean; last: boolean }) {
  const { changeBlock, moveBlock, splitBlock, intoBlock, setIntoBlock } = useWorkout()
  const adding = intoBlock === block.id
  const label = name ?? exerciseById.get(block.steps[0]!.exerciseId)!.name
  const order = <MoveButtons label={label} first={first} last={last} onMove={(by) => moveBlock(block.id, by)} />
  const sets = (
    <Stepper label={name ? 'Rounds' : 'Sets'} name={`${name ? 'Rounds' : 'Sets'} of ${label}`} value={block.sets} min={LIMITS.sets[0]} max={LIMITS.sets[1]} onChange={(n) => changeBlock(block.id, { sets: n })} />
  )
  const rest = <Rest label={name ? 'Rest after a round' : 'Rest'} name={label} value={block.rest} onChange={(n) => changeBlock(block.id, { rest: n })} />

  if (!name) return <StepRow step={block.steps[0]!} time={blockSeconds(block)} order={order} sets={sets} rest={rest} />

  const pick = () => {
    setIntoBlock(adding ? null : block.id)
    if (!adding) requestAnimationFrame(() => document.getElementById('add-exercises')?.scrollIntoView({ block: 'start' }))
  }
  return (
    <section aria-label={name} className={`rounded-xl border bg-surface/50 p-3 sm:p-4 ${adding ? 'border-ink' : 'border-line'}`}>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div className="min-w-32 flex-1">
          <h3 className="text-lg leading-tight font-bold">{name}</h3>
          <p className="mt-0.5 text-sm leading-snug text-muted">One set of each, then rest. About {minutes(blockSeconds(block))}</p>
        </div>
        <div className="flex items-end gap-x-4">
          {sets}
          {rest}
          {order}
        </div>
      </div>
      <ol className="mt-3 divide-y divide-line border-y border-line">
        {block.steps.map((step, i) => (
          <li key={step.exerciseId}>
            <InBlock step={step} first={i === 0} last={i === block.steps.length - 1} />
          </li>
        ))}
      </ol>
      <div className="-mx-1 mt-2 -mb-1 flex flex-wrap gap-1">
        <button aria-pressed={adding} className={`min-h-10 rounded-lg px-3 text-sm font-medium ${adding ? 'bg-ink text-ground' : 'text-ink hover:bg-raised'}`} onClick={pick}>
          {adding ? 'Done adding' : 'Add to this block'}
        </button>
        <button className="min-h-10 rounded-lg px-3 text-sm font-medium text-muted hover:bg-raised hover:text-ink" onClick={() => splitBlock(block.id)}>
          Split up
        </button>
      </div>
    </section>
  )
}

function InBlock({ step, first, last }: { step: Step; first: boolean; last: boolean }) {
  const moveStep = useWorkout((s) => s.moveStep)
  const { name } = exerciseById.get(step.exerciseId)!
  return <StepRow step={step} order={<MoveButtons label={name} first={first} last={last} onMove={(by) => moveStep(step.exerciseId, by)} />} />
}

interface StepRowProps {
  step: Step
  time?: number
  order: React.ReactNode
  sets?: React.ReactNode
  rest?: React.ReactNode
}

/** One exercise. In a block the sets and the rest sit on the block instead. */
function StepRow({ step, time, order, sets, rest }: StepRowProps) {
  const { setReps, toggleExercise } = useWorkout()
  const openExercise = useStore((s) => s.openExercise)
  const e = exerciseById.get(step.exerciseId)!
  const [min, max] = e.timed ? LIMITS.seconds : LIMITS.reps
  const unit = e.timed ? 'Seconds' : 'Reps'
  // With only the reps to set, everything fits on one line on wider screens.
  const wide = sets ? 'xl' : 'sm'
  const columns = wide === 'xl' ? 'xl:grid-cols-[minmax(0,1fr)_auto_auto]' : 'sm:grid-cols-[minmax(0,1fr)_auto_auto]'
  const controls = wide === 'xl' ? 'max-xl:col-span-2 max-xl:row-start-2' : 'max-sm:col-span-2 max-sm:row-start-2'
  const tools = wide === 'xl' ? 'max-xl:col-start-2 max-xl:row-start-1' : 'max-sm:col-start-2 max-sm:row-start-1'
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-2.5 ${columns}`}>
      <div>
        <button className="text-left leading-snug font-semibold hover:underline" title="See how to do it" onClick={() => openExercise(e.id)}>
          {e.name}
        </button>
        {time !== undefined && <p className="text-sm text-muted">About {minutes(time)}</p>}
      </div>
      <div className={`flex flex-wrap items-end gap-x-4 gap-y-2 ${controls}`}>
        {sets}
        <Stepper label={`${unit}${e.perSide ? ' per side' : ''}`} name={`${unit} of ${e.name}`} value={step.reps} min={min} max={max} step={e.timed ? 5 : 1} onChange={(reps) => setReps(e.id, reps)} />
        {rest}
      </div>
      <div className={`flex items-center ${tools}`}>
        {order}
        <button aria-label={`Remove ${e.name}`} className="grid size-10 place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink" onClick={() => toggleExercise(e.id)}>
          <CloseIcon />
        </button>
      </div>
    </div>
  )
}

function MoveButtons({ label, first, last, onMove }: { label: string; first: boolean; last: boolean; onMove: (by: 1 | -1) => void }) {
  if (first && last) return null
  const button = 'grid h-10 w-8 place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink disabled:opacity-25 disabled:hover:bg-transparent'
  const arrow = (d: string) => (
    <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
  return (
    <div className="flex">
      <button className={button} aria-label={`Move ${label} up`} disabled={first} onClick={() => onMove(-1)}>{arrow('m2 7.5 4-4 4 4')}</button>
      <button className={button} aria-label={`Move ${label} down`} disabled={last} onClick={() => onMove(1)}>{arrow('m2 4.5 4 4 4-4')}</button>
    </div>
  )
}

function Rest({ label, name, value, onChange }: { label: string; name: string; value: number; onChange: (seconds: number) => void }) {
  return (
    <label className="block text-[13px] text-muted">
      {label}
      <select value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={`${label}, ${name}`} className="mt-1 block h-10 rounded-lg bg-surface px-2 text-[15px] font-medium text-ink">
        {[...new Set([...RESTS, value])].sort((a, b) => a - b).map((s) => <option key={s} value={s}>{restText(s)}</option>)}
      </select>
    </label>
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

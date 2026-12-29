import { useState } from 'react'
import { exerciseById } from '../data'
import { useStore } from '../state/store'
import { amountText } from './goals'
import { ExportButton } from './ExportButton'
import { CloseIcon } from './FocusCard'
import { blockNames, blockSeconds, dayName, daySeconds, minutes, restOf, RESTS, restText, SETS, setsIn, WARM_UP, type Block, type Day, type Step } from './plan'
import { Stepper } from './Stepper'
import { copyTarget, useWorkout } from './store'

const quiet = 'min-h-10 rounded-lg px-3 text-sm font-medium text-muted hover:bg-surface hover:text-ink'

export function DayPlan({ day }: { day: Day }) {
  const { days, goal, renameDay, copyDay, removeDay, joinNext, evaluate } = useWorkout()
  const copyTo = copyTarget({ days, dayId: day.id })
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
        {!empty && copyTo && <button className={quiet} onClick={copyDay}>Copy to {copyTo === 'new' ? 'a new day' : dayName(copyTo)}</button>}
        {(days.length > 1 || !empty) && (
          <button className={quiet} onBlur={() => setSure(false)} onClick={() => (sure || empty ? removeDay() : setSure(true))}>
            {sure ? `Yes, ${days.length > 1 ? 'delete' : 'clear'} it` : days.length > 1 ? 'Delete day' : 'Clear day'}
          </button>
        )}
      </div>

      {empty ? (
        <p className="mt-2 max-w-prose text-[15px] leading-normal text-muted">
          Pick a body part, flip through its exercises and add the ones you like. They show up here.
        </p>
      ) : (
        <>
          <p className="mt-1 text-[15px] leading-normal" role="status">
            <span className="font-semibold">About {minutes(daySeconds(day, goal))}</span>
            <span className="text-muted"> for {sets} {sets === 1 ? 'set' : 'sets'}, with a {WARM_UP / 60} min warm-up, rest and moving between exercises.</span>
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button className="min-h-10 rounded-lg bg-ink px-3.5 text-sm font-semibold text-ground hover:bg-ink/90" onClick={() => evaluate(true)}>Evaluation</button>
            <ExportButton days={[day]} label="Export PDF" />
          </div>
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
  const { goal, changeBlock, moveBlock, splitBlock, intoBlock, setIntoBlock } = useWorkout()
  const adding = intoBlock === block.id
  const label = name ?? exerciseById.get(block.steps[0]!.exerciseId)!.name
  const order = <MoveButtons label={label} first={first} last={last} onMove={(by) => moveBlock(block.id, by)} />
  const sets = (
    <Stepper label={name ? 'Rounds' : 'Sets'} name={`${name ? 'Rounds' : 'Sets'} of ${label}`} value={block.sets} min={SETS[0]} max={SETS[1]} onChange={(n) => changeBlock(block.id, { sets: n })} />
  )
  const rest = <Rest label={name ? 'Rest after a round' : 'Rest'} name={label} value={restOf(block, goal)} onChange={(n) => changeBlock(block.id, { rest: n })} />

  if (!name) return <StepRow step={block.steps[0]!} time={blockSeconds(block, goal)} order={order} sets={sets} rest={rest} />

  const pick = () => {
    setIntoBlock(adding ? null : block.id)
    if (!adding) requestAnimationFrame(() => document.getElementById('add-exercises')?.scrollIntoView({ block: 'start' }))
  }
  return (
    <section aria-label={name} className={`rounded-xl border bg-surface/50 p-3 sm:p-4 ${adding ? 'border-ink' : 'border-line'}`}>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div className="min-w-32 flex-1">
          <h3 className="text-lg leading-tight font-bold">{name}</h3>
          <p className="mt-0.5 text-sm leading-snug text-muted">One set of each, then rest. About {minutes(blockSeconds(block, goal))}</p>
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
  const { goal, toggleExercise } = useWorkout()
  const openExercise = useStore((s) => s.openExercise)
  const e = exerciseById.get(step.exerciseId)!
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-2.5">
      <div>
        <button className="text-left leading-snug font-semibold hover:underline" title="See how to do it" onClick={() => openExercise(e.id)}>
          {e.name}
        </button>
        <p className="text-sm text-muted">{amountText(e, goal)}{time !== undefined && `, about ${minutes(time)}`}</p>
      </div>
      <div className="flex items-center self-start">
        {order}
        <button aria-label={`Remove ${e.name}`} className="grid size-10 place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink" onClick={() => toggleExercise(e.id)}>
          <CloseIcon />
        </button>
      </div>
      {sets && <div className="col-span-2 flex flex-wrap items-end gap-x-4 gap-y-2">{sets}{rest}</div>}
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

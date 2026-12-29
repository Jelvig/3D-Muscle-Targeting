import { useEffect, useMemo, useRef, useState } from 'react'
import { exerciseById, muscleById, sideOf, topTarget, type Exercise } from '../data'
import { search } from '../data/search'
import { DemoView } from '../demos/DemoView'
import { highlightsFor, targetsFor } from '../demos/highlights'
import { gearText, showingGear } from '../exercises/gear'
import { ownedSet } from '../exercises/recommend'
import { useStore } from '../state/store'
import { CloseIcon } from './FocusCard'
import { amountText, weightText } from './goals'
import { exercisesFor, partById, partOf, PARTS } from './parts'
import { blockNames, dayName, itemsOf, SETS, START_SETS, type Day } from './plan'
import { Stepper } from './Stepper'
import { useWorkout } from './store'

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Body parts on the left, or in a row on small screens. */
export function PartList({ day }: { day: Day }) {
  const { partId, find, openPart, setFind } = useWorkout()
  const planned = useMemo(() => {
    const count = new Map<string, number>()
    for (const { exerciseId } of itemsOf(day)) {
      const { id } = partOf(topTarget(exerciseById.get(exerciseId)!))
      count.set(id, (count.get(id) ?? 0) + 1)
    }
    return count
  }, [day])
  return (
    <nav aria-label="Body parts" className="min-w-0 lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-line lg:p-3">
      <div className="relative mb-2 max-lg:mx-4">
        <input
          type="search"
          value={find}
          onChange={(e) => setFind(e.target.value)}
          aria-label="Search exercises"
          placeholder="Search"
          autoComplete="off"
          enterKeyHint="search"
          className="min-h-11 w-full rounded-lg bg-surface pr-10 pl-3 text-base text-ink placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
        />
        {find && (
          <button aria-label="Clear the search" className="absolute top-0.5 right-0.5 grid size-10 place-items-center rounded-lg text-muted hover:text-ink" onClick={() => setFind('')}>
            <CloseIcon />
          </button>
        )}
      </div>
      <ul className="flex gap-1.5 scroll-row max-lg:px-4 lg:flex-col lg:gap-0.5">
        {PARTS.map(({ id, label }) => {
          const on = !find.trim() && partId === id
          return (
            <li key={id} className="shrink-0">
              <button aria-pressed={on} className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-[15px] font-medium lg:min-h-10 ${on ? 'bg-ink text-ground' : 'text-muted hover:bg-raised hover:text-ink max-lg:bg-surface'}`} onClick={() => openPart(id)}>
                {label}
                {planned.has(id) && <span className="text-sm font-normal opacity-75" aria-label={`${planned.get(id)} in this day`}>{planned.get(id)}</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** One exercise at a time, with arrows to go through the rest. */
export function Chooser({ day }: { day: Day }) {
  const { partId, find } = useWorkout()
  const { equipment, level, toggleFullGym } = useStore()
  const part = partById.get(partId)!
  const searching = find.trim() !== ''
  const list = useMemo(
    () => (searching ? search(find).exercises.filter((e) => ownedSet(e, equipment)) : exercisesFor(part, equipment, level)),
    [searching, find, part, equipment, level],
  )
  const [openId, setOpenId] = useState<string | null>(null)
  // Another part, or gear that takes the open exercise away, starts from the top of the list.
  const at = Math.max(0, list.findIndex((e) => e.id === openId))
  const exercise = list[at]
  const go = (by: number) => setOpenId(list[(at + by + list.length) % list.length]!.id)

  return (
    <section id="add-exercises" aria-label="Choose exercises" className="min-w-0 scroll-mt-3 p-4 lg:min-h-0 lg:overflow-y-auto lg:p-5">
      {exercise ? (
        <>
          <Card key={exercise.id} exercise={exercise} day={day} place={`${searching ? 'Results' : part.label}, ${at + 1} of ${list.length}`} onGo={list.length > 1 ? go : undefined} />
          {list.length > 1 && <Strip list={list} openId={exercise.id} day={day} onOpen={setOpenId} />}
        </>
      ) : (
        <div role="status" className="grid min-h-60 place-items-center rounded-xl bg-surface p-6 text-center text-[15px] leading-normal text-muted">
          <div>
            <p>{searching ? 'No exercises match with this equipment.' : `Nothing for ${part.label.toLowerCase()} with this equipment.`}</p>
            <button className="mt-3 min-h-11 rounded-lg bg-raised px-4 font-medium text-ink hover:bg-line" onClick={toggleFullGym}>Switch to full gym</button>
          </div>
        </div>
      )}
    </section>
  )
}

function Card({ exercise, day, place, onGo }: { exercise: Exercise; day: Day; place: string; onGo?: (by: number) => void }) {
  const { goal, intoBlock, setIntoBlock, toggleExercise, changeBlock } = useWorkout()
  const equipment = useStore((s) => s.equipment)
  const openExercise = useStore((s) => s.openExercise)
  const [playing] = useState(() => !reducedMotion())
  const [draft, setDraft] = useState(START_SETS)
  const highlights = useMemo(() => highlightsFor(exercise), [exercise])
  const names = blockNames(day)
  const home = day.blocks.find((b) => b.steps.some((s) => s.exerciseId === exercise.id))
  const shared = home && names.get(home.id)
  const target = intoBlock ? names.get(intoBlock) : undefined
  const main = targetsFor(exercise, 'primary').map((t) => muscleById.get(t.muscleId)!.commonName)
  const helpers = targetsFor(exercise, 'secondary').map((t) => muscleById.get(t.muscleId)!.commonName)
  return (
    <article aria-label={exercise.name}>
      {target && (
        <p className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-raised py-1.5 pr-1.5 pl-3 text-[15px]">
          Adding to {target}
          <button className="min-h-9 rounded-md bg-ink px-3 text-sm font-semibold text-ground" onClick={() => setIntoBlock(null)}>Done</button>
        </p>
      )}
      <div className="relative rounded-xl bg-surface">
        <DemoView demo={exercise.demo} gear={showingGear(exercise, equipment, null)} highlights={highlights} from={sideOf(topTarget(exercise))} playing={playing} turnable label={`3D figure doing the ${exercise.name}, with the working muscles lit up`} className="h-64 w-full lg:h-72" />
        <p className="pointer-events-none absolute top-3 left-3.5 text-sm text-muted" role="status">{place}</p>
        {onGo && (
          <>
            <Arrow label="Previous exercise" side="left-2" d="M8 1.5 3 6l5 4.5" onClick={() => onGo(-1)} />
            <Arrow label="Next exercise" side="right-2" d="m4 1.5 5 4.5-5 4.5" onClick={() => onGo(1)} />
          </>
        )}
      </div>
      <h2 className="wide mt-4 text-2xl leading-tight font-bold">{exercise.name}</h2>
      <p className="mt-1 text-sm leading-snug text-muted">{exercise.difficulty} · {gearText(exercise)}</p>
      <p className="mt-2 text-[15px] leading-snug">
        <span className="text-work">{main.join(', ')}</span>
        {helpers.length > 0 && <span className="text-muted">, with help from {helpers.join(', ').toLowerCase()}</span>}
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-3">
        <Stepper
          label={shared ? `Rounds of ${shared}` : 'Sets'}
          name={`Sets of ${exercise.name} to do`}
          value={home?.sets ?? draft}
          min={SETS[0]}
          max={SETS[1]}
          onChange={(sets) => (home ? changeBlock(home.id, { sets }) : setDraft(sets))}
        />
        <div className="text-[13px] text-muted">
          Each set
          <p className="mt-1 flex min-h-10 items-center text-lg leading-tight font-semibold text-ink">{amountText(exercise, goal)}</p>
        </div>
      </div>
      <p className="mt-2 max-w-prose text-sm leading-normal text-muted">{weightText(exercise, goal)}{exercise.setup && ` ${exercise.setup}`}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        <button aria-pressed={!!home} className={`min-h-12 flex-1 rounded-lg px-4 text-base font-semibold ${home ? 'bg-raised text-muted hover:text-ink' : 'bg-ink text-ground hover:bg-ink/90'}`} onClick={() => toggleExercise(exercise.id, draft)}>
          {home ? `In ${dayName(day)}. Remove it` : `Add to ${target ?? dayName(day)}`}
        </button>
        <button className="min-h-12 rounded-lg bg-surface px-4 text-[15px] font-medium hover:bg-raised" onClick={() => openExercise(exercise.id)}>How to do it</button>
      </div>
    </article>
  )
}

function Arrow({ label, side, d, onClick }: { label: string; side: string; d: string; onClick: () => void }) {
  return (
    <button aria-label={label} className={`absolute top-1/2 grid h-16 w-12 -translate-y-1/2 place-items-center rounded-lg bg-raised/90 hover:bg-line ${side}`} onClick={onClick}>
      <svg viewBox="0 0 12 12" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
    </button>
  )
}

/** Every exercise in the list, to jump straight to one. */
function Strip({ list, openId, day, onOpen }: { list: Exercise[]; openId: string; day: Day; onOpen: (id: string) => void }) {
  const equipment = useStore((s) => s.equipment)
  const row = useRef<HTMLUListElement>(null)
  const added = new Set(itemsOf(day).map((i) => i.exerciseId))
  // Moves the row alone. scrollIntoView would drag the page along on a phone.
  useEffect(() => {
    const ul = row.current
    const on = ul?.querySelector<HTMLElement>('[aria-current]')?.parentElement
    if (ul && on) ul.scrollLeft = on.offsetLeft - (ul.clientWidth - on.offsetWidth) / 2
  }, [openId, list])
  return (
    <ul ref={row} aria-label="All of these exercises" className="relative -mx-4 mt-5 flex gap-2 scroll-row px-4 pb-1 lg:-mx-5 lg:px-5">
      {list.map((e) => (
        <li key={e.id} className="w-28 shrink-0">
          <button aria-current={e.id === openId || undefined} className={`h-full w-full rounded-xl border p-1.5 text-left ${e.id === openId ? 'border-ink bg-raised' : 'border-transparent bg-surface hover:bg-raised'}`} onClick={() => onOpen(e.id)}>
            <Still exercise={e} equipment={equipment} />
            <span className="mt-1 block text-[13px] leading-tight font-medium">{e.name}</span>
            {added.has(e.id) && <span className="block text-[13px] text-muted">Added</span>}
          </button>
        </li>
      ))}
    </ul>
  )
}

function Still({ exercise, equipment }: { exercise: Exercise; equipment: Parameters<typeof showingGear>[1] }) {
  const highlights = useMemo(() => highlightsFor(exercise), [exercise])
  return <DemoView demo={exercise.demo} gear={showingGear(exercise, equipment, null)} highlights={highlights} from={sideOf(topTarget(exercise))} playing={false} label="" className="h-20 w-full" />
}

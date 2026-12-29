import { useEffect, useRef } from 'react'
import { BodyViewport } from '../body3d/BodyViewport'
import { ViewControls } from '../body3d/ViewControls'
import { CloseIcon, FocusCard } from './FocusCard'
import { Legend } from './Legend'
import { LoadList } from './LoadList'
import { dayName, mostlyWorks, type Day } from './plan'
import { useWorkout } from './store'
import { useItems } from './useLoads'

/** What a day, or the whole week, works most, on the body and as a list. */
export function Evaluation({ day }: { day: Day }) {
  const { days, wholePlan, setWholePlan, evaluate } = useWorkout()
  const box = useRef<HTMLDialogElement>(null)
  const top = mostlyWorks(useItems())
  useEffect(() => box.current?.showModal(), [])
  const scope = (on: boolean) => `min-h-10 rounded-md px-3 text-sm font-medium ${on ? 'bg-ink text-ground' : 'text-muted hover:text-ink'}`
  return (
    <dialog ref={box} aria-label="Evaluation" className="m-auto h-dvh max-h-none w-dvw max-w-none bg-ground text-ink backdrop:bg-black/70 lg:h-[92dvh] lg:w-[min(94dvw,1240px)] lg:rounded-2xl lg:border lg:border-line" onClose={() => evaluate(false)}>
      <div className="flex h-full flex-col">
        <header className="flex shrink-0 items-start gap-3 border-b border-line p-4 lg:px-5">
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <h2 className="wide text-xl leading-tight font-bold lg:text-2xl">
              {wholePlan ? 'Your week' : dayName(day)} {top ? `mostly works ${top}` : 'has no exercises yet'}
            </h2>
            {days.length > 1 && (
              <div role="group" aria-label="What to evaluate" className="flex rounded-lg bg-surface p-1">
                <button aria-pressed={!wholePlan} className={scope(!wholePlan)} onClick={() => setWholePlan(false)}>{dayName(day)}</button>
                <button aria-pressed={wholePlan} className={scope(wholePlan)} onClick={() => setWholePlan(true)}>Whole week</button>
              </div>
            )}
          </div>
          <button aria-label="Close the evaluation" className="grid size-11 shrink-0 place-items-center rounded-lg bg-surface text-muted hover:text-ink" onClick={() => box.current?.close()}>
            <CloseIcon />
          </button>
        </header>
        <div className="min-h-0 flex-1 max-lg:overflow-y-auto lg:flex">
          <div className="relative max-lg:h-[56dvh] lg:min-w-0 lg:flex-1">
            <BodyViewport />
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between gap-3 p-3 lg:p-4">
              <div className="flex"><ViewControls /></div>
              <div className="flex min-w-0 items-end gap-3 max-lg:flex-col-reverse max-lg:items-stretch">
                <Legend />
                <FocusCard />
              </div>
            </div>
          </div>
          <LoadList className="max-lg:m-3 lg:m-4 lg:w-80 lg:shrink-0" />
        </div>
      </div>
    </dialog>
  )
}

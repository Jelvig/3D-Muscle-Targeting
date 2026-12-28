import { useEffect, useRef } from 'react'
import { loadStage } from '../demos/stage'
import { Credits } from '../exercises/Credits'
import { useStore } from '../state/store'
import { DayPlan } from './DayPlan'
import { LoadList } from './LoadList'
import { ExportButton } from './ExportButton'
import { dayName, daySeconds, itemsOf, minutes, setsIn } from './plan'
import { Picker } from './Picker'
import { useWorkout } from './store'

/** Days, the exercises in the open one, and the exercises to pick from. */
export function Planner() {
  const { days, dayId, wholePlan, openDay, addDay, setWholePlan } = useWorkout()
  const modelReady = useStore((s) => s.modelReady)
  const openTab = useRef<HTMLButtonElement>(null)
  const day = days.find((d) => d.id === dayId)!
  const total = days.reduce((sum, d) => sum + daySeconds(d), 0)

  // Fetch the demo body once the main one is up, so the pictures appear at once.
  useEffect(() => {
    if (modelReady) loadStage().catch(() => {})
  }, [modelReady])

  // A new day can land outside the row when there are many.
  useEffect(() => {
    openTab.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [dayId, wholePlan])

  const chip = (on: boolean) => `min-h-11 shrink-0 rounded-lg px-3.5 text-left text-[15px] leading-tight font-medium ${on ? 'bg-ink text-ground' : 'bg-surface hover:bg-raised'}`
  return (
    <aside aria-label="Workout plan" className="min-h-0 flex-1 overflow-y-auto border-t border-line bg-ground lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(340px,34%)] lg:overflow-hidden">
      <div className="p-4 lg:min-h-0 lg:overflow-y-auto lg:p-5">
        <div role="group" aria-label="Days" className="-mx-4 flex gap-2 scroll-row px-4 py-1 lg:-mx-5 lg:px-5">
          {days.map((d) => {
            const on = !wholePlan && d.id === dayId
            return (
              <button key={d.id} ref={on ? openTab : undefined} aria-pressed={on} className={chip(on)} onClick={() => openDay(d.id)}>
                {dayName(d)}
                {d.blocks.length > 0 && <span className={`ml-2 text-sm font-normal ${on ? 'text-ground/70' : 'text-muted'}`}>{minutes(daySeconds(d))}</span>}
              </button>
            )
          })}
          {days.length > 1 && (
            <button ref={wholePlan ? openTab : undefined} aria-pressed={wholePlan} className={chip(wholePlan)} onClick={() => setWholePlan(true)}>
              All days
              {total > 0 && <span className={`ml-2 text-sm font-normal ${wholePlan ? 'text-ground/70' : 'text-muted'}`}>{minutes(total)}</span>}
            </button>
          )}
          <button className="min-h-11 shrink-0 rounded-lg border border-line px-3.5 text-[15px] font-medium text-muted hover:text-ink" onClick={addDay}>
            Add a day
          </button>
        </div>
        {wholePlan ? <WholePlan total={total} /> : <DayPlan key={day.id} day={day} />}
        <LoadList className="mt-6 lg:hidden" />
        <div className="max-lg:hidden"><Credits /></div>
      </div>
      <div className="border-line p-4 max-lg:border-t lg:min-h-0 lg:overflow-y-auto lg:border-l lg:p-5">
        <Picker day={day} />
        <div className="lg:hidden"><Credits /></div>
      </div>
    </aside>
  )
}

function WholePlan({ total }: { total: number }) {
  const { days, openDay } = useWorkout()
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="wide text-2xl leading-tight font-bold">All days together</h2>
        {total > 0 && <ExportButton days={days} label="Export all days as PDF" />}
      </div>
      <p className="mt-1.5 text-[15px] leading-normal text-muted">
        {total ? `About ${minutes(total)} of training. The body shows the load from every day added up.` : 'Add exercises to a day and the body shows the load from all of them.'}
      </p>
      <ul className="mt-4 divide-y divide-line">
        {days.map((d) => (
          <li key={d.id}>
            <button className="flex min-h-14 w-full items-center justify-between gap-4 py-2.5 text-left hover:text-ink" onClick={() => openDay(d.id)}>
              <span>
                <span className="block font-semibold">{dayName(d)}</span>
                <span className="text-sm text-muted">{d.blocks.length === 0 ? 'No exercises yet' : `${itemsOf(d).length} ${itemsOf(d).length === 1 ? 'exercise' : 'exercises'}, ${setsIn(d)} sets`}</span>
              </span>
              {d.blocks.length > 0 && <span className="shrink-0 text-[15px]">{minutes(daySeconds(d))}</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

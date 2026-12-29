import { useEffect, useRef } from 'react'
import { loadStage } from '../demos/stage'
import { Credits } from '../exercises/Credits'
import { Chooser, PartList } from './Chooser'
import { DayPlan } from './DayPlan'
import { Evaluation } from './Evaluation'
import { ExportButton } from './ExportButton'
import { dayName, daySeconds, minutes } from './plan'
import { Setup } from './Setup'
import { useWorkout } from './store'

/** My week: the setup on top, then body parts, the exercise to look at, and the open day. */
export function Planner() {
  const { days, dayId, goal, evaluating, openDay } = useWorkout()
  const openTab = useRef<HTMLButtonElement>(null)
  const day = days.find((d) => d.id === dayId)!

  useEffect(() => {
    loadStage().catch(() => {})
  }, [])

  // The open day can sit outside the row when there are many.
  useEffect(() => {
    openTab.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [dayId])

  return (
    <main className="flex min-h-0 flex-1 flex-col max-lg:overflow-y-auto">
      <div className="shrink-0 p-4 lg:px-5"><Setup /></div>
      <div className="flex shrink-0 items-center gap-3 border-y border-line px-4 py-2.5 max-sm:flex-wrap lg:px-5">
        <div role="group" aria-label="Days" className="flex min-w-0 flex-1 gap-2 scroll-row p-0.5 max-sm:basis-full">
          {days.map((d) => {
            const on = d.id === dayId
            return (
              <button key={d.id} ref={on ? openTab : undefined} aria-pressed={on} className={`min-h-11 shrink-0 rounded-lg px-3.5 text-left text-[15px] leading-tight font-medium ${on ? 'bg-ink text-ground' : 'bg-surface hover:bg-raised'}`} onClick={() => openDay(d.id)}>
                {dayName(d)}
                {d.blocks.length > 0 && <span className={`ml-2 text-sm font-normal ${on ? 'text-ground/70' : 'text-muted'}`}>{minutes(daySeconds(d, goal))}</span>}
              </button>
            )
          })}
        </div>
        {days.filter((d) => d.blocks.length).length > 1 && <ExportButton days={days} label="Export the week" />}
      </div>
      <div className="lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[180px_minmax(0,1fr)_minmax(360px,38%)] max-lg:pt-4">
        <PartList day={day} />
        <Chooser day={day} />
        <aside aria-label="Plan for the day" className="border-line px-4 pt-1 pb-4 max-lg:border-t lg:min-h-0 lg:overflow-y-auto lg:border-l lg:px-5">
          <DayPlan key={day.id} day={day} />
          <Credits />
        </aside>
      </div>
      {evaluating && <Evaluation day={day} />}
    </main>
  )
}

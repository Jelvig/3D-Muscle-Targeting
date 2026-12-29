import type { ReactNode } from 'react'
import { EQUIPMENT_IDS, equipmentLabels } from '../data'
import { EquipmentIcon } from '../equipment/icons'
import { isFullGym, useStore } from '../state/store'
import { GOALS, goals } from './goals'
import { dayName } from './plan'
import { useWorkout } from './store'

const COUNTS = [
  { count: 3, label: '1 to 3', on: (n: number) => n <= 3 },
  ...[4, 5, 6, 7].map((count) => ({ count, label: String(count), on: (n: number) => n === count })),
]

const choice = (on: boolean) => (on ? 'bg-ink text-ground' : 'text-muted hover:bg-raised hover:text-ink')

/** How many days, what for, and with what. Everything below follows from these. */
export function Setup() {
  const { days, aside, goal, setDayCount, setGoal } = useWorkout()
  const { equipment, toggleEquipment, toggleFullGym } = useStore()
  const full = isFullGym(equipment)
  return (
    <section aria-label="Your week" className="grid gap-x-8 gap-y-3 lg:grid-cols-[auto_1fr]">
      <Group label="Days a week">
        {COUNTS.map(({ count, label, on }) => (
          <button key={count} aria-pressed={on(days.length)} className={`min-h-11 min-w-11 rounded-lg px-3 text-[15px] font-semibold max-sm:flex-1 ${choice(on(days.length))}`} onClick={() => setDayCount(count)}>
            {label}
          </button>
        ))}
      </Group>
      <Group label="Goal">
        {GOALS.map((g) => (
          <button key={g} aria-pressed={goal === g} className={`min-h-11 rounded-lg px-3.5 py-1 text-left leading-tight max-sm:flex-1 max-sm:px-2.5 ${choice(goal === g)}`} onClick={() => setGoal(g)}>
            <span className="block text-[15px] font-semibold">{goals[g].label}</span>
            <span className="block text-[13px] opacity-80">{goals[g].hint}</span>
          </button>
        ))}
      </Group>
      <div className="min-w-0 lg:col-span-2">
        <Group label="Equipment" scroll>
          <button aria-pressed={full} className={`min-h-11 shrink-0 rounded-lg px-3.5 text-sm font-semibold ${choice(full)}`} onClick={toggleFullGym}>
            Full gym
          </button>
          <span className="my-2 w-px shrink-0 bg-line" aria-hidden="true" />
          {EQUIPMENT_IDS.map((id) => (
            <button key={id} aria-pressed={equipment.has(id)} className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium ${choice(equipment.has(id))}`} onClick={() => toggleEquipment(id)}>
              <EquipmentIcon id={id} />
              {equipmentLabels[id]}
            </button>
          ))}
        </Group>
      </div>
      {aside.length > 0 && (
        <p className="text-sm text-muted lg:col-span-2" role="status">
          {aside.map(dayName).join(', ')} {aside.length === 1 ? 'is' : 'are'} set aside. Pick more days to bring {aside.length === 1 ? 'it' : 'them'} back.
        </p>
      )}
    </section>
  )
}

function Group({ label, scroll, children }: { label: string; scroll?: boolean; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <h2 className="mb-1.5 text-sm font-medium text-muted">{label}</h2>
      <div role="group" aria-label={label} className={`flex w-fit max-w-full gap-1 rounded-xl bg-surface p-1 max-sm:w-full ${scroll ? 'scroll-row' : ''}`}>
        {children}
      </div>
    </div>
  )
}

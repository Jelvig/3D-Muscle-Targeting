import { BodyViewport } from './body3d/BodyViewport'
import { ViewControls } from './body3d/ViewControls'
import { Calories } from './calories/Calories'
import { EquipmentBar } from './equipment/EquipmentBar'
import { SidePanel } from './exercises/SidePanel'
import { useStore, type Tab } from './state/store'
import { Planner } from './workout/Planner'

const tabs: [Tab, string][] = [
  ['exercises', 'Exercises'],
  ['week', 'My week'],
  ['calories', 'Calories'],
]

export function App() {
  const { tab, setTab } = useStore()
  return (
    <div className="flex h-dvh flex-col">
      <header className="flex shrink-0 items-center gap-6 border-b border-line px-3 lg:px-5">
        <h1 className="wide text-lg leading-none font-bold max-sm:sr-only">Muscle & Exercise Atlas</h1>
        <nav aria-label="Main" className="flex max-sm:flex-1">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              aria-current={tab === id ? 'page' : undefined}
              className={`-mb-px min-h-12 border-b-2 px-4 text-[15px] font-semibold max-sm:flex-1 max-sm:px-2 ${tab === id ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>
      {tab === 'week' ? <Planner /> : tab === 'calories' ? <Calories /> : <Exercises />}
    </div>
  )
}

function Exercises() {
  const { panelOpen, setPanelOpen } = useStore()
  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <main className={`relative min-w-0 ${panelOpen ? 'h-[48dvh] shrink-0 lg:h-auto lg:flex-1' : 'flex-1'}`}>
        <BodyViewport />
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between gap-3 p-3 lg:p-5">
          <div className="flex">
            <ViewControls />
          </div>
          <div className="flex min-w-0 items-end justify-center">
            <EquipmentBar />
          </div>
        </div>
        <PanelToggle open={panelOpen} onToggle={() => setPanelOpen(!panelOpen)} />
      </main>
      {panelOpen && <SidePanel />}
    </div>
  )
}

/** The handle on the edge between the body and the panel, which sits beside it, or below it on small screens. */
function PanelToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      className={`absolute z-10 grid place-items-center rounded-lg bg-surface text-muted hover:text-ink max-lg:right-3 max-lg:bottom-0 max-lg:h-7 max-lg:w-14 max-lg:translate-y-1/2 lg:top-1/2 lg:right-0 lg:h-16 lg:w-7 lg:-translate-y-1/2 lg:rounded-r-none ${open ? '' : 'max-lg:-translate-y-1!'}`}
      aria-expanded={open}
      aria-label={`${open ? 'Hide' : 'Show'} the exercise panel`}
      onClick={onToggle}
    >
      <svg viewBox="0 0 12 12" className={`size-3 max-lg:rotate-90 ${open ? '' : 'scale-x-[-1]'}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="m4 1.5 5 4.5-5 4.5" />
      </svg>
    </button>
  )
}

import { BodyViewport } from './body3d/BodyViewport'
import { ViewControls } from './body3d/ViewControls'
import { EquipmentBar } from './equipment/EquipmentBar'
import { ExercisePanel } from './exercises/ExercisePanel'
import { useStore } from './state/store'

export function App() {
  const panelOpen = useStore((s) => s.panelOpen)
  const setPanelOpen = useStore((s) => s.setPanelOpen)

  return (
    <div className="flex h-dvh flex-col lg:flex-row">
      <main className={`relative min-w-0 lg:h-auto lg:flex-1 ${panelOpen ? 'h-[52dvh] shrink-0' : 'flex-1'}`}>
        <BodyViewport />
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between gap-3 p-3 lg:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="wide text-lg leading-none font-bold lg:text-xl max-lg:sr-only">Muscle & Exercise Atlas</h1>
            <ViewControls />
          </div>
          <div className="flex min-w-0 justify-center">
            <EquipmentBar />
          </div>
        </div>
        <button
          className="absolute z-10 grid place-items-center rounded-lg bg-surface text-muted hover:text-ink max-lg:right-3 max-lg:-bottom-0 max-lg:h-7 max-lg:w-14 max-lg:translate-y-1/2 lg:top-1/2 lg:right-0 lg:h-16 lg:w-7 lg:-translate-y-1/2 lg:rounded-r-none"
          aria-expanded={panelOpen}
          aria-label={panelOpen ? 'Hide the exercise panel' : 'Show the exercise panel'}
          onClick={() => setPanelOpen(!panelOpen)}
        >
          <svg viewBox="0 0 12 12" className={`size-3 max-lg:rotate-90 ${panelOpen ? '' : 'scale-x-[-1]'}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="m4 1.5 5 4.5-5 4.5" />
          </svg>
        </button>
      </main>
      {panelOpen && (
        <aside aria-label="Exercises" className="min-h-0 overflow-y-auto border-line bg-ground max-lg:flex-1 max-lg:border-t lg:w-[30%] lg:max-w-[480px] lg:min-w-[380px] lg:border-l">
          <ExercisePanel />
        </aside>
      )}
    </div>
  )
}

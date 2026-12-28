import { muscleById } from '../data'
import { useStore } from '../state/store'
import { LEVEL_COLORS } from './heat'
import { sourcesOf } from './plan'
import { useWorkout } from './store'
import { useItems, useLoads } from './useLoads'

/** Why the picked muscle has its colour, and a way to give it more work. */
export function FocusCard() {
  const { focusId, focus, setFind } = useWorkout()
  const setPanelOpen = useStore((s) => s.setPanelOpen)
  const items = useItems()
  const load = useLoads().find((l) => l.id === focusId)
  if (!load) return null
  const muscle = muscleById.get(load.id)!
  const sources = sourcesOf(items, load.id)
  const findMore = () => {
    setPanelOpen(true)
    setFind(muscle.commonName)
    // The picker sits below the plan on small screens. Wait for it if the panel was closed.
    requestAnimationFrame(() => document.getElementById('add-exercises')?.scrollIntoView({ block: 'start' }))
  }
  return (
    <section aria-live="polite" aria-label={`Load on ${muscle.commonName}`} className="pointer-events-auto relative w-72 rounded-xl bg-surface p-3 pr-11 max-lg:w-full">
      <h2 className="flex items-center gap-2 leading-tight font-semibold">
        <span className="h-3 w-5 shrink-0 rounded-sm" style={{ background: LEVEL_COLORS[load.level] }} />
        {muscle.commonName}: {load.level.toLowerCase()}
      </h2>
      <p className="mt-1 line-clamp-2 text-sm leading-snug text-muted">
        {sources.length ? `From ${sources.map((s) => s.name).join(', ')}` : 'Nothing in this plan works it.'}
      </p>
      <button className="mt-1.5 min-h-8 text-sm font-medium underline decoration-line underline-offset-4 hover:decoration-ink" onClick={findMore}>
        Find exercises for it
      </button>
      <button aria-label="Close" className="absolute top-1 right-1 grid size-9 place-items-center rounded-lg text-muted hover:text-ink" onClick={() => focus(null)}>
        <CloseIcon />
      </button>
    </section>
  )
}

export const CloseIcon = () => (
  <svg viewBox="0 0 12 12" className="size-3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <path d="m2 2 8 8M10 2l-8 8" />
  </svg>
)

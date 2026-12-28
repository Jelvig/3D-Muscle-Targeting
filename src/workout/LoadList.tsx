import { Fragment } from 'react'
import { muscleById } from '../data'
import { LEVEL_COLORS } from './heat'
import { useWorkout } from './store'
import { useLoads } from './useLoads'

/** Every loaded muscle, heaviest first, and the ones the plan misses. */
export function LoadList({ className = '' }: { className?: string }) {
  const loads = useLoads()
  const focusId = useWorkout((s) => s.focusId)
  const focus = useWorkout((s) => s.focus)
  const worked = loads.filter((l) => l.load > 0)
  const groups = (['muscle', 'tendon'] as const).map((type) => ({ type, items: worked.filter((l) => muscleById.get(l.id)!.type === type) }))
  const missed = loads.filter((l) => l.load === 0 && muscleById.get(l.id)!.type === 'muscle')
  if (!worked.length) return null
  return (
    <section aria-label="Load on each muscle" className={`pointer-events-auto overflow-y-auto rounded-xl bg-surface/90 p-2 backdrop-blur ${className}`}>
      {groups.map(({ type, items }) => items.length > 0 && (
        <Fragment key={type}>
          {type === 'tendon' && <h3 className="px-2 pt-3 pb-1 text-sm font-medium text-muted">Tendons</h3>}
          <ul>
            {items.map(({ id, share, level }) => (
              <li key={id}>
                <button
                  aria-pressed={focusId === id}
                  className={`grid w-full grid-cols-[1fr_4.5rem_4.25rem] items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm leading-tight ${focusId === id ? 'bg-line' : 'hover:bg-raised'}`}
                  onClick={() => focus(focusId === id ? null : id, true)}
                >
                  <span className="font-medium">{muscleById.get(id)!.commonName}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-raised">
                    <span className="block h-full rounded-full" style={{ width: `${Math.max(6, share * 100)}%`, background: LEVEL_COLORS[level] }} />
                  </span>
                  <span className="text-right text-muted">{level}</span>
                </button>
              </li>
            ))}
          </ul>
        </Fragment>
      ))}
      {missed.length > 0 && (
        <p className="px-2 pt-2 pb-1 text-sm leading-relaxed text-muted">
          No load:{' '}
          {missed.map(({ id }, i) => (
            <span key={id}>
              {i > 0 && ', '}
              <button className="underline decoration-line underline-offset-2 hover:text-ink" onClick={() => focus(id, true)}>
                {muscleById.get(id)!.commonName}
              </button>
            </span>
          ))}
        </p>
      )}
    </section>
  )
}

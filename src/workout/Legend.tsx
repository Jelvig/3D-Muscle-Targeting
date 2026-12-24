import { LEVEL_COLORS } from './heat'
import { LEVELS } from './plan'
import { useWorkout } from './store'

/** What the colours on the body mean. */
export function Legend() {
  // On small screens the card about one muscle takes this place.
  const covered = useWorkout((s) => s.focusId !== null)
  return (
    <ul aria-label="Load colors" className={`pointer-events-auto flex shrink-0 justify-between gap-3 self-start rounded-lg bg-surface/90 px-3 py-2 text-[13px] leading-none backdrop-blur max-lg:self-stretch max-lg:gap-1 max-lg:px-2 lg:flex-col lg:gap-2 ${covered ? 'max-lg:hidden' : ''}`}>
      {[...LEVELS].reverse().map((level) => (
        <li key={level} className="flex items-center gap-2 max-lg:flex-col max-lg:gap-1.5">
          <span className="h-3 w-5 rounded-sm" style={{ background: LEVEL_COLORS[level] }} />
          {level}
        </li>
      ))}
    </ul>
  )
}

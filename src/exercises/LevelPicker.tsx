import { DIFFICULTIES } from '../data'
import { useStore } from '../state/store'

export function LevelPicker() {
  const level = useStore((s) => s.level)
  const setLevel = useStore((s) => s.setLevel)
  return (
    <div role="group" aria-label="Your level" className="flex rounded-xl bg-surface p-1">
      {DIFFICULTIES.map((d) => (
        <button
          key={d}
          aria-pressed={level === d}
          className={`min-h-10 flex-1 rounded-lg px-2 text-[15px] font-medium transition-colors ${level === d ? 'bg-ink text-ground' : 'text-muted hover:text-ink'}`}
          onClick={() => setLevel(d)}
        >
          {d}
        </button>
      ))}
    </div>
  )
}

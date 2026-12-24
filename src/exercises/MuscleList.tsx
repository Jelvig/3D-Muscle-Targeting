import { muscles } from '../data'
import { useStore } from '../state/store'
import { GearFilter } from './GearFilter'
import { LevelPicker } from './LevelPicker'

const groups = [...new Set(muscles.map((m) => m.group))].map((group) => ({
  group,
  items: muscles.filter((m) => m.group === group),
}))

export function MuscleList() {
  const select = useStore((s) => s.select)
  const hover = useStore((s) => s.hover)
  return (
    <div>
      <h2 className="wide text-2xl leading-tight font-bold">Pick a muscle or tendon</h2>
      <p className="mt-1.5 text-[15px] leading-normal text-muted">Click it on the body, or choose it here. <span className="text-tendon">Tendons are aqua</span> and turn <span className="text-tendon-picked">yellow</span> when you pick one.</p>
      <h3 className="mt-5 mb-2 text-sm font-medium text-muted">Your level</h3>
      <LevelPicker />
      {groups.map(({ group, items }) => (
        <section key={group} className="mt-5">
          <h3 className="text-sm font-medium text-muted">{group}</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {items.map((m) => (
              <button
                key={m.id}
                className={`min-h-10 rounded-lg bg-surface px-3 text-[15px] font-medium hover:text-ground ${m.type === 'tendon' ? 'hover:bg-tendon-picked' : 'hover:bg-work'}`}
                onClick={() => { hover(null); select(m.id, true) }}
                onPointerEnter={(e) => e.pointerType === 'mouse' && hover({ id: m.id, part: m.anatomicalName })}
                onPointerLeave={() => hover(null)}
              >
                {m.commonName}
              </button>
            ))}
          </div>
        </section>
      ))}
      <section className="mt-7">
        <h2 className="wide text-2xl leading-tight font-bold">Or browse by equipment</h2>
        <p className="mt-1.5 text-[15px] leading-normal text-muted">See every exercise for it and what each one works.</p>
        <GearFilter />
      </section>
    </div>
  )
}

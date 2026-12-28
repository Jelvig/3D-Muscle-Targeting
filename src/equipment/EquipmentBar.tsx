import { EQUIPMENT_IDS, equipmentLabels } from '../data'
import { useStore } from '../state/store'
import { EquipmentIcon } from './icons'

export function EquipmentBar() {
  const equipment = useStore((s) => s.equipment)
  const toggle = useStore((s) => s.toggleEquipment)
  return (
    <div
      role="group"
      aria-label="Equipment you have"
      className="pointer-events-auto flex min-w-0 items-center gap-1.5 scroll-row rounded-xl bg-surface/90 p-1.5 backdrop-blur xl:flex-wrap xl:justify-center"
    >
      <span className="shrink-0 pr-1 pl-2 text-sm text-muted">I have</span>
      {EQUIPMENT_IDS.map((id) => {
        const on = equipment.has(id)
        return (
          <button
            key={id}
            aria-pressed={on}
            onClick={() => toggle(id)}
            className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors ${on ? 'bg-ink text-ground' : 'text-muted hover:bg-raised hover:text-ink'}`}
          >
            {/* Narrower laptops fit one row without icons. */}
            <EquipmentIcon id={id} className="size-5 xl:max-[1439px]:hidden" />
            {equipmentLabels[id]}
          </button>
        )
      })}
    </div>
  )
}

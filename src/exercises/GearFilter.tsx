import { EQUIPMENT_IDS, equipmentLabels } from '../data'
import { useStore } from '../state/store'

/** Browse every exercise for one piece of equipment, whether or not the user owns it. */
export function GearFilter({ oneRow = false }: { oneRow?: boolean }) {
  const gearFilter = useStore((s) => s.gearFilter)
  const query = useStore((s) => s.query)
  const setQuery = useStore((s) => s.setQuery)
  const compound = query.trim().toLowerCase() === 'compound'
  const setGearFilter = useStore((s) => s.setGearFilter)
  const chip = (on: boolean) => `min-h-10 shrink-0 rounded-lg px-3 text-[15px] font-medium ${on ? 'bg-ink text-ground' : 'bg-surface hover:bg-raised'}`
  return (
    <div role="group" aria-label="Show exercises that use" className={`mt-2 flex gap-2 ${oneRow ? '-mx-5 scroll-row px-5 py-1 lg:-mx-6 lg:px-6' : 'flex-wrap'}`}>
      {EQUIPMENT_IDS.map((id) => (
        <button
          key={id}
          aria-pressed={gearFilter === id}
          className={chip(gearFilter === id)}
          onClick={() => setGearFilter(gearFilter === id ? null : id)}
        >
          {equipmentLabels[id]}
        </button>
      ))}
      <button aria-pressed={compound} className={chip(compound)} onClick={() => setQuery(compound ? '' : 'compound')}>
        Compound lifts
      </button>
    </div>
  )
}

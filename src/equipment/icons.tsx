import type { ReactNode } from 'react'
import type { EquipmentId } from '../data'

const paths: Record<EquipmentId, ReactNode> = {
  bodyweight: <><circle cx="12" cy="4.5" r="2.2" /><path d="M4.5 9.5 12 8.5l7.5 1M12 8.5V14m0 0-3.2 7M12 14l3.2 7" /></>,
  dumbbells: <path d="M8.5 12h7M8.5 7.5v9M5.5 9v6M15.5 7.5v9M18.5 9v6" />,
  kettlebells: <><circle cx="12" cy="15" r="5.8" /><path d="M8.6 10.3 7.8 6a2 2 0 0 1 2-2.4h4.4a2 2 0 0 1 2 2.4l-.8 4.3" /></>,
  barbells: <path d="M1.5 12h21M5 6.5v11M8 8.5v7M19 6.5v11M16 8.5v7" />,
  resistance_bands: <><path d="M7 4.5c-4 3-4 12 0 15M17 4.5c4 3 4 12 0 15" /><path d="M7 4.5c4 4 6 11 10 15M17 4.5c-4 4-6 11-10 15" /></>,
  cables: <><path d="M5 21V3h9M3 21h4M14 3v9.5" /><circle cx="14" cy="4.2" r="1.6" /><path d="M9.5 13h9l-1.2 3h-6.6z" /></>,
  machines: <><path d="M4 21V9m0 6h7l2 6M4 9.5c0-1.2 2.5-1.2 2.5 0V15" /><path d="M15.5 3H21v18h-5.5zM15.5 9H21M15.5 12H21M15.5 15H21M15.5 18H21" /></>,
  pull_up_bar: <path d="M2.5 5h19M8.5 5v5.5M15.5 5v5.5M8.5 10.5 12 13l3.5-2.5M12 13v7.5" />,
  dip_bar: <path d="M3 8.5h7M14 8.5h7M5 8.5V20M19 8.5V20M3 20h4M17 20h4" />,
}

export function EquipmentIcon({ id, className = 'size-5' }: { id: EquipmentId; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {paths[id]}
    </svg>
  )
}

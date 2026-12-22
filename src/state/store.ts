import { create } from 'zustand'
import { EQUIPMENT_IDS, muscleById, type EquipmentId } from '../data'

export type CameraView = 'front' | 'back' | 'left' | 'right' | 'reset'
export type Layer = 'surface' | 'deep'

const EQUIPMENT_KEY = 'muscle-atlas-equipment'

function loadEquipment(): Set<EquipmentId> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(EQUIPMENT_KEY) ?? 'null')
    if (Array.isArray(saved)) return new Set(EQUIPMENT_IDS.filter((id) => saved.includes(id)))
  } catch {
    // Storage can be blocked. The default still works.
  }
  return new Set(['bodyweight'])
}

function saveEquipment(owned: Set<EquipmentId>) {
  try {
    localStorage.setItem(EQUIPMENT_KEY, JSON.stringify([...owned]))
  } catch {
    // Not remembering the choice is fine.
  }
}

/** Links like #glutes open with that muscle selected. */
function muscleFromHash(): string | null {
  const id = location.hash.slice(1).replaceAll('-', '_')
  return muscleById.has(id) ? id : null
}

/** Muscles with no mesh on the surface, or none underneath. Filled in when the model loads. */
interface LayerInfo {
  deepOnly: Set<string>
  surfaceOnly: Set<string>
}

interface AppState {
  selectedId: string | null
  hovered: { id: string; part: string } | null
  equipment: Set<EquipmentId>
  layer: Layer
  showTendons: boolean
  panelOpen: boolean
  camera: { view: CameraView; request: number }
  layerInfo: LayerInfo
  modelReady: boolean
  /** `fromList` also turns the body and switches layer so the muscle can be seen. */
  select: (id: string | null, fromList?: boolean) => void
  hover: (hovered: AppState['hovered']) => void
  toggleEquipment: (id: EquipmentId) => void
  setLayer: (layer: Layer) => void
  toggleTendons: () => void
  setPanelOpen: (open: boolean) => void
  look: (view: CameraView) => void
  setLayerInfo: (info: LayerInfo) => void
}

const BACK = new Set([
  'posterior_deltoid', 'triceps_brachii', 'trapezius', 'latissimus_dorsi', 'rhomboids', 'rotator_cuff',
  'rotator_cuff_tendons', 'erector_spinae', 'glutes', 'hamstrings', 'calves', 'achilles_tendon',
])

function reveal(id: string, s: AppState): Partial<AppState> {
  const layer = s.layerInfo.deepOnly.has(id) ? 'deep' : s.layerInfo.surfaceOnly.has(id) ? 'surface' : s.layer
  return {
    layer,
    showTendons: s.showTendons || muscleById.get(id)?.type === 'tendon',
    camera: { view: BACK.has(id) ? 'back' : 'front', request: s.camera.request + 1 },
  }
}

const initial = muscleFromHash()

export const useStore = create<AppState>((set) => ({
  selectedId: initial,
  hovered: null,
  equipment: loadEquipment(),
  layer: 'surface',
  showTendons: true,
  panelOpen: true,
  camera: { view: 'front', request: 0 },
  layerInfo: { deepOnly: new Set(), surfaceOnly: new Set() },
  modelReady: false,

  select: (id, fromList = false) => {
    history.replaceState(null, '', id ? `#${id.replaceAll('_', '-')}` : location.pathname + location.search)
    set((s) => ({ selectedId: id, ...(id ? { panelOpen: true } : {}), ...(id && fromList ? reveal(id, s) : {}) }))
  },
  hover: (hovered) =>
    set((s) => (s.hovered?.id === hovered?.id && s.hovered?.part === hovered?.part ? s : { hovered })),
  toggleEquipment: (id) =>
    set((s) => {
      const equipment = new Set(s.equipment)
      if (!equipment.delete(id)) equipment.add(id)
      saveEquipment(equipment)
      return { equipment }
    }),
  setLayer: (layer) => set({ layer }),
  toggleTendons: () => set((s) => ({ showTendons: !s.showTendons })),
  setPanelOpen: (panelOpen) => set({ panelOpen }),
  look: (view) => set((s) => ({ camera: { view, request: s.camera.request + 1 } })),
  // A muscle opened from a link is revealed once we know which layer it is on.
  setLayerInfo: (layerInfo) =>
    set((s) => ({ layerInfo, modelReady: true, ...(s.selectedId ? reveal(s.selectedId, { ...s, layerInfo }) : {}) })),
}))

window.addEventListener('hashchange', () => {
  const id = muscleFromHash()
  if (id !== useStore.getState().selectedId) useStore.getState().select(id, true)
})

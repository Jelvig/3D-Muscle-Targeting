import { create } from 'zustand'
import { DIFFICULTIES, EQUIPMENT_IDS, exerciseById, muscleById, sideOf, topTarget, type Difficulty, type EquipmentId } from '../data'
import { load, save } from '../lib/storage'

/** `front` is square on. `full` is the opening view, turned a little. */
export type CameraView = 'full' | 'front' | 'back' | 'upper' | 'lower' | 'arms'
export type Tab = 'exercises' | 'week' | 'calories'
export type Layer = 'surface' | 'deep'

const EQUIPMENT_KEY = 'muscle-atlas-equipment'
const LEVEL_KEY = 'muscle-atlas-level'

function loadEquipment(): Set<EquipmentId> {
  const saved = load(EQUIPMENT_KEY)
  return new Set(Array.isArray(saved) ? EQUIPMENT_IDS.filter((id) => saved.includes(id)) : ['bodyweight'])
}

const loadLevel = (): Difficulty => DIFFICULTIES.find((d) => d === load(LEVEL_KEY)) ?? 'Beginner'

/** Links like #glutes open a muscle, links like #ex-kettlebell-swing open an exercise, and #my-week and #calories open those tabs. */
function fromHash(): { tab: Tab; selectedId: string | null; exerciseId: string | null } {
  const id = location.hash.slice(1).replaceAll('-', '_')
  const exercise = id.replace(/^ex_/, '')
  return {
    // #workout is the address from before the tab was renamed.
    tab: id === 'my_week' || id === 'workout' ? 'week' : id === 'calories' ? 'calories' : 'exercises',
    selectedId: muscleById.has(id) ? id : null,
    exerciseId: id !== exercise && exerciseById.has(exercise) ? exercise : null,
  }
}

function setHash({ selectedId, exerciseId }: { selectedId: string | null; exerciseId: string | null }) {
  const hash = exerciseId ? `#ex-${exerciseId}` : selectedId ? `#${selectedId}` : ''
  history.replaceState(null, '', hash.replaceAll('_', '-') || location.pathname + location.search)
}

/** Muscles with no mesh on the surface, or none underneath. Filled in when the model loads. */
interface LayerInfo {
  deepOnly: Set<string>
  surfaceOnly: Set<string>
}

interface AppState {
  tab: Tab
  selectedId: string | null
  /** An open exercise lights everything it works. `selectedId` keeps the muscle to go back to. */
  exerciseId: string | null
  /** One muscle of the open exercise, lit alone. */
  soloId: string | null
  query: string
  gearFilter: EquipmentId | null
  level: Difficulty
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
  openExercise: (id: string | null) => void
  setTab: (tab: Tab) => void
  setSolo: (id: string | null) => void
  setQuery: (query: string) => void
  setGearFilter: (id: EquipmentId | null) => void
  setLevel: (level: Difficulty) => void
  hover: (hovered: AppState['hovered']) => void
  toggleEquipment: (id: EquipmentId) => void
  /** Everything we have, or back to what was picked before. */
  toggleFullGym: () => void
  setLayer: (layer: Layer) => void
  toggleTendons: () => void
  setPanelOpen: (open: boolean) => void
  look: (view: CameraView) => void
  setLayerInfo: (info: LayerInfo) => void
}

function reveal(id: string, s: AppState): Partial<AppState> {
  const layer = s.layerInfo.deepOnly.has(id) ? 'deep' : s.layerInfo.surfaceOnly.has(id) ? 'surface' : s.layer
  return {
    layer,
    showTendons: s.showTendons || muscleById.get(id)?.type === 'tendon',
    camera: { view: sideOf(id), request: s.camera.request + 1 },
  }
}

/** Turn to the side of the exercise's top muscle and show everything it works. */
function revealExercise(id: string, s: AppState): Partial<AppState> {
  return {
    layer: 'surface',
    showTendons: true,
    camera: { view: sideOf(topTarget(exerciseById.get(id)!)), request: s.camera.request + 1 },
  }
}

export const isFullGym = (equipment: ReadonlySet<EquipmentId>) => EQUIPMENT_IDS.every((id) => equipment.has(id))
let beforeFullGym = new Set<EquipmentId>(['bodyweight'])

const initial = fromHash()

export const useStore = create<AppState>((set) => ({
  ...initial,
  soloId: null,
  query: '',
  gearFilter: null,
  level: loadLevel(),
  hovered: null,
  equipment: loadEquipment(),
  layer: 'surface',
  showTendons: true,
  panelOpen: true,
  camera: { view: 'full', request: 0 },
  layerInfo: { deepOnly: new Set(), surfaceOnly: new Set() },
  modelReady: false,

  select: (id, fromList = false) => {
    setHash({ selectedId: id, exerciseId: null })
    set((s) => ({ tab: 'exercises', selectedId: id, exerciseId: null, soloId: null, ...(id ? { panelOpen: true, query: '', gearFilter: null } : {}), ...(id && fromList ? reveal(id, s) : {}) }))
  },
  openExercise: (id) =>
    set((s) => {
      setHash({ selectedId: s.selectedId, exerciseId: id })
      const back = s.selectedId ? reveal(s.selectedId, s) : {}
      return { tab: 'exercises', exerciseId: id, soloId: null, panelOpen: true, ...(id ? revealExercise(id, s) : back) }
    }),
  // Each tab keeps its place, and the body turns back to a view that suits it.
  setTab: (tab) =>
    set((s) => {
      if (tab === s.tab) return s
      if (tab === 'week') {
        history.replaceState(null, '', '#my-week')
        return { tab, hovered: null, layer: 'surface', showTendons: true, camera: { view: 'full', request: s.camera.request + 1 } }
      }
      if (tab === 'calories') {
        history.replaceState(null, '', '#calories')
        return { tab, hovered: null }
      }
      setHash(s)
      return { tab, hovered: null, ...(s.exerciseId ? revealExercise(s.exerciseId, s) : s.selectedId ? reveal(s.selectedId, s) : {}) }
    }),
  setSolo: (soloId) =>
    set((s) => ({ soloId, ...(soloId ? { camera: { view: sideOf(soloId), request: s.camera.request + 1 } } : {}) })),
  setQuery: (query) => {
    setHash({ selectedId: null, exerciseId: null })
    set({ query, selectedId: null, exerciseId: null, soloId: null })
  },
  setGearFilter: (gearFilter) => set({ gearFilter }),
  setLevel: (level) => {
    save(LEVEL_KEY, level)
    set({ level })
  },
  hover: (hovered) =>
    set((s) => (s.hovered?.id === hovered?.id && s.hovered?.part === hovered?.part ? s : { hovered })),
  toggleEquipment: (id) =>
    set((s) => {
      const equipment = new Set(s.equipment)
      if (!equipment.delete(id)) equipment.add(id)
      save(EQUIPMENT_KEY, [...equipment])
      return { equipment }
    }),
  toggleFullGym: () =>
    set((s) => {
      const full = isFullGym(s.equipment)
      const equipment: Set<EquipmentId> = full ? beforeFullGym : new Set(EQUIPMENT_IDS)
      if (!full) beforeFullGym = s.equipment
      save(EQUIPMENT_KEY, [...equipment])
      return { equipment }
    }),
  setLayer: (layer) => set({ layer }),
  toggleTendons: () => set((s) => ({ showTendons: !s.showTendons })),
  setPanelOpen: (panelOpen) => set({ panelOpen }),
  look: (view) => set((s) => ({ camera: { view, request: s.camera.request + 1 } })),
  // Whatever a link opened is revealed once we know which layer each muscle is on.
  setLayerInfo: (layerInfo) =>
    set((s) => ({
      layerInfo,
      modelReady: true,
      ...(s.tab !== 'exercises' ? {} : s.exerciseId ? revealExercise(s.exerciseId, s) : s.selectedId ? reveal(s.selectedId, { ...s, layerInfo }) : {}),
    })),
}))

window.addEventListener('hashchange', () => {
  const { tab, selectedId, exerciseId } = fromHash()
  const s = useStore.getState()
  if (tab !== 'exercises') s.setTab(tab)
  else if (exerciseId) {
    if (exerciseId !== s.exerciseId || s.tab !== 'exercises') s.openExercise(exerciseId)
  } else if (selectedId !== s.selectedId || s.exerciseId || s.tab !== 'exercises') s.select(selectedId, true)
})

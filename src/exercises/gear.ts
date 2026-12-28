import { equipmentLabels, type EquipmentId, type Exercise } from '../data'
import { ownedSet } from './recommend'

export const setText = (set: EquipmentId[]) => set.map((g) => equipmentLabels[g]).join(' + ')

export const gearText = (e: Exercise) => e.equipment.map(setText).join(' or ')

/** Which gear to draw: what the user is browsing, else what they own, else the usual one. */
export const showingGear = (e: Exercise, owned: ReadonlySet<EquipmentId>, browsing: EquipmentId | null) =>
  (browsing && e.equipment.find((set) => set.includes(browsing))) || ownedSet(e, owned) || e.equipment[0]!

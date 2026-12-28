import type { EquipmentId } from '../data/types'
import { freeBody, planarBody, type BodyState, type FreePose } from './body'
import type { Motion } from './motions'
import { lerpPose, type Pose } from './rig'

/** The joint each bone turns around. */
export const PIVOTS = {
  pelvis: 'hipCentre', spine: 'waist', chest: 'waist', head: 'neck', shoulder: 'shoulder', arm: 'shoulder', elbow: 'elbow',
  fore: 'elbow', hand: 'wrist', finger: 'knuckle', tip: 'finger', hip: 'hip', thigh: 'hip', knee: 'knee', shank: 'knee',
  foot: 'ankle', toes: 'ball',
} as const

const smooth = (x: number) => x * x * (3 - 2 * x)

/** The body at one moment of a movement. `phase` runs from 0 to 1 over a repetition. */
export function bodyAt(m: Motion, phase: number, gear: EquipmentId[] = []): BodyState {
  const mix = <T extends object>(base: T, parts: Partial<T>[]): T => {
    const frames = parts.map((f) => ({ ...base, ...f }))
    if (m.times) {
      // Lifts with several stages, held or hurried as `times` says, then back to the start.
      const ends = [...m.times, 1]
      const i = Math.max(0, ends.findLastIndex((t) => t <= phase))
      const k = (phase - ends[i]!) / ((ends[i + 1] ?? 1) - ends[i]! || 1)
      return lerpPose(frames[i % frames.length]!, frames[(i + 1) % frames.length]!, smooth(k))
    }
    if (m.play === 'cycle') {
      const x = phase * frames.length
      const i = Math.floor(x) % frames.length
      return lerpPose(frames[i]!, frames[(i + 1) % frames.length]!, x - Math.floor(x))
    }
    // There and back, with a short pause at each end.
    const there = phase < 0.5 ? phase * 2 : 2 - phase * 2
    return lerpPose(frames[0]!, frames[1] ?? frames[0]!, smooth(Math.min(1, Math.max(0, (there - 0.08) / 0.84))))
  }
  const own = gear.map((g) => m.withGear?.[g]).find(Boolean)
  const style = { ...m.style, ...own?.style }
  if (m.planar) return planarBody({ ...mix<Pose>(m.base, m.frames), ...(own?.pose as Partial<Pose>) }, style)
  return freeBody({ ...mix<FreePose>(m.base, m.frames), ...(own?.pose as Partial<FreePose>) }, style)
}

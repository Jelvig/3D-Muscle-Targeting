import { useEffect, useRef } from 'react'
import { CameraControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useStore, type CameraView } from '../state/store'

/** Pixels kept free for the view buttons above and the bar below. */
const OVERLAY = 160
/** On a wide screen the workout controls sit beside the body. */
const OVERLAY_BESIDE = 40

interface Shot {
  /** Which way the camera stands from the body. The body's own left is +x. */
  from: [x: number, z: number]
  look: [x: number, y: number, z: number]
  /** The part of the body to fit, in metres. */
  width: number
  height: number
}

const BODY = { look: [0, 0.81, 0], width: 1, height: 1.65 } satisfies Partial<Shot>
const SHOTS: Record<CameraView, Shot> = {
  full: { ...BODY, from: [0.42, 0.91] },
  front: { ...BODY, from: [0, 1] },
  back: { ...BODY, from: [0, -1] },
  upper: { from: [0, 1], look: [0, 1.24, 0], width: 0.8, height: 0.86 },
  lower: { from: [0.3, 0.95], look: [0, 0.44, 0], width: 0.55, height: 0.94 },
  // One arm from its own side, so the front and the back of the upper arm both show.
  arms: { from: [0.87, 0.5], look: [0.22, 1.05, 0], width: 0.45, height: 0.74 },
}

export function CameraRig() {
  const controls = useRef<CameraControls>(null)
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const camera = useStore((s) => s.camera)
  const planning = useStore((s) => s.tab === 'workout')
  const first = useRef(true)
  const fov = 30

  useEffect(() => {
    const c = controls.current
    if (!c) return
    // Stand far enough back to fit the body, in portrait and landscape.
    const fit = Math.tan(((fov / 2) * Math.PI) / 180)
    const aspect = size.width / size.height
    const overlay = planning && size.width >= 1400 ? OVERLAY_BESIDE : OVERLAY
    const free = Math.max(0.5, (size.height - overlay) / size.height)
    const { from: [x, z], look, width, height } = SHOTS[camera.view]
    const distance = Math.max(height / 2 / (fit * free), width / 2 / (fit * aspect))
    const calm = first.current || matchMedia('(prefers-reduced-motion: reduce)').matches
    first.current = false
    void c.normalizeRotations().setLookAt(look[0] + x * distance, look[1] + 0.12, look[2] + z * distance, ...look, !calm)
    // A jump without a transition does not ask for a new frame by itself.
    invalidate()
  }, [camera, planning, size.width, size.height, invalidate])

  return <CameraControls ref={controls} minDistance={0.5} maxDistance={7} smoothTime={0.28} draggingSmoothTime={0.08} makeDefault />
}

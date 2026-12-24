import { useEffect, useRef } from 'react'
import { CameraControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useStore, type CameraView } from '../state/store'

const CENTER = [0, 0.81, 0] as const
const HEIGHT = 1.65
/** Pixels kept free for the view buttons above and the equipment bar below. */
const OVERLAY = 170

const DIRECTIONS: Record<CameraView, [number, number]> = {
  front: [0, 1],
  back: [0, -1],
  // The body's own left is +x.
  left: [1, 0],
  right: [-1, 0],
  reset: [0.42, 0.91],
}

export function CameraRig() {
  const controls = useRef<CameraControls>(null)
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const camera = useStore((s) => s.camera)
  const first = useRef(true)
  const fov = 30

  useEffect(() => {
    const c = controls.current
    if (!c) return
    // Stand far enough back to fit the body, in portrait and landscape.
    const fit = Math.tan(((fov / 2) * Math.PI) / 180)
    const aspect = size.width / size.height
    const free = Math.max(0.5, (size.height - OVERLAY) / size.height)
    const distance = Math.max(HEIGHT / 2 / (fit * free), 0.5 / (fit * aspect))
    const view = first.current && camera.request === 0 ? 'reset' : camera.view
    const [x, z] = DIRECTIONS[view]
    const calm = first.current || matchMedia('(prefers-reduced-motion: reduce)').matches
    first.current = false
    void c.normalizeRotations().setLookAt(x * distance, CENTER[1] + 0.12, z * distance, ...CENTER, !calm)
    // A jump without a transition does not ask for a new frame by itself.
    invalidate()
  }, [camera, size.width, size.height, invalidate])

  return <CameraControls ref={controls} minDistance={0.5} maxDistance={7} smoothTime={0.28} draggingSmoothTime={0.08} makeDefault />
}

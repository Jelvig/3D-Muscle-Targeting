import { Component, Suspense, useEffect, useRef, type ReactNode } from 'react'
import { useProgress } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { muscleById } from '../data'
import { useStore } from '../state/store'
import { useLoads } from '../workout/useLoads'
import { BodyModel } from './BodyModel'
import { CameraRig } from './CameraRig'

function Loading() {
  const progress = useProgress((s) => s.progress)
  const ready = useStore((s) => s.modelReady)
  if (ready) return null
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center">
      <div className="w-48 text-center text-sm text-muted" role="status">
        Loading the 3D body
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-raised">
          <div className="h-full bg-work transition-[width]" style={{ width: `${Math.max(6, progress)}%` }} />
        </div>
      </div>
    </div>
  )
}

/** Keeps the muscle list and exercises usable when WebGL or the model fails. */
class ViewerBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="grid h-full place-items-center p-8 text-center text-muted" role="alert">
        <p className="max-w-xs">
          The 3D body could not load in this browser. You can still pick a muscle from the list and see its exercises.
        </p>
      </div>
    )
  }
}

function HoverLabel({ box }: { box: React.RefObject<HTMLDivElement | null> }) {
  const hovered = useStore((s) => s.hovered)
  const label = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = Math.min(e.clientX - r.left + 16, r.width - 250)
      const y = Math.max(8, e.clientY - r.top - 62)
      if (label.current) label.current.style.transform = `translate(${x}px, ${y}px)`
    }
    el.addEventListener('pointermove', move)
    return () => el.removeEventListener('pointermove', move)
  }, [box])

  const muscle = hovered && muscleById.get(hovered.id)
  const load = useLoads().find((l) => l.id === hovered?.id)
  const planning = useStore((s) => s.tab === 'workout')
  return (
    <div
      ref={label}
      className={`pointer-events-none absolute top-0 left-0 z-10 max-w-60 rounded-lg bg-ink px-3 py-2 text-ground shadow-lg transition-opacity duration-100 ${muscle ? 'opacity-100' : 'opacity-0'}`}
    >
      {muscle && (
        <>
          <div className="leading-tight font-semibold">{muscle.commonName}</div>
          <div className="text-sm leading-snug text-ground/75">{planning && load ? `${load.level === 'None' ? 'No' : load.level} load` : hovered.part}</div>
        </>
      )}
    </div>
  )
}

export function BodyViewport() {
  const box = useRef<HTMLDivElement>(null)
  const isHovering = useStore((s) => s.hovered !== null)

  return (
    <div
      ref={box}
      className="absolute inset-0 touch-none"
      style={{ cursor: isHovering ? 'pointer' : 'grab' }}
      onPointerLeave={() => useStore.getState().hover(null)}
    >
      <ViewerBoundary>
        <Canvas frameloop="demand" dpr={[1, 2]} camera={{ fov: 30, near: 0.05, far: 30, position: [1.4, 1, 3] }} aria-label="3D human body. Use the muscle list to choose a muscle with the keyboard.">
          <hemisphereLight args={['#f4f1ea', '#33363c', 1.5]} />
          <directionalLight position={[2.5, 4, 3.5]} intensity={2.4} />
          <directionalLight position={[-3, 2.5, -3.5]} intensity={2.2} color="#dfe9ff" />
          <directionalLight position={[-3.5, 1, 2]} intensity={0.7} />
          <Suspense fallback={null}>
            <BodyModel />
          </Suspense>
          <CameraRig />
        </Canvas>
        <Loading />
      </ViewerBoundary>
      <HoverLabel box={box} />
    </div>
  )
}

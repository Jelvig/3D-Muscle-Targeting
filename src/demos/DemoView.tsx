import { useEffect, useRef, useState } from 'react'
import type { EquipmentId } from '../data'
import type { Highlights } from './highlights'
import { motions } from './motions'
import { loadStage, type DemoStage } from './stage'

interface Props {
  demo: string
  gear: EquipmentId[]
  highlights: Highlights
  /** Which side of the body to show first. */
  from: 'front' | 'back'
  playing?: boolean
  /** Where to freeze when not playing, from 0 to 1. */
  still?: number
  /** Let people drag to turn the body. */
  turnable?: boolean
  label: string
  className?: string
}

/** Planar poses are clearest from the body's right, and free poses from the front. */
export function startAngle(demo: string, from: 'front' | 'back', gear: EquipmentId[]) {
  from = motions[demo]?.view ?? from
  if (motions[demo]?.planar) return from === 'front' ? -52 : -128
  // Turn further with cables, so the upright stands beside the body and not in front of it.
  if (gear.includes('cables') && from === 'front') return -40
  return from === 'front' ? -24 : 156
}

const FRAME_MS = 1000 / 40

export function DemoView({ demo, gear, highlights, from, playing = true, still = 0.42, turnable, label, className }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [stage, setStage] = useState<DemoStage | 'failed' | null>(null)
  const phase = useRef(still)
  const angle = useRef({ azimuth: startAngle(demo, from, gear), elevation: 12 })
  const draw = useRef<() => unknown>(() => {})
  const onScreen = useRef(false)

  useEffect(() => {
    let live = true
    loadStage().then((s) => live && setStage(s), () => live && setStage('failed'))
    return () => { live = false }
  }, [])

  const gearKey = gear.join()
  useEffect(() => {
    angle.current = { azimuth: startAngle(demo, from, gearKey.split(',') as EquipmentId[]), elevation: 12 }
    draw.current()
  }, [demo, from, gearKey])

  useEffect(() => {
    const el = canvas.current
    if (!el || !stage || stage === 'failed') return
    // Long lists hold many demos, so draw only the ones people can see.
    draw.current = () => onScreen.current && stage.draw(el, { demo, gear: gearKey.split(',') as EquipmentId[], highlights, phase: phase.current, ...angle.current })
    const resize = new ResizeObserver(() => {
      const ratio = Math.min(2, devicePixelRatio)
      el.width = Math.round(el.clientWidth * ratio)
      el.height = Math.round(el.clientHeight * ratio)
      draw.current()
    })
    resize.observe(el)
    const sight = new IntersectionObserver(([entry]) => {
      onScreen.current = !!entry?.isIntersecting
      draw.current()
    }, { rootMargin: '100px' })
    sight.observe(el)
    return () => {
      resize.disconnect()
      sight.disconnect()
      draw.current = () => {}
    }
  }, [stage, demo, gearKey, highlights])

  useEffect(() => {
    if (!playing || !stage || stage === 'failed') return
    const seconds = motions[demo]?.seconds ?? 3.2
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      if (now - last < FRAME_MS - 2) return
      phase.current = (phase.current + Math.min(0.1, (now - last) / 1000) / seconds) % 1
      last = now
      draw.current()
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, stage, demo])

  const drag = (e: React.PointerEvent) => {
    if (!turnable || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    angle.current.azimuth -= e.movementX * 0.6
    angle.current.elevation = Math.min(80, Math.max(-8, angle.current.elevation + e.movementY * 0.4))
    if (!playing) draw.current()
  }

  return (
    <div className={`relative ${className ?? ''}`}>
      <canvas
        ref={canvas}
        role={label ? 'img' : undefined}
        aria-label={label || undefined}
        aria-hidden={label ? undefined : true}
        className={`size-full rounded-lg ${turnable ? 'cursor-grab touch-pan-y active:cursor-grabbing' : ''}`}
        onPointerDown={(e) => turnable && e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={drag}
      />
      {turnable && !stage && <p className="absolute inset-0 grid place-items-center text-sm text-muted">Loading the demo</p>}
      {turnable && stage === 'failed' && (
        <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted">The 3D demo could not load in this browser. The steps below still apply.</p>
      )}
    </div>
  )
}

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { EquipmentId } from '../data/types'
import { motions, type Motion, type Prop } from './motions'
import { along, lerpPose, solvePose, type JointName, type Joints, type Pose, type Pt } from './rig'
import { MUSCLE_SHAPES, type MuscleShape } from './muscleShapes'

/** Muscle id to intensity from 0 to 1. */
export type Highlights = Record<string, number>

const smooth = (x: number) => x * x * (3 - 2 * x)

function poseAt(m: Motion, phase: number): Pose {
  const frames = m.frames.map((f) => ({ ...m.base, ...f }) as Pose)
  const n = frames.length
  if (m.play === 'cycle') {
    const x = phase * n
    const i = Math.floor(x) % n
    return lerpPose(frames[i]!, frames[(i + 1) % n]!, x - Math.floor(x))
  }
  // There and back, with a short pause at each end.
  const tri = phase < 0.5 ? phase * 2 : 2 - phase * 2
  const held = Math.min(1, Math.max(0, (tri - 0.08) / 0.84))
  return lerpPose(frames[0]!, frames[1] ?? frames[0]!, smooth(held))
}

const jointsAt = (m: Motion, phase: number) => solvePose(poseAt(m, phase), m.view, m.bend)

const resolve = (p: Pt | JointName, j: Joints): Pt => (typeof p === 'string' ? j[p] : p)

interface Box { x: number; y: number; w: number; h: number }
const boxes = new Map<string, Box>()

/** One steady frame that fits the whole movement and its props. */
function boundsOf(id: string, m: Motion): Box {
  const cached = boxes.get(id)
  if (cached) return cached
  const pts: Pt[] = [[0, -0.02]]
  for (let i = 0; i < 12; i++) {
    const j = jointsAt(m, i / 12)
    pts.push(...Object.values(j), [j.head[0], j.head[1] + 0.12], [j.head[0] - 0.1, j.head[1]], [j.head[0] + 0.1, j.head[1]])
  }
  for (const p of m.props ?? []) {
    if (p.kind === 'band' && typeof p.from !== 'string') pts.push(p.from)
    if (p.kind === 'bench' || p.kind === 'box') pts.push([p.x, p.y], [p.x + p.w, 0])
    if (p.kind === 'overheadBar') pts.push([p.at[0], p.at[1] + 0.04])
  }
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const pad = m.props?.some((p) => p.kind === 'load') ? 0.24 : 0.16
  const x = Math.min(...xs) - pad
  const y = Math.min(...ys) - 0.08
  const box = { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y }
  boxes.set(id, box)
  return box
}

const f = (n: number) => n.toFixed(4)

/** A tapered limb with round ends. */
function capsule(a: Pt, b: Pt, ra: number, rb: number): string {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6
  const nx = -(b[1] - a[1]) / L
  const ny = (b[0] - a[0]) / L
  return `M${f(a[0] + nx * ra)} ${f(a[1] + ny * ra)}L${f(b[0] + nx * rb)} ${f(b[1] + ny * rb)}A${rb} ${rb} 0 0 0 ${f(b[0] - nx * rb)} ${f(b[1] - ny * rb)}L${f(a[0] - nx * ra)} ${f(a[1] - ny * ra)}A${ra} ${ra} 0 0 0 ${f(a[0] + nx * ra)} ${f(a[1] + ny * ra)}Z`
}

/** Front and back view torso: shoulders, a narrower waist, then hips. */
function torsoPath(j: Joints): string {
  const mid = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
  const waistR = mid(j.waist, mid(j.sh, j.hp, 0.55), 0.62)
  const waistL = mid(j.waist, mid(j.sh2, j.hp2, 0.55), 0.62)
  const at = (p: Pt) => `${f(p[0])} ${f(p[1])}`
  return `M${at(j.sh2)}L${at(j.neck)}L${at(j.sh)}Q${at(waistR)} ${at(j.hp)}L${at(j.hp2)}Q${at(waistL)} ${at(j.sh2)}Z`
}

function Limb({ a, b, ra, rb, far }: { a: Pt; b: Pt; ra: number; rb: number; far?: boolean }) {
  return <path d={capsule(a, b, ra, rb)} className={far ? 'demo-far' : 'demo-skin'} />
}

function MusclePatch({ s, j, far, level }: { s: MuscleShape; j: Joints; far: boolean; level: number }) {
  const name = (n: JointName) => (far && `${n}2` in j ? (`${n}2` as JointName) : n)
  const a = j[name(s.from)]
  const b = j[name(s.to)]
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const L = Math.hypot(dx, dy)
  if (L < 0.04) return null
  // Positive offsets point to the front of the body, or away from the midline in the front view.
  const flip = (s.torso ? 1 : -1) * (s.mirror && far ? -1 : 1)
  const n: Pt = [(dy / L) * flip, (-dx / L) * flip]
  const c = along([a[0] + dx * s.at, a[1] + dy * s.at], n, s.off)
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI + (s.tilt ?? 0) * flip * -1
  return (
    <ellipse
      cx={f(c[0])}
      cy={f(c[1])}
      rx={f((s.len * Math.min(1, L / s.ref)) / 2)}
      ry={s.w / 2}
      transform={`rotate(${f(angle)} ${f(c[0])} ${f(c[1])})`}
      className={s.tendon ? 'demo-tendon' : 'demo-muscle'}
      style={{ opacity: level }}
    />
  )
}

function Load({ gear, at, from, view, other, neck, upsideDown }: { gear: EquipmentId; at: Pt; from?: Pt; view: Motion['view']; other?: Pt; neck?: boolean; upsideDown?: boolean }) {
  if (gear === 'barbells') {
    if (view === 'side') {
      return (
        <g>
          <circle cx={at[0]} cy={at[1]} r={0.2} className="demo-plate" />
          <circle cx={at[0]} cy={at[1]} r={0.13} className="demo-plate-ring" />
          <circle cx={at[0]} cy={at[1]} r={0.022} className="demo-metal" />
        </g>
      )
    }
    const mid = other ? (at[0] + other[0]) / 2 : at[0]
    const y = other ? (at[1] + other[1]) / 2 : at[1]
    return (
      <g>
        <rect x={mid - 0.72} y={y - 0.012} width={1.44} height={0.024} rx={0.01} className="demo-metal" />
        {[-0.62, 0.56].map((o) => (
          <rect key={o} x={mid + o} y={y - 0.17} width={0.06} height={0.34} rx={0.02} className="demo-plate" />
        ))}
      </g>
    )
  }
  if (gear === 'kettlebells') {
    // Hangs from the hand, or follows the forearm when the arm is swinging.
    let d: Pt = [0, -1]
    if (upsideDown) d = [0, 1]
    else if (from && !neck) {
      const L = Math.hypot(at[0] - from[0], at[1] - from[1]) || 1
      const v: Pt = [(at[0] - from[0]) / L, (at[1] - from[1]) / L]
      if (v[1] < 0.5) d = v
    }
    const c = along(at, d, 0.11)
    return (
      <g>
        <circle cx={at[0] + d[0] * 0.03} cy={at[1] + d[1] * 0.03} r={0.045} className="demo-handle" />
        <circle cx={c[0]} cy={c[1]} r={0.078} className="demo-plate" />
      </g>
    )
  }
  if (gear === 'dumbbells') {
    if (view === 'side') return <circle cx={at[0]} cy={at[1]} r={0.062} className="demo-plate" />
    return (
      <g>
        <rect x={at[0] - 0.1} y={at[1] - 0.012} width={0.2} height={0.024} className="demo-metal" />
        <rect x={at[0] - 0.12} y={at[1] - 0.05} width={0.05} height={0.1} rx={0.014} className="demo-plate" />
        <rect x={at[0] + 0.07} y={at[1] - 0.05} width={0.05} height={0.1} rx={0.014} className="demo-plate" />
      </g>
    )
  }
  return null
}

function PropShape({ p, j, gear, view }: { p: Prop; j: Joints; gear: EquipmentId; view: Motion['view'] }) {
  switch (p.kind) {
    case 'load': {
      const from: Partial<Record<JointName, JointName>> = { ha: 'wr', ha2: 'wr2' }
      const src = from[p.at]
      const shared = { gear, view, neck: p.at === 'neck', upsideDown: p.upsideDown }
      if (p.both && gear === 'barbells') return <Load {...shared} at={j.ha} other={j.ha2} />
      return (
        <>
          <Load {...shared} at={j[p.at]} from={src && j[src]} />
          {p.both && <Load {...shared} at={j.ha2} from={j.wr2} />}
        </>
      )
    }
    case 'band': {
      if (p.only && gear !== 'resistance_bands') return null
      const a = resolve(p.from, j)
      const b = resolve(p.to, j)
      return (
        <g>
          <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className="demo-band" />
          {typeof p.from !== 'string' && <circle cx={a[0]} cy={a[1]} r={0.03} className="demo-metal" />}
        </g>
      )
    }
    case 'bench':
      return (
        <g className="demo-furniture">
          <rect x={p.x} y={p.y - 0.07} width={p.w} height={0.07} rx={0.02} />
          <rect x={p.x + 0.06} y={0} width={0.035} height={p.y - 0.07} />
          <rect x={p.x + p.w - 0.095} y={0} width={0.035} height={p.y - 0.07} />
        </g>
      )
    case 'incline':
      return (
        <g>
          <line x1={p.from[0]} y1={p.from[1]} x2={p.to[0]} y2={p.to[1]} className="demo-pad" />
          <line x1={(p.from[0] + p.to[0]) / 2} y1={(p.from[1] + p.to[1]) / 2 - 0.04} x2={(p.from[0] + p.to[0]) / 2} y2={0} className="demo-post" />
        </g>
      )
    case 'box':
      return <rect x={p.x} y={0} width={p.w} height={p.y} rx={0.015} className="demo-furniture" />
    case 'wedge':
      return <path d={`M${p.x} 0L${p.x} 0.15L${p.x + 0.34} 0Z`} className="demo-furniture" />
    case 'wall':
      return <rect x={p.x - 0.06} y={0} width={0.06} height={3} className="demo-furniture" />
    case 'overheadBar':
      return p.wide ? (
        <line x1={p.at[0] - 0.65} y1={p.at[1]} x2={p.at[0] + 0.65} y2={p.at[1]} className="demo-bar" />
      ) : (
        <circle cx={p.at[0]} cy={p.at[1]} r={0.028} className="demo-metal" />
      )
    case 'dipBar':
      return (
        <g>
          <line x1={p.at[0] - 0.32} y1={p.at[1]} x2={p.at[0] + 0.32} y2={p.at[1]} className="demo-bar" />
          <line x1={p.at[0] - 0.26} y1={p.at[1]} x2={p.at[0] - 0.26} y2={0} className="demo-post" />
        </g>
      )
    case 'table':
      return (
        <g className="demo-furniture">
          <rect x={p.x - 0.6} y={p.y} width={1.0} height={0.05} rx={0.01} />
          <rect x={p.x - 0.55} y={0} width={0.045} height={p.y} />
        </g>
      )
  }
}

function Body({ j, view, highlights }: { j: Joints; view: Motion['view']; highlights: Highlights }) {
  const flat = view !== 'side'
  const patches = (layer: MuscleShape['layer'], far: boolean) =>
    MUSCLE_SHAPES[view]
      .filter((s) => s.layer === layer && highlights[s.muscle])
      .map((s, i) => <MusclePatch key={`${s.muscle}${i}`} s={s} j={j} far={far} level={highlights[s.muscle]!} />)

  const arm = (far: boolean) => {
    const [sh, el, wr, ha] = far ? [j.sh2, j.el2, j.wr2, j.ha2] : [j.sh, j.el, j.wr, j.ha]
    const dim = far && !flat
    return (
      <g>
        <Limb a={sh} b={el} ra={0.054} rb={0.042} far={dim} />
        <Limb a={el} b={wr} ra={0.042} rb={0.028} far={dim} />
        <Limb a={wr} b={ha} ra={0.028} rb={0.03} far={dim} />
        {(flat || !far) && patches('arm', far)}
      </g>
    )
  }
  const leg = (far: boolean) => {
    const [hp, kn, an, to] = far ? [j.hp2, j.kn2, j.an2, j.to2] : [j.hp, j.kn, j.an, j.to]
    const dim = far && !flat
    return (
      <g>
        <Limb a={an} b={to} ra={0.036} rb={0.024} far={dim} />
        <Limb a={hp} b={kn} ra={0.086} rb={0.056} far={dim} />
        <Limb a={kn} b={an} ra={0.054} rb={0.034} far={dim} />
        {(flat || !far) && patches('leg', far)}
      </g>
    )
  }
  const torso = (
    <g>
      <Limb a={j.neck} b={j.head} ra={0.05} rb={0.045} />
      {flat ? (
        <>
          <path
            d={torsoPath(j)}
            className="demo-skin demo-torso"
          />
        </>
      ) : (
        <>
          <Limb a={j.pelvis} b={j.waist} ra={0.105} rb={0.095} />
          <Limb a={j.waist} b={along(j.neck, [j.waist[0] - j.neck[0], j.waist[1] - j.neck[1]], 0.25)} ra={0.095} rb={0.118} />
        </>
      )}
      <ellipse cx={f(j.head[0])} cy={f(j.head[1])} rx={0.09} ry={0.105} className="demo-skin" />
      {patches('torso', false)}
      {flat && patches('torso', true)}
    </g>
  )

  return flat ? (
    <>
      {leg(true)}
      {leg(false)}
      {torso}
      {arm(true)}
      {arm(false)}
    </>
  ) : (
    <>
      {arm(true)}
      {leg(true)}
      {leg(false)}
      {torso}
      {arm(false)}
    </>
  )
}

interface Props {
  demo: string
  gear: EquipmentId
  highlights: Highlights
  playing?: boolean
  /** Where to freeze when not playing, from 0 to 1. */
  still?: number
  label: string
  className?: string
}

export function DemoFigure({ demo, gear, highlights, playing = true, still = 0.32, label, className }: Props) {
  const motion = motions[demo]
  const [phase, setPhase] = useState(still)
  const last = useRef(still)
  const titleId = useId()

  useEffect(() => {
    if (!playing || !motion) return
    let raf = 0
    let prev = performance.now()
    const seconds = motion.seconds ?? 3
    const tick = (now: number) => {
      last.current = (last.current + Math.min(0.1, (now - prev) / 1000) / seconds) % 1
      prev = now
      setPhase(last.current)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, motion])

  const box = useMemo(() => (motion ? boundsOf(demo, motion) : null), [demo, motion])
  if (!motion || !box) return null
  const j = jointsAt(motion, phase)
  const props = motion.props ?? []
  const behind = props.filter((p) => p.kind !== 'load' && p.kind !== 'band')
  const front = props.filter((p) => p.kind === 'load' || p.kind === 'band')

  return (
    <svg viewBox={`${box.x} ${-(box.y + box.h)} ${box.w} ${box.h}`} role="img" aria-labelledby={titleId} className={className}>
      <title id={titleId}>{label}</title>
      <g transform="scale(1,-1)">
        <line x1={box.x - 3} y1={0} x2={box.x + box.w + 3} y2={0} className="demo-floor" />
        {behind.map((p, i) => <PropShape key={i} p={p} j={j} gear={gear} view={motion.view} />)}
        <Body j={j} view={motion.view} highlights={highlights} />
        {front.map((p, i) => <PropShape key={i} p={p} j={j} gear={gear} view={motion.view} />)}
      </g>
    </svg>
  )
}

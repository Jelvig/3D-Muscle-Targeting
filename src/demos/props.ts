import {
  BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector3,
  type BufferGeometry, type Material,
} from 'three'
import type { EquipmentId } from '../data/types'
import type { BodyState, P3, Side } from './body'
import type { Motion, Prop, Spot } from './motions'
import type { Pt } from './rig'

const steel = new MeshStandardMaterial({ color: '#d9dde2', roughness: 0.35, metalness: 0.5 })
const iron = new MeshStandardMaterial({ color: '#5b626b', roughness: 0.55, metalness: 0.2 })
const frame = new MeshStandardMaterial({ color: '#3c4249', roughness: 0.8 })
const band = new MeshStandardMaterial({ color: '#f2c14e', roughness: 0.6 })

const unitCylinder = new CylinderGeometry(1, 1, 1, 20)
const unitBox = new BoxGeometry(1, 1, 1)
const bell = new SphereGeometry(0.085, 24, 16)
const handle = new TorusGeometry(0.05, 0.012, 10, 28)

const Y = new Vector3(0, 1, 0)
const X = new Vector3(1, 0, 0)
const DOWN = new Vector3(0, -1, 0)

export interface PropSet {
  group: Group
  update: (s: BodyState) => void
  /** Fixed points that should stay in view. */
  points: Vector3[]
}

const place = (p: Pt | P3) => (p.length === 2 ? new Vector3(0, p[1], p[0]) : new Vector3(p[0], p[1], p[2]))
const middle = (a: Vector3, b: Vector3) => a.clone().add(b).multiplyScalar(0.5)

export function buildProps(motion: Motion, gear: EquipmentId[]): PropSet {
  const group = new Group()
  const updates: ((s: BodyState) => void)[] = []
  const points: Vector3[] = []
  const has = (id: EquipmentId) => gear.includes(id)
  // Planar poses show the body's right to the camera. Free poses work the left.
  const near = (s: BodyState): Side => (motion.planar ? s.right : s.left)
  const far = (s: BodyState): Side => (motion.planar ? s.left : s.right)

  const mesh = (geometry: BufferGeometry, material: Material) => {
    const m = new Mesh(geometry, material)
    m.castShadow = true
    group.add(m)
    return m
  }
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, material: Material = frame) => {
    const m = mesh(unitBox, material)
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    return m
  }
  /** A rod that can be stretched between two points each frame. */
  const rod = (radius: number, material: Material) => {
    const m = mesh(unitCylinder, material)
    return (a: Vector3, b: Vector3) => {
      const d = b.clone().sub(a)
      const length = d.length() || 1e-4
      m.position.copy(a).addScaledVector(d, 0.5)
      m.quaternion.setFromUnitVectors(Y, d.divideScalar(length))
      m.scale.set(radius, length, radius)
    }
  }

  const barbell = () => {
    const bar = rod(0.014, steel)
    const plates = [-1, 1].flatMap((s) => [[s * 0.62, 0.2], [s * 0.665, 0.2]].map(([o, r]) => ({ draw: rod(r!, iron), o: o! })))
    return (centre: Vector3, axis: Vector3) => {
      const at = (o: number) => centre.clone().addScaledVector(axis, o)
      bar(at(-0.8), at(0.8))
      for (const p of plates) p.draw(at(p.o - 0.018), at(p.o + 0.018))
    }
  }
  const dumbbell = () => {
    const bar = rod(0.014, steel)
    const heads = [-1, 1].map((s) => ({ draw: rod(0.052, iron), s }))
    return (centre: Vector3, axis: Vector3) => {
      const at = (o: number) => centre.clone().addScaledVector(axis, o)
      bar(at(-0.1), at(0.1))
      for (const h of heads) h.draw(at(h.s * 0.065), at(h.s * 0.135))
    }
  }
  const kettlebell = () => {
    const ball = mesh(bell, iron)
    const ring = mesh(handle, steel)
    ring.scale.x = 1.3
    return (hand: Vector3, axis: Vector3, dir: Vector3) => {
      ring.position.copy(hand).addScaledVector(dir, 0.05)
      ring.quaternion.setFromUnitVectors(X, axis)
      const up = Y.clone().applyQuaternion(ring.quaternion)
      const flat = dir.clone().addScaledVector(axis, -dir.dot(axis)).normalize()
      ring.quaternion.premultiply(new Quaternion().setFromUnitVectors(up, flat.lengthSq() > 0.1 ? flat : up))
      ball.position.copy(hand).addScaledVector(dir, 0.16)
    }
  }
  /**
   * Which way a kettlebell hangs from the hand. It falls straight down, floats out in line with
   * a swinging arm, and rests on the back of the forearm when the hand is above the elbow.
   */
  const bellDir = (s: Side) => {
    const back = s.elbow.clone().sub(s.wrist).normalize()
    const up = Math.min(1, Math.max(0, (-back.y - 0.35) / 0.4))
    const rested = s.palmN.clone().negate().addScaledVector(back, 0.12).normalize()
    const level = Math.max(0, 1 - Math.abs(back.y) * 1.8)
    const hung = DOWN.clone().addScaledVector(s.handDir, 1.4 * level).normalize()
    return hung.lerp(rested, up).normalize()
  }
  /** One weight held in both hands: a dumbbell upright by its top end, or a kettlebell. */
  const shared = (p: Extract<Prop, { kind: 'load' }>) => {
    const draw = has('dumbbells') ? dumbbell() : has('kettlebells') ? kettlebell() : null
    if (!draw) return null
    return (s: BodyState) => {
      const at = middle(s.left.grip, s.right.grip)
      const back = s.right.elbow.clone().sub(s.right.wrist).normalize()
      // Hangs down, or points past the hands when the forearms are in the way.
      const k = p.hang ? 1 : Math.min(1, Math.max(0, (back.y + 0.2) / 0.75))
      const dir = s.right.handDir.clone().setX(0).normalize().lerp(DOWN, k).normalize()
      if (has('dumbbells')) (draw as ReturnType<typeof dumbbell>)(at.addScaledVector(dir, 0.1), dir)
      else (draw as ReturnType<typeof kettlebell>)(at, X, dir)
    }
  }
  /** A single hand-held weight of whichever kind the user has. */
  const weight = (upsideDown = false) => {
    if (has('dumbbells')) {
      const draw = dumbbell()
      return (at: Vector3, axis: Vector3, _s: Side) => draw(at, axis)
    }
    if (has('kettlebells')) {
      const draw = kettlebell()
      return (at: Vector3, axis: Vector3, s: Side) => draw(at, axis, upsideDown ? Y : bellDir(s))
    }
    return null
  }

  const load = (p: Extract<Prop, { kind: 'load' }>) => {
    if (has('barbells')) {
      const draw = barbell()
      updates.push((s) => {
        if (p.at === 'thighs') return draw(middle(s.left.knee, s.right.knee).add(new Vector3(0, 0.09, -0.1)), X)
        draw(middle(s.left.grip, s.right.grip), X)
      })
      return
    }
    if (p.at === 'each') {
      const l = weight(p.upsideDown)
      const r = weight(p.upsideDown)
      if (l && r) updates.push((s) => { l(s.left.grip, s.left.gripAxis, s.left); r(s.right.grip, s.right.gripAxis, s.right) })
      return
    }
    if (p.at === 'single') {
      const draw = shared(p)
      if (draw) updates.push(draw)
      return
    }
    // Weights set on the body lie across it, with a kettlebell standing up or hanging down.
    const one = p.at === 'near' ? weight() : has('dumbbells') ? dumbbell() : has('kettlebells') ? kettlebell() : null
    if (!one) return
    updates.push((s) => {
      const n = near(s)
      if (p.at === 'near') return (one as NonNullable<ReturnType<typeof weight>>)(n.grip, n.gripAxis, n)
      const set = one as ReturnType<typeof kettlebell>
      if (p.at === 'thighs') return set(middle(s.left.knee, s.right.knee).add(new Vector3(0, 0.12, -0.08)), X, Y)
      if (p.at === 'toes') return set(n.toe.clone().add(new Vector3(0, 0.03, -0.02)), X, DOWN)
      if (p.at === 'belt') return set(s.pelvis.clone().add(new Vector3(0, -0.36, 0.24)), X, DOWN)
      set(s.pelvis, X, DOWN)
    })
  }

  const spot = (s: BodyState, at: Spot): Vector3[] => {
    switch (at) {
      case 'hands': return [s.left.grip, s.right.grip]
      case 'near': return [near(s).grip]
      case 'far': return [far(s).grip]
      case 'neck': return [-0.07, 0.07].map((x) => s.neck.clone().add(new Vector3(x, 0.01, -0.06).applyQuaternion(s.chestQ)))
      case 'hips': return [-0.16, 0.16].map((x) => s.pelvis.clone().add(new Vector3(x, 0, 0.13).applyQuaternion(s.pelvisQ)))
      case 'knees': return [s.left, s.right].map((l) => l.knee.clone().add(new Vector3(0, 0, -0.07)))
      case 'nearFoot': return [near(s).ankle]
      case 'feet': return [s.left.ankle, s.right.ankle]
    }
  }

  const line = (p: Extract<Prop, { kind: 'line' }>) => {
    if (p.only && !p.only.some(has)) return
    const isCable = has('cables')
    const material = isCable ? steel : band
    const radius = isCable ? 0.006 : 0.011
    if (p.bar === -2) {
      const r = rod(radius, material)
      updates.push((s) => r(s.left.grip, s.right.grip))
      return
    }
    if (p.bar === -1) {
      const rods = [rod(radius, material), rod(radius, material)]
      updates.push((s) => rods.forEach((r, i) => r(i ? s.left.grip : s.right.grip, spot(s, p.to)[0]!.clone().add(new Vector3(0, -0.04, 0.05)))))
      return
    }
    if (p.from === 'feet') {
      const rods = [rod(radius, material), rod(radius, material)]
      updates.push((s) => {
        const ends = spot(s, p.to)
        ;[s.left, s.right].forEach((side, i) => rods[i]!(side.toe.clone().add(new Vector3(0, -0.005, -0.05)), ends[i] ?? ends[0]!))
      })
      return
    }

    const from = place(p.from)
    points.push(from)
    if (isCable) {
      // An upright with a pulley, set just behind the point where the cable leaves it.
      const away = new Vector3(from.x, 0, from.z).normalize().multiplyScalar(0.07)
      if (away.lengthSq() < 1e-6 || (Math.abs(from.x) < 0.01 && from.y > 2 && from.z < 0.3)) away.set(0, 0, 0.6)
      const post = rod(0.035, frame)
      const base = from.clone().add(away)
      post(base.clone().setY(0), base.clone().setY(2.2))
      box(base.x, 0.02, base.z, 0.34, 0.04, 0.34)
      rod(0.022, frame)(from.clone(), base.clone().setY(from.y))
      const pulley = rod(0.045, iron)
      const across = Math.abs(from.x) > 0.5 ? new Vector3(0, 0, 0.012) : new Vector3(0.012, 0, 0)
      pulley(from.clone().sub(across), from.clone().add(across))
    } else {
      const knot = mesh(bell, iron)
      knot.position.copy(from)
      knot.scale.setScalar(0.35)
    }

    const count = isCable && p.to === 'hands' ? 1 : 2
    const rods = Array.from({ length: count }, () => rod(radius, material))
    const grip = isCable && p.to === 'hands' ? { bar: p.bar ? rod(0.014, steel) : null, l: rod(0.006, steel), r: rod(0.006, steel) } : null
    updates.push((s) => {
      const ends = spot(s, p.to)
      if (!grip) return rods.forEach((r, i) => r(from, ends[i] ?? ends[0]!))
      const [a, b] = ends as [Vector3, Vector3]
      const mid = middle(a, b)
      const join = mid.clone().add(from.clone().sub(mid).normalize().multiplyScalar(0.09))
      rods[0]!(from, join)
      grip.l(join, a)
      grip.r(join, b)
      if (grip.bar) {
        const axis = a.clone().sub(b).normalize()
        grip.bar(mid.clone().addScaledVector(axis, p.bar!), mid.clone().addScaledVector(axis, -p.bar!))
      }
    })
  }

  for (const p of motion.props ?? []) {
    switch (p.kind) {
      case 'load':
        load(p)
        break
      case 'line':
        line(p)
        break
      case 'bench': {
        // A negative width puts the bench off to that side, for the Copenhagen plank.
        const offset = p.wide !== undefined && p.wide < 0 ? p.wide : 0
        const wide = p.wide !== undefined && p.wide > 0 ? p.wide : 0.3
        const z = p.x + p.w / 2
        box(offset, p.y - 0.035, z, wide, 0.07, p.w, iron)
        for (const dz of [-1, 1]) box(offset, (p.y - 0.07) / 2, z + dz * (p.w / 2 - 0.06), wide * 0.8, p.y - 0.07, 0.04)
        points.push(new Vector3(offset, 0, p.x), new Vector3(offset, p.y, p.x + p.w))
        break
      }
      case 'box':
        box(0, p.y / 2, p.x + p.w / 2, p.wide ?? 0.5, p.y, p.w)
        points.push(new Vector3(0, 0, p.x), new Vector3(0, p.y, p.x + p.w))
        break
      case 'incline': {
        const a = place(p.from)
        const b = place(p.to)
        const m = middle(a, b)
        const pad = box(0, m.y, m.z, 0.28, 0.06, a.distanceTo(b), iron)
        pad.rotation.x = -Math.atan2(b.y - a.y, b.z - a.z)
        box(0, m.y / 2, m.z, 0.05, m.y, 0.05)
        break
      }
      case 'anchor': {
        rod(0.035, iron)(new Vector3(-0.3, p.y, p.x), new Vector3(0.3, p.y, p.x))
        for (const x of [-0.3, 0.3]) rod(0.02, frame)(new Vector3(x, 0, p.x), new Vector3(x, p.y, p.x))
        break
      }
      case 'wedge': {
        const slab = box(0, 0.075, p.x + 0.17, 0.36, 0.02, 0.38, iron)
        slab.rotation.x = 0.4
        box(0, 0.06, p.x + 0.02, 0.34, 0.12, 0.03)
        break
      }
      case 'wall':
        box(0, 1.1, p.x + (p.x < 0 ? -0.03 : 0.03), 1.5, 2.2, 0.06)
        break
      case 'overheadBar': {
        const bar = rod(0.016, steel)
        updates.push((s) => {
          const m = middle(s.left.grip, s.right.grip)
          bar(m.clone().add(new Vector3(-0.75 - m.x, 0, 0)), m.clone().add(new Vector3(0.75 - m.x, 0, 0)))
        })
        break
      }
      case 'dipBars': {
        const bars = [rod(0.016, steel), rod(0.016, steel)]
        const posts = [rod(0.02, frame), rod(0.02, frame)]
        updates.push((s) => [s.left.grip, s.right.grip].forEach((g, i) => {
          bars[i]!(g.clone().add(new Vector3(0, 0, -0.34)), g.clone().add(new Vector3(0, 0, 0.3)))
          posts[i]!(g.clone().add(new Vector3(0, 0, -0.3)), new Vector3(g.x, 0, g.z - 0.3))
        }))
        break
      }
      case 'table':
        box(0, p.y, p.x - 0.36, 1.1, 0.04, 0.8)
        for (const x of [-0.5, 0.5]) box(x, p.y / 2, p.x - 0.7, 0.05, p.y, 0.05)
        break
    }
  }

  return { group, points, update: (s) => updates.forEach((u) => u(s)) }
}

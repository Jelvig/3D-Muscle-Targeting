/**
 * Measures where the demo body touches the floor and its gear. Used by the tests, and by
 * `npm run check:contact`, so that hands and feet sit on things and do not go through them.
 */
import { readFile } from 'node:fs/promises'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { BoxGeometry, CylinderGeometry, Mesh, SphereGeometry, Vector3 } from 'three'
import type { EquipmentId } from '../data/types'
import { rest, type BodyState } from './body'
import { buildProps } from './props'
import S from './skeleton.json'
import { bodyAt, PIVOTS } from './pose'
import { motions } from './motions'

export type Region = 'hand' | 'arm' | 'foot' | 'leg' | 'torso' | 'head'

interface Point {
  p: Vector3
  joints: number[]
  weights: number[]
  region: Region
  side: 1 | -1
}

const regionOf = (bone: string): Region => {
  const b = bone.replace(/[LR]$/, '')
  if (b === 'hand' || b === 'finger' || b === 'tip') return 'hand'
  if (b === 'arm' || b === 'elbow' || b === 'fore') return 'arm'
  if (b === 'foot' || b === 'toes') return 'foot'
  if (b === 'thigh' || b === 'knee' || b === 'shank') return 'leg'
  return b === 'head' ? 'head' : 'torso'
}

/** A sample of the skinned mesh. Hands and feet keep every point. */
export async function loadPoints(): Promise<Point[]> {
  await MeshoptDecoder.ready
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  const doc = await io.readBinary(new Uint8Array(await readFile('public/model/demo-body.glb')))
  const points: Point[] = []
  let n = 0
  for (const node of doc.getRoot().listNodes()) {
    const prim = node.getMesh()?.listPrimitives()[0]
    if (!prim || node.getName().endsWith('|deep')) continue
    const [P, J, W] = ['POSITION', 'JOINTS_0', 'WEIGHTS_0'].map((k) => prim.getAttribute(k)!)
    const m = node.getWorldMatrix()
    for (let i = 0; i < P!.getCount(); i++) {
      const v = P!.getElement(i, []) as number[]
      const joints = J!.getElement(i, []) as number[]
      const weights = W!.getElement(i, []) as number[]
      const region = regionOf(S.bones[joints[0]!]!)
      if (region !== 'hand' && region !== 'foot' && n++ % 6) continue
      const at = [0, 1, 2].map((k) => m[k]! * v[0]! + m[4 + k]! * v[1]! + m[8 + k]! * v[2]! + m[12 + k]!)
      points.push({ p: new Vector3(...(at as [number, number, number])).multiplyScalar(S.scale), joints, weights, region, side: at[0]! >= 0 ? 1 : -1 })
    }
  }
  return points
}

const pivots = S.bones.map((b) => rest(PIVOTS[b.replace(/[LR]$/, '') as keyof typeof PIVOTS], b.endsWith('R') ? -1 : 1))

function skin(points: Point[], s: BodyState): Vector3[] {
  const t = new Vector3()
  return points.map(({ p, joints, weights }) => {
    const out = new Vector3()
    for (let k = 0; k < 4; k++) {
      const w = weights[k]!
      if (!w) continue
      const b = s.bones[joints[k]!]!
      out.addScaledVector(t.copy(p).sub(pivots[joints[k]!]!).applyQuaternion(b.q).add(b.p), w)
    }
    return out
  })
}

export interface Contact {
  demo: string
  phase: number
  /** Lowest point of each part, in metres. The floor is 0. */
  low: Record<string, number>
  /** How far each part goes into a piece of gear, in metres. */
  inside: { part: string; gear: string; depth: number }[]
}

export const PHASES = [0, 0.25, 0.5]

export function contactsOf(demo: string, gear: EquipmentId[], points: Point[], phases = PHASES): Contact[] {
  const motion = motions[demo]!
  const props = buildProps(motion, gear)
  return phases.map((phase) => {
    const state = bodyAt(motion, phase, gear)
    props.update(state)
    props.group.updateMatrixWorld(true)
    const at = skin(points, state)
    const low: Contact['low'] = {}
    const deepest = new Map<string, Contact['inside'][number]>()
    const solids: { gear: string; depth: (p: Vector3) => number }[] = []
    props.group.traverse((o) => {
      if (!(o instanceof Mesh)) return
      const size = o.scale
      const inverse = o.matrixWorld.clone().invert()
      const l = new Vector3()
      if (o.geometry instanceof CylinderGeometry) {
        // Bands and cables are thin and lie against the skin on purpose.
        if (size.x < 0.0125) return
        solids.push({ gear: size.x < 0.03 ? 'bar' : size.x < 0.04 ? 'post' : 'plate', depth: (p) => {
          l.copy(p).applyMatrix4(inverse)
          return Math.min((1 - Math.hypot(l.x, l.z)) * size.x, (0.5 - Math.abs(l.y)) * size.y)
        } })
      } else if (o.geometry instanceof BoxGeometry) {
        solids.push({ gear: 'box', depth: (p) => {
          l.copy(p).applyMatrix4(inverse)
          return Math.min((0.5 - Math.abs(l.x)) * size.x, (0.5 - Math.abs(l.y)) * size.y, (0.5 - Math.abs(l.z)) * size.z)
        } })
      } else if (o.geometry instanceof SphereGeometry && size.x > 0.5) {
        solids.push({ gear: 'bell', depth: (p) => 0.085 - p.distanceTo(o.position) })
      }
    })
    points.forEach(({ region, side }, i) => {
      const p = at[i]!
      const part = `${region}${side > 0 ? 'L' : 'R'}`
      low[part] = Math.min(low[part] ?? 9, p.y)
      for (const solid of solids) {
        const depth = solid.depth(p)
        const key = `${part} ${solid.gear}`
        if (depth > (deepest.get(key)?.depth ?? 0.004)) deepest.set(key, { part, gear: solid.gear, depth })
      }
    })
    return { demo, phase, low, inside: [...deepest.values()] }
  })
}

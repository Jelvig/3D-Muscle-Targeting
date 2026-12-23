/**
 * Makes public/model/demo-body.glb from body.glb: a lighter copy of the same anatomy with
 * bone weights, so the exercise demos can bend it. Run with `npm run build:demo-body` after
 * changing body.glb, model-map.json or src/demos/skeleton.json.
 */
import { readFile } from 'node:fs/promises'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { quantize, reorder } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })

const S = JSON.parse(await readFile('src/demos/skeleton.json', 'utf8'))
const map = JSON.parse(await readFile('public/model/model-map.json', 'utf8')).meshes
const source = await io.read('public/model/body.glb')

// Deep muscles that some exercise targets directly. The rest are never seen in a demo.
const DEEP = new Set(['rotator_cuff', 'rotator_cuff_tendons', 'rhomboids', 'erector_spinae', 'hip_flexors', 'biceps_brachii', 'quadriceps_tendon'])
const SKIP = new Set(['context__muscles_deep'])
const RATIO = { context__head: 0.16, context__hands: 0.5, context__feet: 0.14, context__skeleton: 0.4 }

const sub = (a, b) => a.map((v, i) => v - b[i])
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a) => a.map((v) => v / Math.hypot(...a))
const step = (lo, hi, x) => {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)))
  return t * t * (3 - 2 * t)
}

/** Split a weight across a joint through its half-bend helper bone, which keeps the volume. */
const across = (t, a, mid, b, k = 1) => [[a, (1 - t) ** 2 * k], [mid, 2 * t * (1 - t) * k], [b, t * t * k]]

const ARM = unit(sub(S.elbow, S.shoulder))
const ARM_LENGTH = Math.hypot(...sub(S.elbow, S.shoulder))
const FORE = unit(sub(S.wrist, S.elbow))
const HAND = unit(sub(S.knuckle, S.wrist))
const ELBOW = unit([0, 1, 2].map((i) => ARM[i] + FORE[i]))

function torso([, y]) {
  if (y > 1.38) {
    const t = step(1.4, 1.5, y)
    return [['chest', 1 - t], ['head', t]]
  }
  return across(step(0.93, 1.15, y), 'pelvis', 'spine', 'chest')
}

/** `t` is how far a point has moved from the chest to the upper arm. */
function shoulder(p, t) {
  const base = torso(p)
  const [[, a], [, m], [, b]] = across(t, '', '', '')
  return [...base.map(([n, w]) => [n, w * a]), ['shoulder', m], ['arm', b]]
}

function arm(p) {
  const u = dot(sub(p, S.shoulder), ARM) / ARM_LENGTH
  if (u < 0.6) return shoulder(p, step(-0.2, 0.4, u))
  const e = dot(sub(p, S.elbow), ELBOW)
  if (e < 0.08) return across(step(-0.055, 0.055, e), 'arm', 'elbow', 'fore')
  const w = dot(sub(p, S.wrist), HAND)
  if (w < 0.03) return [['fore', 1 - step(-0.02, 0.02, w)], ['hand', step(-0.02, 0.02, w)]]
  const k = dot(sub(p, S.knuckle), HAND)
  const f = step(-0.008, 0.012, k)
  const g = step(0.034, 0.052, k)
  return [['hand', 1 - f], ['finger', f * (1 - g)], ['tip', f * g]]
}

function leg(p) {
  const [, y, z] = p
  if (y > 0.6) return across(1 - step(0.73, 0.9, y), 'pelvis', 'hip', 'thigh')
  if (y > 0.2) return across(1 - step(0.345, 0.465, y), 'thigh', 'knee', 'shank')
  const a = 1 - step(0.045, 0.09, y - Math.max(0, z) * 0.25)
  const t = step(0.045, 0.08, z) * a
  return [['shank', 1 - a], ['foot', a - t], ['toes', t]]
}

const ARM_IDS = new Set(['biceps_brachii', 'triceps_brachii', 'forearms', 'biceps_tendon'])
const LEG_IDS = new Set(['glutes', 'hip_flexors', 'adductors', 'quadriceps', 'hamstrings', 'calves', 'tibialis_anterior', 'achilles_tendon', 'patellar_tendon', 'quadriceps_tendon'])

function weigh(id, name, x, y, z) {
  const p = [Math.abs(x), y, z]
  if (id === 'context') {
    if (name === 'context__head') return torso([0, Math.max(y, 1.42), 0])
    if (name === 'context__hands') return arm(p)
    if (name === 'context__feet') return leg([p[0], Math.min(y, 0.19), z])
    const outside = p[0] > 0.158 && y < 1.3 && y > 0.6
    if (outside) return arm(p)
    if (y < 0.9 && p[0] > (y < 0.75 ? 0 : 0.055)) return leg(p)
    if (p[0] > 0.12 && y > 1.27) return shoulder(p, 0.5 * step(0.1, 0.18, p[0]))
    return torso(p)
  }
  if (id.endsWith('_deltoid')) return shoulder(p, step(-0.35, 0.42, dot(sub(p, S.shoulder), ARM) / ARM_LENGTH))
  if (ARM_IDS.has(id)) return arm(p)
  if (LEG_IDS.has(id)) return leg(p)
  if (id === 'pectoralis_major') return shoulder(p, 0.92 * step(0.05, 0.185, p[0]))
  if (id === 'latissimus_dorsi') return shoulder(p, 0.9 * step(0.075, 0.18, p[0]) * step(1.08, 1.24, y))
  if (id === 'trapezius') return shoulder(p, 0.5 * step(0.05, 0.17, p[0]) * step(1.3, 1.37, y))
  if (id.startsWith('rotator_cuff')) return shoulder(p, 0.65 * step(0.08, 0.18, p[0]))
  return torso(p)
}

const groups = new Map()
for (const node of source.getRoot().listNodes()) {
  const info = map[node.getName()]
  if (!info || SKIP.has(node.getName())) continue
  if (info.id !== 'context' && info.layer === 'deep' && !DEEP.has(info.id)) continue
  const key = info.id === 'context' ? node.getName() : `${info.id}|${info.layer}`
  if (!groups.has(key)) groups.set(key, [])
  groups.get(key).push({ node, info })
}

const out = new Document()
const buffer = out.createBuffer()
const scene = out.createScene()
let triangles = 0

for (const [key, items] of groups) {
  const position = [], normal = [], joints = [], weights = [], index = []
  for (const { node, info } of items) {
    const prim = node.getMesh().listPrimitives()[0]
    const m = node.getWorldMatrix()
    const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL')
    const n = P.getCount()
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3)
    const v = []
    for (let i = 0; i < n; i++) {
      P.getElement(i, v)
      for (let k = 0; k < 3; k++) pos[i * 3 + k] = m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k]
      N.getElement(i, v)
      nor.set(unit(v.slice(0, 3)), i * 3)
    }
    const all = new Uint32Array(prim.getIndices().getArray())
    const target = Math.floor((all.length * (RATIO[node.getName()] ?? 0.34)) / 3) * 3
    const [small] = MeshoptSimplifier.simplify(all, pos, 3, target, 0.02)
    const seen = new Map()
    for (const i of small) {
      if (!seen.has(i)) {
        seen.set(i, position.length / 3)
        const [x, y, z] = pos.subarray(i * 3, i * 3 + 3)
        position.push(x, y, z)
        normal.push(...nor.subarray(i * 3, i * 3 + 3))
        const side = x >= 0 ? 'L' : 'R'
        const total = new Map()
        for (const [name, w] of weigh(info.id, node.getName(), x, y, z)) {
          if (w <= 0.004) continue
          const at = S.bones.includes(name) ? S.bones.indexOf(name) : S.bones.indexOf(name + side)
          if (at < 0) throw new Error(`Unknown bone ${name}`)
          total.set(at, (total.get(at) ?? 0) + w)
        }
        const top = [...total].sort((a, b) => b[1] - a[1]).slice(0, 4)
        const sum = top.reduce((s, [, w]) => s + w, 0)
        const bytes = top.map(([, w]) => Math.round((w / sum) * 255))
        bytes[0] += 255 - bytes.reduce((s, w) => s + w, 0)
        for (let k = 0; k < 4; k++) {
          joints.push(top[k]?.[0] ?? 0)
          weights.push(bytes[k] ?? 0)
        }
      }
      index.push(seen.get(i))
    }
  }
  triangles += index.length / 3
  const accessor = (type, array, normalized = false) => out.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer)
  const prim = out.createPrimitive()
    .setAttribute('POSITION', accessor('VEC3', new Float32Array(position)))
    .setAttribute('NORMAL', accessor('VEC3', new Float32Array(normal)))
    .setAttribute('JOINTS_0', accessor('VEC4', new Uint8Array(joints)))
    .setAttribute('WEIGHTS_0', accessor('VEC4', new Uint8Array(weights), true))
    .setIndices(accessor('SCALAR', new Uint32Array(index)))
  scene.addChild(out.createNode(key).setMesh(out.createMesh(key).addPrimitive(prim)))
}

await out.transform(
  reorder({ encoder: MeshoptEncoder }),
  quantize({ pattern: /^(POSITION|NORMAL)$/, quantizePosition: 13, quantizeNormal: 8, quantizationVolume: 'scene' }),
)
out.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
await io.write('public/model/demo-body.glb', out)
console.log(`${groups.size} meshes, ${Math.round(triangles)} triangles`)

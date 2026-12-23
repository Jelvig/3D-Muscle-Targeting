import {
  Bone, BufferAttribute, CircleGeometry, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, Scene, Skeleton, SkinnedMesh, SRGBColorSpace,
  Vector3, WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { muscleById, type EquipmentId } from '../data'
import { COLORS } from '../lib/colors'
import { freeBody, planarBody, rest, type BodyState, type FreePose } from './body'
import type { Highlights } from './highlights'
import { motions, type Motion } from './motions'
import { buildProps, type PropSet } from './props'
import { lerpPose, type Pose } from './rig'
import S from './skeleton.json'

export interface Shot {
  demo: string
  gear: EquipmentId[]
  highlights: Highlights
  /** Where in the repetition, from 0 to 1. */
  phase: number
  /** Camera angle around the body in degrees. 0 is in front, 90 is the body's left. */
  azimuth: number
  elevation: number
}

const FOV = 26
const smooth = (x: number) => x * x * (3 - 2 * x)

export function bodyAt(m: Motion, phase: number): BodyState {
  const mix = <T extends object>(base: T, parts: Partial<T>[]): T => {
    const frames = parts.map((f) => ({ ...base, ...f }))
    if (m.play === 'cycle') {
      const x = phase * frames.length
      const i = Math.floor(x) % frames.length
      return lerpPose(frames[i]!, frames[(i + 1) % frames.length]!, x - Math.floor(x))
    }
    // There and back, with a short pause at each end.
    const there = phase < 0.5 ? phase * 2 : 2 - phase * 2
    return lerpPose(frames[0]!, frames[1] ?? frames[0]!, smooth(Math.min(1, Math.max(0, (there - 0.08) / 0.84))))
  }
  return m.planar ? planarBody(mix<Pose>(m.base, m.frames), m.style ?? {}) : freeBody(mix<FreePose>(m.base, m.frames), m.style ?? {})
}

/** Deep muscles are drawn through the ones above them, but only from the side they are on. */
const SEEN_FROM: Record<string, 1 | -1> = {
  rhomboids: -1, rotator_cuff: -1, rotator_cuff_tendons: -1, erector_spinae: -1, hip_flexors: 1,
}

interface Part {
  id: string
  mesh: SkinnedMesh
  material: MeshStandardMaterial
  deep: boolean
  base: Color
}

export class DemoStage {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(FOV, 1, 0.1, 30)
  private bones = S.bones.map(() => new Bone())
  private props = new Map<string, PropSet>()
  private framing = new Map<string, Vector3[]>()
  private light = new DirectionalLight('#ffffff', 2.6)
  private current: PropSet | null = null

  private constructor(private parts: Part[]) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true })
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    this.scene.background = new Color(COLORS.ground)

    const names = S.bones.map((b) => (/[LR]$/.test(b) ? b.slice(0, -1) : b))
    const pivots = { pelvis: 'hipCentre', spine: 'waist', chest: 'waist', head: 'neck', shoulder: 'shoulder', arm: 'shoulder', elbow: 'elbow', fore: 'elbow', hand: 'wrist', finger: 'knuckle', tip: 'finger', hip: 'hip', thigh: 'hip', knee: 'knee', shank: 'knee', foot: 'ankle', toes: 'ball' } as const
    const inverses = S.bones.map((b, i) => {
      const p = rest(pivots[names[i] as keyof typeof pivots], b.endsWith('R') ? -1 : 1)
      return new Matrix4().makeTranslation(-p.x, -p.y, -p.z)
    })
    const root = new Group()
    root.add(...this.bones)
    this.scene.add(root)
    const skeleton = new Skeleton(this.bones, inverses)
    for (const part of parts) {
      part.mesh.bind(skeleton, new Matrix4())
      this.scene.add(part.mesh)
    }

    const floor = new Mesh(new CircleGeometry(1.7, 64), new MeshStandardMaterial({ color: '#24282d', roughness: 1 }))
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    const rim = new Mesh(new CircleGeometry(1.72, 64), new MeshBasicMaterial({ color: '#30353b' }))
    rim.rotation.x = -Math.PI / 2
    rim.position.y = -0.003
    this.scene.add(floor, rim)

    this.scene.add(new HemisphereLight('#f6f3ee', '#3a3d44', 1.7))
    this.light.castShadow = true
    this.light.shadow.mapSize.set(1024, 1024)
    Object.assign(this.light.shadow.camera, { left: -1.8, right: 1.8, top: 2.4, bottom: -1.4, near: 0.5, far: 9 })
    this.light.shadow.normalBias = 0.02
    this.scene.add(this.light, this.light.target)
    const back = new DirectionalLight('#dfe8ff', 1.6)
    back.position.set(-1, 3, -4)
    this.scene.add(back)
  }

  static async load(url: string): Promise<DemoStage> {
    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    const gltf = await loader.loadAsync(url)
    gltf.scene.updateMatrixWorld(true)
    const parts: Part[] = []
    gltf.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return
      const name = (o.userData.name as string | undefined) ?? o.name
      const [id, layer] = name.startsWith('context') ? ['context', ''] : [muscleIdFrom(name), name.endsWith('deep') ? 'deep' : 'superficial']
      const geometry = o.geometry.clone()
      // The file stores compact integers. Skinning needs real positions at demo scale.
      const source = geometry.getAttribute('position')
      const position = new Float32Array(source.count * 3)
      const p = new Vector3()
      for (let i = 0; i < source.count; i++) p.fromBufferAttribute(source, i).applyMatrix4(o.matrixWorld).multiplyScalar(S.scale).toArray(position, i * 3)
      geometry.setAttribute('position', new BufferAttribute(position, 3))
      const isTendon = muscleById.get(id)?.type === 'tendon'
      const base = new Color(name === 'context__skeleton' ? '#a9a69e' : isTendon ? '#b9b6ad' : id === 'context' ? '#74787d' : '#84888d')
      const material = new MeshStandardMaterial({ color: base, roughness: 0.68, side: DoubleSide })
      const mesh = new SkinnedMesh(geometry, material)
      mesh.frustumCulled = false
      mesh.castShadow = layer !== 'deep'
      parts.push({ id, mesh, material, deep: layer === 'deep' && id in SEEN_FROM, base })
    })
    return new DemoStage(parts)
  }

  /** Draw one moment of an exercise into a 2D canvas. */
  draw(canvas: HTMLCanvasElement, shot: Shot) {
    const motion = motions[shot.demo]
    const ctx = canvas.getContext('2d')
    if (!motion || !ctx || !canvas.width || !canvas.height) return
    const state = bodyAt(motion, shot.phase)
    state.bones.forEach((b, i) => {
      this.bones[i]!.position.copy(b.p)
      this.bones[i]!.quaternion.copy(b.q)
    })

    const key = `${shot.demo}|${shot.gear.join()}`
    let props = this.props.get(key)
    if (!props) this.props.set(key, (props = buildProps(motion, shot.gear)))
    if (this.current !== props) {
      if (this.current) this.scene.remove(this.current.group)
      this.scene.add(props.group)
      this.current = props
    }
    props.update(state)

    this.aim(key, motion, props, shot, canvas.width / canvas.height)
    this.paint(state, shot.highlights)
    this.renderer.setSize(canvas.width, canvas.height, false)
    this.renderer.render(this.scene, this.camera)
    ctx.drawImage(this.renderer.domElement, 0, 0)
  }

  private paint(state: BodyState, highlights: Highlights) {
    const toCamera = this.camera.position.clone().sub(state.neck)
    const facing = Math.sign(new Vector3(0, 0, 1).applyQuaternion(state.chestQ).dot(toCamera))
    for (const part of this.parts) {
      const h = highlights[part.id]
      const m = part.material
      m.color.copy(h ? tint.set(h) : part.base)
      m.emissive.set(h ?? '#000000')
      m.emissiveIntensity = h ? 0.28 : 0
      if (!part.deep) continue
      const through = !!h && facing === SEEN_FROM[part.id]
      part.mesh.visible = through
      part.mesh.renderOrder = through ? 10 : 0
      m.depthTest = !through
      m.transparent = through
      m.opacity = through ? 0.82 : 1
    }
  }

  /** Fit the whole movement and its gear, so the camera stays still as the body moves. */
  private aim(key: string, motion: Motion, props: PropSet, shot: Shot, aspect: number) {
    let points = this.framing.get(key)
    if (!points) {
      points = [...props.points]
      for (let i = 0; i < 8; i++) {
        const s = bodyAt(motion, i / 8)
        for (const side of [s.left, s.right]) points.push(side.grip, side.elbow, side.shoulder, side.knee, side.toe, side.ankle)
        points.push(s.pelvis, s.head, s.head.clone().add(new Vector3(0, 0.14, 0)))
      }
      this.framing.set(key, points)
    }
    const az = (shot.azimuth * Math.PI) / 180
    const el = (shot.elevation * Math.PI) / 180
    const dir = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
    const right = new Vector3(Math.cos(az), 0, -Math.sin(az))
    const up = new Vector3().crossVectors(dir, right)
    const range = (axis: Vector3) => {
      const d = points.map((p) => p.dot(axis))
      return [Math.min(...d), Math.max(...d)] as const
    }
    const [x0, x1] = range(right)
    const [y0, y1] = range(up)
    const [z0, z1] = range(dir)
    const t = Math.tan((FOV / 2) * (Math.PI / 180))
    const half = Math.max((y1 - y0) / 2 + 0.12, ((x1 - x0) / 2 + 0.12) / aspect)
    const target = new Vector3().addScaledVector(right, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2).addScaledVector(dir, (z0 + z1) / 2)
    this.camera.aspect = aspect
    this.camera.position.copy(target).addScaledVector(dir, half / t + (z1 - z0) * 0.35)
    this.camera.lookAt(target)
    this.camera.updateProjectionMatrix()
    this.light.position.copy(target).addScaledVector(dir, 2.2).addScaledVector(right, -1.2).add(new Vector3(0, 3, 0))
    this.light.target.position.copy(target)
  }
}

const tint = new Color()
const ids = [...muscleById.keys()].sort((a, b) => b.length - a.length)
/** GLTFLoader strips characters such as "|" from node names, so match on the id itself. */
const muscleIdFrom = (name: string) => ids.find((id) => name.startsWith(id)) ?? 'context'

let shared: Promise<DemoStage> | undefined
/** One renderer draws every demo, because browsers limit how many 3D canvases a page may have. */
export const loadStage = () => (shared ??= DemoStage.load(`${import.meta.env.BASE_URL}model/demo-body.glb`))

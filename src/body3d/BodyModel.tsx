import { useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Color, DoubleSide, Mesh, MeshStandardMaterial, Vector3, type Object3D } from 'three'
import { acceleratedRaycast, MeshBVH } from 'three-mesh-bvh'
import modelMap from '../../public/model/model-map.json'
import { exerciseById, muscleById, sideOf } from '../data'
import { highlightsFor } from '../demos/highlights'
import { COLORS } from '../lib/colors'
import { useStore } from '../state/store'
import { LEVEL_COLORS } from '../workout/heat'
import { useWorkout } from '../workout/store'
import { useLoadColors } from '../workout/useLoads'

interface PartInfo {
  id: string
  side: string
  part: string
  layer: string
}

const parts = modelMap.meshes as Record<string, PartInfo>
const MODEL_URL = `${import.meta.env.BASE_URL}model/body.glb`
/** Kept in every layer so the figure still reads as a person. */
const ALWAYS_VISIBLE = new Set(['context__head', 'context__hands', 'context__feet', 'context__skeleton'])

const MUSCLE = new Color('#a34d43')
const MUSCLE_ALT = new Color('#8f443d')
const CONTEXT = new Color('#6d6a68')
const BONE = new Color('#b9b2a3')
const QUIET = new Color('#4d4846')
const ACTIVE = new Color(COLORS.primary)
/** Tendons always stand out from the muscles, so people can see where to click. */
const TENDON = new Color(COLORS.tendon)
const TENDON_GLOW = 0.3
/** Tendons are thin, so a pointer this close to one (in metres) counts as on it. Fingers get more room. */
const TENDON_REACH = 0.012
const TOUCH_REACH = 0.022
const ACTIVE_TENDON = new Color(COLORS.tendonPicked)
const IDLE = new Color(LEVEL_COLORS.None)
const BLACK = new Color('#000000')

useGLTF.preload(MODEL_URL)

interface Entry {
  mesh: Mesh
  info: PartInfo
  material: MeshStandardMaterial
  base: Color
  isTendon: boolean
}

const prepared = new WeakMap<Object3D, Entry[]>()

/**
 * Give every part its own material and a fast raycasting index. Cached per scene, because
 * React may run this twice and only one set of materials can be on the meshes.
 */
function prepare(scene: Object3D): Entry[] {
  const cached = prepared.get(scene)
  if (cached) return cached
  const list: Entry[] = []
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return
    const info = parts[o.name]
    if (!info) return
    const isTendon = muscleById.get(info.id)?.type === 'tendon'
    // A slight tone shift between neighbouring parts keeps the anatomy readable.
    const shade = [...info.part].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 97, 7) / 97
    const base =
      info.id === 'context'
        ? o.name === 'context__skeleton' ? BONE : CONTEXT
        : isTendon ? TENDON.clone() : MUSCLE.clone().lerp(MUSCLE_ALT, shade)
    const material = new MeshStandardMaterial({ color: base, roughness: 0.62, metalness: 0, side: DoubleSide, toneMapped: !isTendon })
    o.material = material
    o.geometry.boundsTree = new MeshBVH(o.geometry)
    list.push({ mesh: o, info, material, base, isTendon })
  })
  prepared.set(scene, list)
  return list
}

export function BodyModel() {
  const { scene } = useGLTF(MODEL_URL)
  const invalidate = useThree((s) => s.invalidate)
  const selectedId = useStore((s) => s.selectedId)
  const hoveredId = useStore((s) => s.hovered?.id)
  const exerciseId = useStore((s) => s.exerciseId)
  const soloId = useStore((s) => s.soloId)
  const deepOnly = useStore((s) => s.layerInfo.deepOnly)
  const layer = useStore((s) => s.layer)
  const showTendons = useStore((s) => s.showTendons)

  const entries = useMemo(() => prepare(scene), [scene])

  useEffect(() => {
    const surface = new Set<string>()
    const deep = new Set<string>()
    for (const { info } of entries) (info.layer === 'deep' ? deep : surface).add(info.id)
    useStore.getState().setLayerInfo({
      deepOnly: new Set([...deep].filter((id) => !surface.has(id))),
      surfaceOnly: new Set([...surface].filter((id) => !deep.has(id))),
    })
  }, [entries])

  // Hidden parts must not catch the pointer, so visibility and raycasting change together.
  useEffect(() => {
    for (const { mesh, info, isTendon } of entries) {
      const visible = isTendon
        ? showTendons
        : ALWAYS_VISIBLE.has(mesh.name) || layer === 'surface' || info.layer === 'deep'
      mesh.visible = visible
      mesh.raycast = visible ? acceleratedRaycast : () => {}
    }
    invalidate()
  }, [entries, layer, showTendons, invalidate])

  /** Colours to light, or null when nothing is chosen. */
  const loadColors = useLoadColors()
  const planning = useStore((s) => s.tab === 'workout')
  const focusId = useWorkout((s) => s.focusId)
  const lit = useMemo(() => {
    if (planning) return new Map(loadColors.map(([id, c]) => [id, new Color(c)]))
    const exercise = exerciseId && exerciseById.get(exerciseId)
    const colors = exercise ? highlightsFor(exercise, soloId) : selectedId ? { [selectedId]: activeColor(selectedId) } : null
    return colors && new Map(Object.entries(colors).map(([id, c]) => [id, new Color(c)]))
  }, [planning, loadColors, exerciseId, soloId, selectedId])

  useEffect(() => invalidate(), [lit, hoveredId, focusId, invalidate])

  // Ease colours toward their target, and only keep rendering while something is changing.
  useFrame(({ camera }, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 14)
    let moving = false
    for (const { mesh, material, info, base, isTendon } of entries) {
      const chosen = lit?.get(info.id)
      const isHovered = info.id === hoveredId || (planning && info.id === focusId)
      const active = chosen ?? (planning ? IDLE : isTendon ? ACTIVE_TENDON : ACTIVE)
      const color = planning && !chosen && info.id !== 'context' ? IDLE : chosen || isHovered ? active : lit && info.id !== 'context' ? tmp.copy(base).lerp(QUIET, exerciseId ? 0.8 : isTendon ? 0.3 : 0.45) : base
      const glow = planning ? (isHovered ? 0.55 : chosen ? 0.16 : 0) : chosen ? 0.42 : isHovered ? 0.24 : isTendon && !lit ? TENDON_GLOW : 0
      // An exercise can work a muscle that lies under others. Draw it through them, from its own side.
      // Buried tendons always show through, or nobody would know they are there. Not through the whole chest, though.
      const buried = layer === 'surface' && deepOnly.has(info.id)
      const through = buried && (isTendon ? (planning || exerciseId ? !!chosen : true) && !isFarSide(info.side, camera.position) : (planning || !!exerciseId) && !!chosen && camera.position.z < 0 === (sideOf(info.id) === 'back'))
      // Load colours have to match the legend, so they skip the film-like toning too.
      const toned = !isTendon && !planning
      if (material.toneMapped !== toned) {
        material.toneMapped = toned
        material.needsUpdate = true
      }
      if (material.transparent !== through) {
        material.transparent = through
        material.depthTest = !through
        material.opacity = through ? 0.75 : 1
        material.needsUpdate = true
        mesh.renderOrder = through ? 10 : 0
      }
      if (glow > 0) material.emissive.copy(chosen || isHovered ? active : base)
      const gap = Math.abs(material.color.r - color.r) + Math.abs(material.color.g - color.g) + Math.abs(material.color.b - color.b) + Math.abs(material.emissiveIntensity - glow)
      if (gap > 0.004) {
        material.color.lerp(color, k)
        material.emissiveIntensity += (glow - material.emissiveIntensity) * k
        moving = true
      } else {
        material.color.copy(color)
        material.emissiveIntensity = glow
        if (glow === 0) material.emissive.copy(BLACK)
      }
    }
    if (moving) invalidate()
  })

  /** The tendon under or right beside the pointer, counting those that show through a muscle. */
  const tendonNear = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    const shown = entries.filter((t) => t.isTendon && t.mesh.visible)
    const pierced = shown.find((t) => t.material.transparent && e.intersections.some((i) => i.object === t.mesh))
    if (pierced) return pierced.info
    let best: PartInfo | undefined
    let reach = (e.nativeEvent as PointerEvent).pointerType === 'touch' ? TOUCH_REACH : TENDON_REACH
    for (const { mesh, info } of shown) {
      const hit = mesh.geometry.boundsTree!.closestPointToPoint(mesh.worldToLocal(near.copy(e.point)), found)
      if (!hit) continue
      const gap = mesh.localToWorld(hit.point).distanceTo(e.point)
      if (gap < reach) [best, reach] = [info, gap]
    }
    return best
  }

  const infoAt = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    const info = tendonNear(e) ?? parts[e.object.name]
    return info && info.id !== 'context' ? info : null
  }

  return (
    <primitive
      object={scene}
      onPointerMove={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        if (e.pointerType === 'touch' || e.buttons) return
        const info = infoAt(e)
        useStore.getState().hover(info && { id: info.id, part: info.part })
      }}
      onPointerOut={() => useStore.getState().hover(null)}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        // Ignore the release at the end of a drag.
        if (e.delta > 6) return
        const info = infoAt(e)
        if (!info) return
        if (planning) useWorkout.getState().focus(info.id)
        else useStore.getState().select(info.id)
      }}
    />
  )
}

const activeColor = (id: string) => (muscleById.get(id)?.type === 'tendon' ? COLORS.tendonPicked : COLORS.primary)
/** Seen from the side, the far shoulder is behind the body. The body's own left is +x. */
const isFarSide = (side: string, camera: Vector3) => (side === 'left' ? camera.x : -camera.x) < -0.6 * Math.hypot(camera.x, camera.z)
const tmp = new Color()
const near = new Vector3()
const found = { point: new Vector3(), distance: 0, faceIndex: 0 }

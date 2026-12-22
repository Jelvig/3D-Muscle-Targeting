import { useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Color, DoubleSide, Mesh, MeshStandardMaterial, type Object3D } from 'three'
import { acceleratedRaycast, MeshBVH } from 'three-mesh-bvh'
import modelMap from '../../public/model/model-map.json'
import { muscleById } from '../data'
import { useStore } from '../state/store'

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
const TENDON = new Color('#d8d0bd')
const CONTEXT = new Color('#6d6a68')
const BONE = new Color('#b9b2a3')
const QUIET = new Color('#4d4846')
const ACTIVE = new Color('#ff5b3a')
const ACTIVE_TENDON = new Color('#5fe0d0')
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
        : isTendon ? TENDON : MUSCLE.clone().lerp(MUSCLE_ALT, shade)
    const material = new MeshStandardMaterial({ color: base, roughness: 0.62, metalness: 0, side: DoubleSide })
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

  useEffect(() => invalidate(), [selectedId, hoveredId, invalidate])

  // Ease colours toward their target, and only keep rendering while something is changing.
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 14)
    let moving = false
    for (const { material, info, base, isTendon } of entries) {
      const active = isTendon ? ACTIVE_TENDON : ACTIVE
      const isSelected = info.id === selectedId
      const isHovered = info.id === hoveredId
      const color = isSelected || isHovered ? active : selectedId && info.id !== 'context' ? tmp.copy(base).lerp(QUIET, 0.45) : base
      const glow = isSelected ? 0.42 : isHovered ? 0.24 : 0
      if (glow > 0) material.emissive.copy(active)
      const gap = Math.abs(material.color.r - color.r) + Math.abs(material.color.g - color.g) + Math.abs(material.emissiveIntensity - glow)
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

  const infoAt = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    const info = parts[e.object.name]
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
        if (info) useStore.getState().select(info.id)
      }}
    />
  )
}

const tmp = new Color()

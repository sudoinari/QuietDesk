import * as T from 'three'
import { chamber, damping, driver, frame, microphone } from './acoustics'
import { battery, board, harness, protection, usb } from './electronics'
import { speakerParts } from './parts'
import type { SpeakerPartId, SpeakerView, XYZ } from './parts'
import { cap, cloth, controls, display, emblem, radiator, ring, strap, weave } from './shell'

export function createSpeakerModel() {
  const root = new T.Group()
  const maps = weave()
  const builders: Record<SpeakerPartId, (group: T.Group, size: XYZ) => void> = {
    front: (g, size) => cloth(g, size, maps, false), back: (g, size) => cloth(g, size, maps, true),
    logo: g => emblem(g), display, controls, strap, capL: cap, capR: cap,
    ringL: ring, ringR: ring, radiatorL: radiator, radiatorR: radiator,
    frame, chamberL: chamber, chamberR: chamber, dampingL: damping, dampingR: damping,
    driverL: driver, driverR: driver, microphone, board, battery, protection, usb, harness,
  }

  // 같은 질감이나 재질은 여러 곳에서 써도 한 번만 해제한다.
  const geometries = new Set<T.BufferGeometry>()
  const textures = new Set<T.Texture>()
  const parts = speakerParts.map(part => {
    const group = new T.Group()
    group.name = part.id
    group.position.set(...part.assembled)
    builders[part.id](group, part.size)
    if (part.id === 'capL') group.rotation.y = Math.PI
    if (part.id.startsWith('ring') || part.id.startsWith('radiator')) {
      group.rotation.y = Math.sign(group.position.x) * Math.PI / 2
    }
    const colors = new Map<T.MeshStandardMaterial, T.Color>()
    group.traverse(object => {
      object.userData.partId = part.id
      if (!(object instanceof T.Mesh)) return
      object.castShadow = true
      object.receiveShadow = true
      geometries.add(object.geometry)
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      for (const material of materials) {
        if (!colors.has(material)) colors.set(material, material.emissive.clone())
        if (material.map) textures.add(material.map)
        if (material.normalMap) textures.add(material.normalMap)
      }
    })
    root.add(group)
    return { part, group, colors }
  })

  function setView(view: SpeakerView, fraction = 1) {
    const t = view === 'exploded' ? T.MathUtils.clamp(fraction, 0, 1) : 0
    for (const { part, group } of parts) {
      group.visible = view !== 'section' || !part.peel
      // 매번 처음 좌표에서 계산해 여러 번 조립해도 오차가 쌓이지 않는다.
      group.position.set(...part.assembled).lerp(new T.Vector3(...part.exploded), t)
    }
    root.updateMatrixWorld(true)
  }

  let selection: SpeakerPartId | null = null
  function highlight(id: SpeakerPartId | null) {
    for (const { part, colors } of parts) {
      for (const [material, original] of colors) {
        material.emissive.copy(original)
        if (part.id === id) material.emissive.add(new T.Color(0x139884))
      }
    }
  }

  function select(id: SpeakerPartId | null) {
    selection = id
    highlight(id)
    return parts.find(item => item.part.id === id)?.part ?? null
  }

  function pick(ray: T.Raycaster): SpeakerPartId | null {
    const groups = parts.filter(item => item.group.visible).map(item => item.group)
    return ray.intersectObjects(groups, true)[0]?.object.userData.partId ?? null
  }

  let disposed = false
  function dispose() {
    if (disposed) return
    disposed = true
    root.removeFromParent()
    for (const geo of geometries) geo.dispose()
    for (const tex of textures) tex.dispose()
    for (const { colors } of parts) for (const m of colors.keys()) m.dispose()
    root.clear()
  }

  setView('exterior')
  return { root, parts, setView, select, highlight, pick, dispose, get selected() { return selection } }
}

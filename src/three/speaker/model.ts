import * as T from 'three'
import { chamber, damping, driver, frame, microphone } from './acoustics'
import { battery, board, harness, protection, usb } from './electronics'
import { compact } from './geometry'
import type { Paint } from './geometry'
import { speakerParts } from './parts'
import type { SpeakerPartId, SpeakerView, XYZ } from './parts'
import { cap, cloth, controls, display, emblem, radiator, ring, strap, weave } from './shell'

// 오른쪽 부품은 왼쪽에서 만든 기하를 그대로 쓴다. 재질은 따로 두어 한쪽만 강조할 수 있다.
const twins: Partial<Record<SpeakerPartId, SpeakerPartId>> = {
  capR: 'capL', ringR: 'ringL', radiatorR: 'radiatorL', chamberR: 'chamberL', dampingR: 'dampingL', driverR: 'driverL',
}

export function createSpeakerModel() {
  const root = new T.Group()
  const maps = weave()
  const builders: Partial<Record<SpeakerPartId, (group: T.Group, size: XYZ) => void>> = {
    front: (g, size) => cloth(g, size, maps, false), back: (g, size) => cloth(g, size, maps, true),
    logo: g => emblem(g), display, controls, strap, capL: cap, ringL: ring, radiatorL: radiator,
    frame, chamberL: chamber, dampingL: damping, driverL: driver,
    microphone, board, battery, protection, usb, harness,
  }

  // 같은 질감이나 재질은 여러 곳에서 써도 한 번만 해제한다.
  const geometries = new Set<T.BufferGeometry>()
  const textures = new Set<T.Texture>()
  const built = new Map<SpeakerPartId, T.Group>()
  const parts = speakerParts.map(part => {
    const group = new T.Group()
    group.name = part.id
    group.position.set(...part.assembled)
    const twin = twins[part.id]
    if (twin) {
      const copies = new Map<T.Material, T.Material>()
      for (const child of built.get(twin)!.children as T.Mesh[]) {
        const paint = child.material as Paint
        if (!copies.has(paint)) copies.set(paint, paint.clone())
        group.add(new T.Mesh(child.geometry, copies.get(paint)))
      }
    } else {
      builders[part.id]!(group, part.size)
      compact(group)
      built.set(part.id, group)
    }
    if (part.id === 'capL') group.rotation.y = Math.PI
    if (part.id.startsWith('ring') || part.id.startsWith('radiator')) {
      group.rotation.y = Math.sign(group.position.x) * Math.PI / 2
    }
    // 울림통은 칸막이가 가운데를 보도록 거울처럼 뒤집고, 드라이버는 단자가 가운데를 보도록 돌린다.
    if (part.id === 'chamberR') group.scale.x = -1
    if (part.id === 'driverR') group.rotation.z = Math.PI
    const colors = new Map<T.MeshStandardMaterial, T.Color>()
    for (const object of group.children as T.Mesh<T.BufferGeometry, Paint>[]) {
      object.userData.partId = part.id
      const { material } = object
      object.castShadow = !material.transparent
      object.receiveShadow = true
      geometries.add(object.geometry)
      colors.set(material, material.emissive.clone())
      if (material.map) textures.add(material.map)
      if (material.normalMap) textures.add(material.normalMap)
    }
    root.add(group)
    return { part, group, colors }
  })

  // t가 0이면 조립, 1이면 분해다. 매번 처음 좌표에서 계산해 여러 번 조립해도 오차가 쌓이지 않는다.
  const far = new T.Vector3()
  function place(t: number) {
    for (const { part, group } of parts) group.position.set(...part.assembled).lerp(far.set(...part.exploded), t)
    root.updateMatrixWorld(true)
  }

  let current: SpeakerView = 'exterior'
  // 조립한 외형에서는 천 안쪽 부품을 그리지 않는다. 캡 안의 라디에이터와 빛 고리는 카메라가 입구(x=97mm)보다
  // 바깥에 있을 때만 보일 수 있다. eyeX는 카메라의 x 좌표이고, null이면 숨기지 않는다. 바뀐 것이 있으면 참이다.
  function conceal(eyeX: number | null) {
    let changed = false
    for (const { part, group } of parts) {
      let seen = current !== 'section' || part.layer !== 'cover'
      if (eyeX !== null && current === 'exterior') {
        if (part.layer === 'inside') seen = false
        if (/^(ring|radiator)/.test(part.id)) seen = Math.sign(part.assembled[0]) * eyeX > 97
      }
      changed ||= group.visible !== seen
      group.visible = seen
    }
    return changed
  }

  function setView(view: SpeakerView, fraction = 1) {
    current = view
    conceal(null)
    place(view === 'exploded' ? T.MathUtils.clamp(fraction, 0, 1) : 0)
  }

  let selection: SpeakerPartId | null = null
  // 재질의 색을 해치지 않을 만큼만 옅게 밝힌다. 카메라가 다가가므로 이 정도면 구분된다.
  const glow = new T.Color(0x9fc4c0).multiplyScalar(0.022)
  function highlight(id: SpeakerPartId | null) {
    for (const { part, colors } of parts) {
      for (const [material, original] of colors) {
        material.emissive.copy(original)
        if (part.id === id) material.emissive.add(glow)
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
  return { root, parts, place, conceal, setView, select, highlight, pick, dispose, get selected() { return selection } }
}

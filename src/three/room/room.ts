import * as T from 'three'
import { isSeatId, type SeatId, type SeatOccupancy, type SeatOccupancyState } from '@/contracts'
import { ROOM, SEAT_LAYOUTS, SPEAKER_SIZE, seatLayout } from '@/domain/seats'
import { architecture } from './architecture'
import { roomCamera, type RoomView } from './camera'
import { facilities } from './facilities'
import { furnish } from './furniture'
import { Parts, buildBatches, cream, ink, lettering, pine, sides } from './parts'

export type RoomOccupancy = readonly Pick<SeatOccupancy, 'seatId' | 'state'>[]
export const stateNames: Record<SeatOccupancyState, string> = {
  reserved: '예약', 'in-use': '이용 중', away: '외출', fixed: '고정석',
}
const stateColor = { reserved: '#874425', 'in-use': '#374569', away: '#705336', fixed: '#574167' }

// 전체 보기의 좌석 번호만 갱신한다. 가구와 카메라는 다시 만들지 않는다.
function markers(scene: T.Scene) {
  let labels: ReturnType<typeof lettering> = null
  function clear() {
    if (!labels) return
    scene.remove(labels)
    labels.geometry.dispose()
    labels.material.map?.dispose()
    labels.material.dispose()
    labels = null
  }
  function refresh(selected: SeatId | null, occupancy: RoomOccupancy) {
    clear()
    const states = new Map(occupancy.map(o => [o.seatId, o.state]))
    const plates = new Parts()
    for (const seat of SEAT_LAYOUTS) {
      const state = states.get(seat.id)
      const active = selected === seat.id
      const text = state ? seat.id + ' ' + stateNames[state] : seat.id
      plates.sign(text, [seat.x, seat.eyeHeight, seat.z], .65, .35,
        active || state ? '#ffffff' : ink, active ? pine : state ? stateColor[state] : '#fffdf5', -Math.PI / 2)
    }
    labels = lettering(plates.signs)
    if (labels) {
      labels.material.depthTest = false
      labels.renderOrder = 10
      scene.add(labels)
    }
  }
  return { clear, refresh, show(visible: boolean) { if (labels) labels.visible = visible } }
}

// 완성 모형이 들어오기 전에는 공용 치수의 간이 모형으로 놓을 곳을 표시한다.
function speakerPreview() {
  const p = new Parts()
  const { width, height, depth } = SPEAKER_SIZE
  p.add('cylinder', '#1d375e', [0, 0, 0], [depth, width, height], 'fabric', [0, 0, Math.PI / 2])
  for (const s of sides) {
    p.add('cylinder', '#162a47', [s * (width / 2 - .008), 0, 0], [depth, .016, height], 'matte', [0, 0, Math.PI / 2])
    p.add('cylinder', cream, [s * (width / 2 - .002), 0, 0], [depth + .001, .002, height], 'light', [0, 0, Math.PI / 2])
  }
  p.at([0, 0, 0], Math.PI).sign('JUNGSAN', [0, 0, depth / 2 + .001], .07, .014, cream)
  p.spot([0, -height / 2 + .001, 0], width * 1.4, depth * 1.8)
  return p
}

export function createRoom() {
  const scene = new T.Scene()
  scene.background = new T.Color('#f2f0e9')
  const controller = roomCamera()
  const batches = buildBatches()
  const room = new Parts()
  const inside = new Parts()
  architecture(room, inside)
  furnish(room)
  facilities(room)
  const shell = batches.assemble(inside)
  const model = batches.assemble(room)
  const speaker = new T.Group()
  const preview = batches.assemble(speakerPreview())
  speaker.add(preview)
  speaker.visible = false
  scene.add(model, shell, speaker)

  const sun = new T.DirectionalLight('#fff4de', 1.84)
  sun.target.position.set(ROOM.width / 2, 0, ROOM.depth / 2)
  sun.position.copy(sun.target.position).add(new T.Vector3(5, 11, -6))
  sun.castShadow = true
  const radius = Math.hypot(ROOM.width, ROOM.depth) / 2 + 1
  Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: .1, far: 32 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = .009
  sun.shadow.bias = -.00025
  sun.shadow.autoUpdate = false
  sun.shadow.needsUpdate = true
  for (const mesh of model.children) {
    if (mesh instanceof T.InstancedMesh && mesh.material instanceof T.MeshStandardMaterial && !mesh.material.transparent) {
      mesh.castShadow = true
      mesh.receiveShadow = true
    }
  }
  scene.add(new T.HemisphereLight('#fff9ef', '#ebdac6', 2.12), sun, sun.target)

  let selection: SeatId | null = null
  let occupancy: RoomOccupancy = []
  const badges = markers(scene)
  let dirty = true
  function updateMarkers() {
    const visible = controller.view === 'overview'
    if (visible && dirty) {
      badges.refresh(selection, occupancy)
      dirty = false
    }
    badges.show(visible)
  }
  function show(view: RoomView) {
    controller.show(view)
    shell.visible = view !== 'overview'
    if (isSeatId(view) && selection !== view) {
      selection = view
      dirty = true
    }
    updateMarkers()
  }
  function selectSeat(id: SeatId | null) {
    dirty ||= selection !== id
    selection = id
    show(id ?? 'overview')
  }
  // 시간 범위 필터와 예약 확정은 호출자가 맡고 장면은 전달받은 상태만 표시한다.
  function setOccupancy(rows: RoomOccupancy) {
    if (occupancy === rows) return
    occupancy = rows
    dirty = true
    updateMarkers()
  }
  // 외부 모형은 중심이 원점이고 앞면이 -z인 미터 단위 모델이다. 해제는 소유자가 맡는다.
  function placeSpeaker(id: SeatId | null, object?: T.Object3D) {
    speaker.clear()
    speaker.visible = !!id
    if (!id) return
    const { position, yaw } = seatLayout(id).speaker
    speaker.position.copy(position)
    speaker.rotation.y = yaw
    speaker.add(object ?? preview)
  }
  function dispose() {
    speaker.clear()
    badges.clear()
    batches.dispose()
    sun.shadow.dispose()
    scene.clear()
  }
  show('overview')
  return {
    scene, camera: controller.camera, speaker, show, selectSeat, setOccupancy, placeSpeaker,
    look: controller.look, resize: controller.resize, pick: controller.pick, dispose,
    get view() { return controller.view },
    get selected() { return selection },
  }
}

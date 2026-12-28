import * as T from 'three'
import { isSeatId, type SeatId, type SeatOccupancy, type SeatOccupancyState } from '@/contracts'
import { ROOM, SEAT_LAYOUTS, SPEAKER_SIZE, seatLayout } from '@/domain/seats'
import { architecture } from './architecture'
import { roomCamera, type RoomView } from './camera'
import { facilities } from './facilities'
import { furnish, lampOf } from './furniture'
import { assemble } from './materials'
import { Parts, ink, lettering, pine } from './parts'
import { deskSpeaker } from './speaker'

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
      plates.sign(seat.id, [seat.x, seat.eyeHeight, seat.z], .65, .35,
        active || state ? '#ffffff' : ink, active ? pine : state ? stateColor[state] : '#fffdf5', -Math.PI / 2,
        state && stateNames[state])
    }
    labels = lettering(plates.signs, true)
    if (labels) {
      labels.material.depthTest = false
      labels.renderOrder = 10
      scene.add(labels)
    }
  }
  return { clear, refresh, show(visible: boolean) { if (labels) labels.visible = visible } }
}

/** 방을 이루는 부품 목록. open은 항상, closed(천장, 남쪽 벽, 창밖)는 안에서 볼 때만 보인다. */
export function roomParts() {
  const open = new Parts()
  const closed = new Parts()
  // 가까운 가구부터 그리면 뒤에 가려진 벽과 바닥을 덜 칠한다.
  furnish(open)
  facilities(open)
  architecture(open, closed)
  return { open, closed }
}

function lights(scene: T.Scene, sun: T.Vector4, small: boolean) {
  const middle = new T.Vector3(ROOM.width / 2, 0, ROOM.depth / 2)
  const radius = Math.hypot(ROOM.width, ROOM.depth) / 2 + 1
  // 안에서는 넓은 천장 조명, 위에서 볼 때는 높은 해 역할을 하는 빛 하나. 그림자는 이 빛만 만든다.
  const main = new T.DirectionalLight('#fff3e2')
  main.target.position.copy(middle)
  main.castShadow = true
  Object.assign(main.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: .1, far: 34 })
  main.shadow.camera.updateProjectionMatrix()
  main.shadow.mapSize.setScalar(small ? 1024 : 2048)
  main.shadow.radius = small ? 2.5 : 5
  main.shadow.blurSamples = 12
  main.shadow.normalBias = .02
  main.shadow.bias = -.0004
  main.shadow.autoUpdate = false
  scene.add(main, main.target)
  // 아래쪽 색은 바닥에서 튕겨 천장과 벽을 밝히는 빛이다.
  const sky = new T.HemisphereLight('#fffdf8', '#eadfcf')
  // 앉은 자리의 등 하나만 실제로 비춘다. 다른 자리의 등은 옅은 빛 그림으로 나타낸다.
  const lamp = new T.PointLight('#ffe0b2', 0, 2.6, 1.4)
  scene.add(sky, lamp)

  function aim(view: RoomView) {
    const inside = view !== 'overview'
    main.position.copy(middle).add(inside ? new T.Vector3(-1.8, 14, 3.2) : new T.Vector3(5, 13, -5))
    main.intensity = inside ? 1.1 : 1.8
    sky.intensity = inside ? 2.4 : 2.1
    // 안에서 볼 때만 창으로 햇빛이 든다. 앞의 세 값은 해가 있는 방향, 마지막은 세기다.
    const direction = new T.Vector3(.45, 1.2, -1).normalize()
    sun.set(direction.x, direction.y, direction.z, inside ? 3.2 : 0)
    const at = isSeatId(view) ? lampOf(seatLayout(view)) : null
    lamp.intensity = at ? .26 : 0
    if (at) lamp.position.copy(at)
  }
  return { aim, main }
}

/** small이면 휴대전화용으로 무늬와 그림자를 작게 만든다. */
export function createRoom({ small = false } = {}) {
  const scene = new T.Scene()
  const controller = roomCamera()
  const { open, closed } = roomParts()
  const model = assemble(open, closed, small ? 256 : 512)
  const light = lights(scene, model.shared.sun.value, small)
  model.skipCeiling(light.main.shadow.camera)
  const outside = new T.Color('#f2f0e9'), air = new T.Color('#cfe5f0')
  // 스피커는 처음 놓을 때 한 번만 만든다.
  let ownSpeaker: ReturnType<typeof deskSpeaker> | null = null
  const speaker = new T.Group()
  const shade = new T.Group()
  speaker.visible = false
  scene.add(model.group, speaker)

  let selection: SeatId | null = null
  let occupancy: RoomOccupancy = []
  const badges = markers(scene)
  let dirty = true
  let wasInside: boolean | null = null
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
    const inside = view !== 'overview'
    light.aim(view)
    // 가구는 움직이지 않으므로 안과 밖이 바뀔 때만 그림자를 다시 만든다.
    if (inside !== wasInside) {
      wasInside = inside
      model.setInside(inside)
      scene.background = inside ? air : outside
      light.main.shadow.needsUpdate = true
    }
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
    if (!object) ownSpeaker ??= deskSpeaker(model.shared)
    speaker.add(object ?? ownSpeaker!.object, shade)
  }
  // 스피커가 상판에 닿은 자리의 그늘
  const patch = assembleShade()
  shade.add(patch)
  function dispose() {
    speaker.clear()
    ownSpeaker?.dispose()
    patch.geometry.dispose()
    patch.material.dispose()
    badges.clear()
    model.dispose()
    light.main.shadow.dispose()
    scene.clear()
  }
  show('overview')
  return {
    scene, camera: controller.camera, speaker, show, selectSeat, setOccupancy, placeSpeaker,
    look: controller.look, pan: controller.pan, zoomBy: controller.zoomBy, reset: controller.reset,
    resize: controller.resize, pick: controller.pick, dispose,
    get view() { return controller.view },
    get zoom() { return controller.zoom },
    get selected() { return selection },
  }
}

function assembleShade() {
  const { width, height, depth } = SPEAKER_SIZE
  const geometry = new T.PlaneGeometry(width * 1.3, depth * 1.7).rotateX(-Math.PI / 2)
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 at; void main() {
      vec2 fall = 1.0 - smoothstep(0.35, 1.0, abs(at));
      gl_FragColor = vec4(0.08, 0.05, 0.03, 0.62 * fall.x * fall.y);
    }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.position.y = -height / 2 + .0015
  return mesh
}

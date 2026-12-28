import * as T from 'three'
import { isSeatId, type SeatId } from '@/contracts'
import { ROOM, SEAT_LAYOUTS, STANDING_VIEWS, distanceToRect, seatLayout, type StandingView } from '@/domain/seats'

export type RoomView = 'overview' | StandingView['id'] | SeatId

/** 전체 보기는 번호를 누를 수 있게 크게, 앉은 화면은 멀미가 나지 않게 조금만 확대한다. */
const MAX_ZOOM = { overview: 5, seated: 2 }

// 먼저 수직으로 떠올라 칸막이를 넘고, 도착할 때도 의자 바로 위에서 내려온다.
export function flightPath(from: T.Vector3, to: T.Vector3) {
  const above = (point: T.Vector3) => point.clone().setY(Math.max(ROOM.height - .1, point.y))
  return new T.CubicBezierCurve3(from, above(from), above(to), to)
}

// 화면에 방의 여덟 꼭짓점이 들어오도록 필요한 카메라 거리를 계산한다.
function fitRoom(camera: T.PerspectiveCamera, aspect: number) {
  const { width, depth, height } = ROOM
  const center = new T.Vector3(width / 2, height / 2, depth / 2)
  // 입구 왼편 위에서 긴 책상 줄과 창문을 함께 내려다본다.
  camera.rotation.set(-Math.PI * .31, -.4, 0, 'YXZ')
  const inverse = camera.quaternion.clone().invert()
  const slope = Math.tan(T.MathUtils.degToRad(camera.fov / 2))
  let distance = 0
  for (const x of [-.2, width + .2]) {
    for (const y of [-.2, height]) {
      for (const z of [-.2, depth + .2]) {
        const v = new T.Vector3(x, y, z).sub(center).applyQuaternion(inverse)
        distance = Math.max(distance, v.z + 1.035 * Math.max(Math.abs(v.x) / aspect, Math.abs(v.y)) / slope)
      }
    }
  }
  // 남쪽 벽 바깥으로 열린 문 끝도 화면에 담는다.
  const door = new T.Vector3(4.2, 0, depth + 1.32).sub(center).applyQuaternion(inverse)
  distance = Math.max(distance, door.z + 1.035 * Math.max(Math.abs(door.x) / aspect, Math.abs(door.y)) / slope)
  camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion).add(center)
  // 가까운 한계를 방 바로 앞까지 당겨 멀리 있는 얇은 부품이 깜빡이지 않게 한다.
  camera.near = Math.max(1, distance - 14)
  camera.far = distance + width + depth
}

export function roomCamera() {
  const camera = new T.PerspectiveCamera(32, 1, .04, 100)
  let view: RoomView = 'overview'
  let aspect = 1
  let offset = 0
  let pitch = 0
  // 확대 배율과, 확대한 창의 중심. 화면 왼쪽 위가 (0, 0), 오른쪽 아래가 (1, 1)이다.
  let zoom = 1
  let center = { x: .5, y: .5 }

  function update() {
    camera.aspect = aspect
    if (view === 'overview') {
      camera.fov = 32
      camera.zoom = 1
      fitRoom(camera, aspect)
      const span = 1 / zoom
      center = {
        x: T.MathUtils.clamp(center.x, span / 2, 1 - span / 2),
        y: T.MathUtils.clamp(center.y, span / 2, 1 - span / 2),
      }
      // 카메라는 그대로 두고 화면의 일부만 크게 그린다.
      camera.setViewOffset(aspect, 1, (center.x - span / 2) * aspect, center.y - span / 2, aspect * span, span)
    } else {
      const pose = isSeatId(view) ? seatLayout(view).camera : STANDING_VIEWS.find(item => item.id === view)!
      const { x, y, z } = pose.position
      camera.clearViewOffset()
      camera.position.set(x, y, z)
      camera.fov = Math.max(62, Math.min(90, 82 / aspect))
      camera.zoom = zoom
      camera.near = .04
      camera.far = 80
      // 먼저 좌우로 돌린 뒤 고개를 들어야 옆을 볼 때 수평선이 기울지 않는다.
      camera.rotation.set(pitch, pose.yaw + offset, 0, 'YXZ')
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  /** 처음 방향과 배율로 돌아간다. */
  function reset() {
    offset = 0
    zoom = 1
    if (view !== 'overview') {
      const id = view
      pitch = isSeatId(id) ? seatLayout(id).camera.pitch : STANDING_VIEWS.find(item => item.id === id)!.pitch
    }
    update()
  }

  function show(next: RoomView) {
    view = next
    reset()
  }

  function look(yawDelta: number, pitchDelta: number) {
    if (view === 'overview') return
    const limits = isSeatId(view) ? seatLayout(view).camera.limits : null
    // 좌우는 한 바퀴를 다 돌 수 있다. 위아래만 고개를 움직일 수 있는 범위로 막는다.
    offset = (offset + yawDelta) % (Math.PI * 2)
    pitch = T.MathUtils.clamp(pitch + pitchDelta, limits?.minPitch ?? -1.48, limits?.maxPitch ?? 1.48)
    update()
  }

  /** 확대한 전체 보기를 화면 크기의 비율만큼 옮긴다. */
  function pan(dx: number, dy: number) {
    if (view !== 'overview' || zoom === 1) return
    center = { x: center.x - dx / zoom, y: center.y - dy / zoom }
    update()
  }

  /** 화면의 (x, y) 지점을 그 자리에 둔 채 확대한다. */
  function zoomBy(factor: number, x = .5, y = .5) {
    const next = T.MathUtils.clamp(zoom * factor, 1, view === 'overview' ? MAX_ZOOM.overview : MAX_ZOOM.seated)
    center = { x: center.x + (x - .5) * (1 / zoom - 1 / next), y: center.y + (y - .5) * (1 / zoom - 1 / next) }
    zoom = next
    update()
  }

  function resize(width: number, height: number) {
    if (width <= 0 || height <= 0) return
    aspect = width / height
    update()
  }

  // 전체 보기에서 클릭한 광선이 책상 또는 의자와 만나는지 검사한다.
  function pick(x: number, y: number) {
    if (view !== 'overview') return null
    const ray = new T.Raycaster()
    ray.setFromCamera(new T.Vector2(x, y), camera)
    const point = new T.Vector3()
    for (const seat of SEAT_LAYOUTS) {
      if (!ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -seat.eyeHeight), point)) continue
      if (Math.abs(point.x - seat.x) <= .31 && Math.abs(point.z - seat.z) <= .19) return seat.id
    }
    for (const seat of SEAT_LAYOUTS) {
      for (const [area, height] of [[seat.desk.area, seat.desk.height], [seat.chair, .45]] as const) {
        if (ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -height), point)
          && distanceToRect(point, area) < .001) return seat.id
      }
    }
    return null
  }

  update()
  return {
    camera, show, look, pan, zoomBy, reset, resize, pick,
    get view() { return view },
    get zoom() { return zoom },
  }
}

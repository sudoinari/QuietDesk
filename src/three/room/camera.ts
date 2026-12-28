import * as T from 'three'
import { isSeatId, type SeatId } from '@/contracts'
import { ROOM, SEAT_LAYOUTS, STANDING_VIEWS, distanceToRect, seatLayout, type StandingView } from '@/domain/seats'

export type RoomView = 'overview' | StandingView['id'] | SeatId

// 화면에 방의 여덟 꼭짓점이 들어오도록 필요한 카메라 거리를 계산한다.
function fitRoom(camera: T.PerspectiveCamera) {
  const { width, depth, height } = ROOM
  const center = new T.Vector3(width / 2, height / 2, depth / 2)
  camera.rotation.set(-Math.PI * .357, 0, 0)
  const inverse = camera.quaternion.clone().invert()
  const slope = Math.tan(T.MathUtils.degToRad(camera.fov / 2))
  let distance = 0
  for (const x of [-.2, width + .2]) {
    for (const y of [-.2, height]) {
      for (const z of [-.2, depth + .2]) {
        const v = new T.Vector3(x, y, z).sub(center).applyQuaternion(inverse)
        distance = Math.max(distance, v.z + 1.035 * Math.max(Math.abs(v.x) / camera.aspect, Math.abs(v.y)) / slope)
      }
    }
  }
  camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion).add(center)
  camera.far = distance + width + depth
}

export function roomCamera() {
  const camera = new T.PerspectiveCamera(32, 1, .015, 100)
  let view: RoomView = 'overview'
  let offset = 0
  let pitch = 0

  function update() {
    if (view === 'overview') {
      camera.fov = 32
      fitRoom(camera)
    } else {
      const pose = isSeatId(view) ? seatLayout(view).camera : STANDING_VIEWS.find(item => item.id === view)!
      const { x, y, z } = pose.position
      camera.position.set(x, y, z)
      camera.fov = Math.max(68, Math.min(94, 88 / camera.aspect))
      camera.far = 60
      // 먼저 좌우로 돌린 뒤 고개를 들어야 옆을 볼 때 수평선이 기울지 않는다.
      camera.rotation.set(pitch, pose.yaw + offset, 0, 'YXZ')
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  function show(next: RoomView) {
    view = next
    offset = 0
    if (next !== 'overview') {
      pitch = isSeatId(next) ? seatLayout(next).camera.pitch : STANDING_VIEWS.find(item => item.id === next)!.pitch
    }
    update()
  }

  function look(yawDelta: number, pitchDelta: number) {
    if (view === 'overview') return
    const limits = isSeatId(view) ? seatLayout(view).camera.limits : null
    offset += yawDelta
    if (limits) offset = T.MathUtils.clamp(offset, -limits.maxYawOffset, limits.maxYawOffset)
    pitch = T.MathUtils.clamp(pitch + pitchDelta, limits?.minPitch ?? -1.48, limits?.maxPitch ?? 1.48)
    update()
  }

  function resize(width: number, height: number) {
    if (width <= 0 || height <= 0) return
    camera.aspect = width / height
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
  return { camera, show, look, resize, pick, get view() { return view } }
}

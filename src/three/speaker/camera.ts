import { MathUtils, Vector3 } from 'three'

// 카메라가 바라보는 점과 방향, 거리다. yaw는 좌우, pitch는 위아래 각도(라디안)다.
export type Shot = { target: Vector3, yaw: number, pitch: number, distance: number }

export const fov = 24
export const maxPitch = 1.5

// 모든 점이 화면 안에 들어오는 가장 가까운 거리를 구한다.
export function frameShot(points: Vector3[], yaw: number, pitch: number, aspect: number, margin = 1.08, minHalf = 0): Shot {
  const back = new Vector3().setFromSphericalCoords(1, Math.PI / 2 - pitch, yaw)
  const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw))
  const up = new Vector3().crossVectors(back, right)
  // 카메라 기준 좌우, 위아래, 앞뒤로 가장 먼 점의 한가운데를 바라본다.
  const target = new Vector3()
  for (const axis of [right, up, back]) {
    let min = Infinity, max = -Infinity
    for (const p of points) {
      const n = p.dot(axis)
      min = Math.min(min, n)
      max = Math.max(max, n)
    }
    target.addScaledVector(axis, (min + max) / 2)
  }
  const tall = Math.tan(MathUtils.degToRad(fov / 2)), wide = tall * aspect
  let distance = minHalf / Math.min(tall, wide)
  const p = new Vector3()
  for (const point of points) {
    p.subVectors(point, target)
    // 화면 끝에 닿는 거리 = 옆으로 벗어난 길이 ÷ tan(반 시야각) + 카메라 쪽으로 튀어나온 길이
    const reach = Math.max(Math.abs(p.dot(right)) / wide, Math.abs(p.dot(up)) / tall) * margin + p.dot(back)
    distance = Math.max(distance, reach)
  }
  return { target, yaw, pitch, distance }
}

export function mixShot(from: Shot, to: Shot, t: number): Shot {
  // 반 바퀴보다 멀리 돌지 않게 가까운 쪽으로 회전한다.
  const turn = MathUtils.euclideanModulo(to.yaw - from.yaw + Math.PI, Math.PI * 2) - Math.PI
  return {
    target: from.target.clone().lerp(to.target, t),
    yaw: t === 1 ? to.yaw : from.yaw + turn * t,
    pitch: MathUtils.lerp(from.pitch, to.pitch, t),
    distance: MathUtils.lerp(from.distance, to.distance, t),
  }
}

// 천천히 출발해 천천히 멈춘다.
export const ease = (t: number) => t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2

// 좌석과 공간이 함께 쓰는 도형 타입과 작은 계산.
// 단위는 미터와 라디안. 원점은 북서쪽 바닥 모서리, x는 동쪽, y는 위쪽, z는 남쪽이다.
// Three.js의 축과 같아서 3D에서 좌표를 바꾸지 않고 그대로 쓸 수 있다.

export interface FloorPoint {
  readonly x: number
  readonly z: number
}

export interface Point3 extends FloorPoint {
  readonly y: number
}

/** 위에서 내려다본 직사각형 */
export interface FloorRect {
  readonly minX: number
  readonly maxX: number
  readonly minZ: number
  readonly maxZ: number
}

/** 바닥 직사각형에 아래와 위 높이를 더한 상자 */
export interface Box extends FloorRect {
  readonly minY: number
  readonly maxY: number
}

export type Facing = 'north' | 'east' | 'south' | 'west'

/** 바라보는 방향으로 1m 갔을 때 x와 z가 얼마나 변하는지 */
const FORWARD: Readonly<Record<Facing, FloorPoint>> = {
  north: { x: 0, z: -1 },
  east: { x: 1, z: 0 },
  south: { x: 0, z: 1 },
  west: { x: -1, z: 0 },
}

/** Three.js의 rotation.y 값. 북쪽(-z)을 볼 때 0이고 왼쪽으로 돌면 커진다. */
export const FACING_YAW: Readonly<Record<Facing, number>> = {
  north: 0,
  west: Math.PI / 2,
  south: Math.PI,
  east: -Math.PI / 2,
}

export const OPPOSITE: Readonly<Record<Facing, Facing>> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
}

/** 0.1 + 0.2 같은 소수 오차가 쌓이지 않게 1mm 단위로 맞춘다. */
export function mm(value: number): number {
  return Math.round(value * 1000) / 1000
}

export function rect(minX: number, maxX: number, minZ: number, maxZ: number): FloorRect {
  return { minX: mm(minX), maxX: mm(maxX), minZ: mm(minZ), maxZ: mm(maxZ) }
}

/** 바닥 직사각형을 minY부터 maxY까지 세운다. */
export function raise(base: FloorRect, minY: number, maxY: number): Box {
  return { ...base, minY: mm(minY), maxY: mm(maxY) }
}

export function centerOf(area: FloorRect): FloorPoint {
  return { x: mm((area.minX + area.maxX) / 2), z: mm((area.minZ + area.maxZ) / 2) }
}

/** 기준점에서 앞으로 ahead, 오른쪽으로 right만큼 옮긴 점. 음수면 뒤와 왼쪽이다. */
export function moveFrom(origin: FloorPoint, facing: Facing, ahead: number, right: number): FloorPoint {
  const f = FORWARD[facing]
  // 오른쪽 방향은 앞 방향을 시계 방향으로 90도 돌린 (-f.z, f.x)이다.
  return { x: mm(origin.x + f.x * ahead - f.z * right), z: mm(origin.z + f.z * ahead + f.x * right) }
}

/** 기준점 앞쪽 from~to 구간에 좌우로 width만큼 펼친 직사각형 */
export function rectAhead(origin: FloorPoint, facing: Facing, from: number, to: number, width: number): FloorRect {
  const a = moveFrom(origin, facing, from, -width / 2)
  const b = moveFrom(origin, facing, to, width / 2)
  return rect(Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z))
}

/** 여러 직사각형을 모두 감싸는 가장 작은 직사각형 */
export function boundsOf(areas: readonly FloorRect[]): FloorRect {
  return rect(
    Math.min(...areas.map((a) => a.minX)),
    Math.max(...areas.map((a) => a.maxX)),
    Math.min(...areas.map((a) => a.minZ)),
    Math.max(...areas.map((a) => a.maxZ)),
  )
}

/** 맞닿은 면은 겹침으로 보지 않는다. */
const TOUCH = 1e-6

export function rectsOverlap(a: FloorRect, b: FloorRect): boolean {
  return (
    a.minX < b.maxX - TOUCH && b.minX < a.maxX - TOUCH && a.minZ < b.maxZ - TOUCH && b.minZ < a.maxZ - TOUCH
  )
}

export function boxesOverlap(a: Box, b: Box): boolean {
  return rectsOverlap(a, b) && a.minY < b.maxY - TOUCH && b.minY < a.maxY - TOUCH
}

/** 점에서 직사각형까지의 가장 짧은 거리. 안에 있으면 0이다. */
export function distanceToRect(point: FloorPoint, area: FloorRect): number {
  const dx = Math.max(area.minX - point.x, 0, point.x - area.maxX)
  const dz = Math.max(area.minZ - point.z, 0, point.z - area.maxZ)
  return Math.hypot(dx, dz)
}

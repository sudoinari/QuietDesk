// 조감도의 입구를 남쪽, 시계가 걸린 벽을 북쪽으로 둔다.
// 여기 있는 시설은 예약할 수 없다. 예약할 수 있는 자리는 layout.ts의 50석뿐이다.
import type { LockerNumber } from '@/contracts'
import { FACING_YAW, raise, rect, type Box, type Facing, type FloorRect, type Point3 } from './geometry'
import { seatsInZone } from './layout'

/** 벽 안쪽에서 잰 크기. 바깥벽은 이 직사각형의 바깥에 선다. */
export const ROOM = { width: 9.6, depth: 12.6, height: 2.9 } as const
/** 사람이 지나가는 길의 최소 폭 */
export const MIN_PASSAGE_WIDTH = 0.8
const OUTER_WALL = 0.2

export type OpeningKind = 'entrance' | 'window'

/** 벽을 뚫은 자리. box의 위와 아래에 남는 부분은 벽으로 메워 그린다. */
export interface Opening {
  readonly id: string
  readonly kind: OpeningKind
  readonly name: string
  readonly box: Box
}

/** 개구부에서 이미 잘라 낸 벽 조각. 바닥부터 천장까지 이어진다. */
export interface Wall {
  readonly id: string
  readonly material: 'solid' | 'glass'
  readonly box: Box
}

interface Hole {
  readonly id: string
  readonly kind: OpeningKind
  readonly name: string
  /** 벽이 뻗은 방향의 시작과 끝 좌표 */
  readonly from: number
  readonly to: number
  readonly bottom?: number
  readonly top?: number
}

interface WallPlan {
  readonly id: string
  readonly material: Wall['material']
  readonly area: FloorRect
  /** 좌표가 작은 것부터 적는다. */
  readonly holes: readonly Hole[]
}

const DOOR_TOP = 2.1

const WALL_PLANS: readonly WallPlan[] = [
  {
    id: 'north', material: 'solid',
    area: rect(-OUTER_WALL, ROOM.width + OUTER_WALL, -OUTER_WALL, 0), holes: [],
  },
  {
    id: 'south', material: 'solid',
    area: rect(-OUTER_WALL, ROOM.width + OUTER_WALL, ROOM.depth, ROOM.depth + OUTER_WALL),
    holes: [{ id: 'entrance', kind: 'entrance', name: '입구', from: 3.35, to: 4.75, top: 2.3 }],
  },
  { id: 'west', material: 'solid', area: rect(-OUTER_WALL, 0, 0, ROOM.depth), holes: [] },
  {
    id: 'east', material: 'solid',
    area: rect(ROOM.width, ROOM.width + OUTER_WALL, 0, ROOM.depth),
    holes: [
      { id: 'window-back', kind: 'window', name: '뒤쪽 창', from: .64, to: 6.24, bottom: .72, top: 2.65 },
      { id: 'window-front', kind: 'window', name: '입구 쪽 창', from: 6.36, to: 11.96, bottom: .72, top: 2.65 },
    ],
  },
]

const runsAlongX = (area: FloorRect) => area.maxX - area.minX > area.maxZ - area.minZ

/** 벽에서 긴 쪽 방향의 from~to 구간만 잘라 낸다. */
function slice(area: FloorRect, from: number, to: number): FloorRect {
  return runsAlongX(area) ? rect(from, to, area.minZ, area.maxZ) : rect(area.minX, area.maxX, from, to)
}

/** 개구부를 뺀 나머지 구간을 벽 조각으로 만든다. 개구부가 n개면 조각은 n+1개다. */
function wallPieces({ id, material, area, holes }: WallPlan): Wall[] {
  const [first, last] = runsAlongX(area) ? [area.minX, area.maxX] : [area.minZ, area.maxZ]
  const starts = [first, ...holes.map((hole) => hole.to)]
  const ends = [...holes.map((hole) => hole.from), last]
  return starts.map((start, i) => ({
    id: `wall-${id}-${i + 1}`,
    material,
    box: raise(slice(area, start, ends[i]), 0, ROOM.height),
  }))
}

export const WALLS: readonly Wall[] = WALL_PLANS.flatMap(wallPieces)

export const OPENINGS: readonly Opening[] = WALL_PLANS.flatMap(({ area, holes }) =>
  holes.map(({ id, kind, name, from, to, bottom = 0, top = DOOR_TOP }) => ({
    id,
    kind,
    name,
    box: raise(slice(area, from, to), bottom, top),
  })),
)

// ── 3. 시설 ────────────────────────────────────

export type FacilityKind =
  | 'supervisor-desk' | 'supervisor-chair' | 'solo-desk' | 'solo-chair'
  | 'partition' | 'blue-bin' | 'gray-bin' | 'mop-bucket' | 'radiator' | 'plant' | 'locker-bank'

export interface Facility {
  readonly id: string
  readonly kind: FacilityKind
  readonly name: string
  readonly box: Box
  /** 앞면이 향하는 쪽 */
  readonly facing: Facing
}

function facility(
  kind: FacilityKind,
  id: string,
  name: string,
  area: FloorRect,
  height: number,
  facing: Facing,
  bottom = 0,
): Facility {
  return { id, kind, name, facing, box: raise(area, bottom, bottom + height) }
}

// 뒤쪽 여덟 책상 위의 수납장. 가운데 네 칸을 둘로 나눠 기존 12개 번호를 유지한다.
export interface LockerBox {
  readonly number: LockerNumber
  readonly box: Box
}

const rearDesks = seatsInZone('focus').filter(seat => seat.facing === 'north')
export const LOCKERS: readonly LockerBox[] = rearDesks.flatMap(({ desk }, i) => {
  const { minX, maxX } = desk.area
  const middle = (minX + maxX) / 2
  const spans = i >= 2 && i < 6 ? [[minX, middle], [middle, maxX]] : [[minX, maxX]]
  return spans.map(([left, right]) => raise(rect(left, right, .04, .42), 1.47, 1.87))
}).map((box, i) => ({ number: i + 1, box }))

export const FACILITIES: readonly Facility[] = [
  facility('locker-bank', 'lockers', '수납장', rect(.8, 8.8, .04, .42), .4, 'south', 1.47),
  facility('plant', 'plant', '화분', rect(.1, .6, .12, .62), 1.5, 'south'),
  facility('supervisor-desk', 'supervisor-desk', '감독 책상', rect(1.2, 1.9, 10.6, 12), .75, 'east'),
  facility('supervisor-chair', 'supervisor-chair', '감독 의자', rect(.45, 1.15, 10.95, 11.65), 1.05, 'east'),
  facility('solo-desk', 'solo-desk', '개인 책상', rect(4.38, 5.12, 9.55, 10.05), .74, 'north'),
  facility('solo-chair', 'solo-chair', '개인 의자', rect(4.5, 5, 10.05, 10.55), .85, 'north'),
  facility('partition', 'partition', '안내판', rect(5.75, 8.25, 10.95, 11.12), 1.62, 'south'),
  facility('blue-bin', 'blue-bin', '파란 통', rect(5.55, 6.12, 11.2, 11.77), .75, 'south'),
  ...[6.23, 6.75, 7.27].map((x, i) =>
    facility('gray-bin', `gray-bin-${i + 1}`, '분리수거함', rect(x, x + .44, 11.21, 11.69), .72, 'south')),
  facility('mop-bucket', 'mop-bucket', '대걸레 통', rect(7.85, 8.35, 11.2, 11.7), 1.85, 'south'),
  facility('radiator', 'radiator', '라디에이터', rect(9.36, 9.59, 9.96, 11.96), .66, 'west'),
]

export interface Aisle {
  readonly id: string
  readonly name: string
  /** 사람이 지나가는 방향 */
  readonly direction: 'north-south' | 'east-west'
  readonly area: FloorRect
}

/** 비워 두어야 하는 길. 교차하는 곳에서는 서로 겹친다. */
export const AISLES: readonly Aisle[] = [
  { id: 'north', name: '수납장 앞', direction: 'east-west', area: rect(.7, 8.1, 1.16, 2.12) },
  { id: 'west', name: '집중석 뒤', direction: 'north-south', area: rect(1.15, 2.05, 1.15, 10.5) },
  { id: 'main', name: '중앙 통로', direction: 'north-south', area: rect(4.2, 5.1, 1.15, 9.5) },
  { id: 'east', name: '창가석 뒤', direction: 'north-south', area: rect(7.25, 8.2, 1.15, 10.9) },
  { id: 'cross', name: '앞쪽 통로', direction: 'east-west', area: rect(1.15, 8.08, 8.68, 9.55) },
  { id: 'entrance', name: '출입 통로', direction: 'north-south', area: rect(3.35, 4.35, 8.1, ROOM.depth) },
]

export interface StandingView {
  readonly id: 'entrance' | 'lounge'
  readonly name: string
  readonly position: Point3
  readonly yaw: number
  readonly pitch: number
}

const STANDING_EYE_HEIGHT = 1.6

export const STANDING_VIEWS: readonly StandingView[] = [
  {
    id: 'entrance',
    name: '입구에서 보기',
    position: { x: 4.05, y: STANDING_EYE_HEIGHT, z: 12.24 },
    yaw: FACING_YAW.north - .31,
    pitch: -.13,
  },
  {
    id: 'lounge',
    name: '안내판 옆에서 보기',
    position: { x: 5.82, y: STANDING_EYE_HEIGHT, z: 12.28 },
    yaw: FACING_YAW.north - .53,
    pitch: -.30,
  },
]

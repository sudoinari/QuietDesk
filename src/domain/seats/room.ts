// 벽, 문, 비상구, 통로, 시설. 특정 매장의 도면이 아닌 가상 공간의 예시 값이다.
// 여기 있는 시설은 예약할 수 없다. 예약할 수 있는 자리는 layout.ts의 50석뿐이다.
import { LOCKER_COUNT, type LockerNumber } from '@/contracts'
import { FACING_YAW, raise, rect, type Box, type Facing, type FloorRect, type Point3 } from './geometry'

/** 벽 안쪽에서 잰 크기. 바깥벽은 이 직사각형의 바깥에 선다. */
export const ROOM = { width: 18, depth: 11.2, height: 2.7 } as const
/** 사람이 지나가는 길의 최소 폭 */
export const MIN_PASSAGE_WIDTH = 0.8
const OUTER_WALL = 0.2

// ── 1. 구역 이름 ─────────────────────────────────

export type AreaId = 'focus' | 'standard' | 'window' | 'library' | 'hall' | 'restroom' | 'storage' | 'lounge'

export interface RoomArea {
  readonly id: AreaId
  readonly name: string
  readonly area: FloorRect
}

export const ROOM_AREAS: readonly RoomArea[] = [
  { id: 'focus', name: '집중석', area: rect(0, 4.84, 0, 8) },
  { id: 'standard', name: '일반석', area: rect(5.7, 14.1, 2, 6) },
  { id: 'window', name: '창가석', area: rect(11.4, 18, 0, 1) },
  { id: 'library', name: '오픈 라이브러리', area: rect(14.95, 17.15, 2, 6.5) },
  { id: 'storage', name: '창고', area: rect(0, 1.8, 8.1, 11.2) },
  { id: 'restroom', name: '화장실', area: rect(1.9, 5.3, 8.1, 11.2) },
  { id: 'hall', name: '입구 홀', area: rect(5.4, 10.6, 8.1, 11.2) },
  { id: 'lounge', name: '휴게 라운지', area: rect(10.7, 18, 8.1, 11.2) },
]

// ── 2. 벽과 개구부(문, 비상구, 창) ─────────────────────

export type OpeningKind = 'entrance' | 'door' | 'passage' | 'emergency-exit' | 'window'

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
    id: 'north',
    material: 'solid',
    area: rect(-OUTER_WALL, ROOM.width + OUTER_WALL, -OUTER_WALL, 0),
    holes: [
      { id: 'exit-north', kind: 'emergency-exit', name: '북쪽 비상구', from: 4.85, to: 5.75 },
      { id: 'window-north', kind: 'window', name: '창', from: 11.5, to: 17.9, bottom: 0.85, top: 2.5 },
    ],
  },
  {
    id: 'south',
    material: 'solid',
    area: rect(-OUTER_WALL, ROOM.width + OUTER_WALL, ROOM.depth, ROOM.depth + OUTER_WALL),
    holes: [{ id: 'entrance', kind: 'entrance', name: '입구', from: 7.3, to: 8.9, top: 2.3 }],
  },
  { id: 'west', material: 'solid', area: rect(-OUTER_WALL, 0, 0, ROOM.depth), holes: [] },
  {
    id: 'east',
    material: 'solid',
    area: rect(ROOM.width, ROOM.width + OUTER_WALL, 0, ROOM.depth),
    holes: [{ id: 'exit-east', kind: 'emergency-exit', name: '동쪽 비상구', from: 6.95, to: 7.85 }],
  },
  {
    id: 'service-north',
    material: 'solid',
    area: rect(0, 5.4, 8, 8.1),
    holes: [{ id: 'door-storage', kind: 'door', name: '창고 문', from: 0.45, to: 1.35 }],
  },
  {
    id: 'hall-north',
    material: 'solid',
    area: rect(5.4, 10.7, 8, 8.1),
    holes: [{ id: 'passage-hall', kind: 'passage', name: '자습 공간 입구', from: 6.4, to: 9.4, top: 2.4 }],
  },
  {
    id: 'lounge-north',
    material: 'glass',
    area: rect(10.7, 18, 8, 8.1),
    holes: [{ id: 'door-lounge', kind: 'door', name: '라운지 유리문', from: 12.7, to: 14.3 }],
  },
  { id: 'storage-east', material: 'solid', area: rect(1.8, 1.9, 8.1, 11.2), holes: [] },
  {
    id: 'restroom-east',
    material: 'solid',
    area: rect(5.3, 5.4, 8.1, 11.2),
    holes: [{ id: 'door-restroom', kind: 'door', name: '화장실 입구', from: 8.2, to: 9.1 }],
  },
  {
    id: 'restroom-inner',
    material: 'solid',
    area: rect(1.9, 5.3, 9.2, 9.3),
    holes: [
      { id: 'door-restroom-1', kind: 'door', name: '화장실 1 문', from: 2.25, to: 3.15 },
      { id: 'door-restroom-2', kind: 'door', name: '화장실 2 문', from: 4.05, to: 4.95 },
    ],
  },
  { id: 'restroom-divider', material: 'solid', area: rect(3.55, 3.65, 9.3, 11.2), holes: [] },
  { id: 'hall-east', material: 'solid', area: rect(10.6, 10.7, 8.1, 11.2), holes: [] },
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
  | 'kiosk'
  | 'gate-post'
  | 'gate-fence'
  | 'locker-bank'
  | 'coffee-machine'
  | 'water-dispenser'
  | 'fridge'
  | 'sink'
  | 'counter'
  | 'recycling'
  | 'lounge-table'
  | 'lounge-chair'
  | 'bookshelf'
  | 'plant'
  | 'storage-shelf'
  | 'toilet'
  | 'washbasin'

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

const COUNTER_HEIGHT = 0.9
const LOCKER_BANK = rect(10.1, 10.6, 8.1, 9.7)
const LOCKER_BANK_HEIGHT = 1.8

/** 라운지 테이블 하나와 양옆 의자 두 개 */
function loungeSet(no: number, x: number, z: number): Facility[] {
  const table = rect(x - 0.35, x + 0.35, z - 0.35, z + 0.35)
  const westChair = rect(x - 0.8, x - 0.35, z - 0.225, z + 0.225)
  const eastChair = rect(x + 0.35, x + 0.8, z - 0.225, z + 0.225)
  return [
    facility('lounge-table', `lounge-table-${no}`, `라운지 테이블 ${no}`, table, 0.72, 'north'),
    facility('lounge-chair', `lounge-chair-${no}-west`, '라운지 의자', westChair, 0.8, 'east'),
    facility('lounge-chair', `lounge-chair-${no}-east`, '라운지 의자', eastChair, 0.8, 'west'),
  ]
}

export const FACILITIES: readonly Facility[] = [
  // 입구 홀: 문 → 키오스크 → 게이트 → 사물함
  facility('kiosk', 'kiosk', '키오스크', rect(5.4, 5.8, 10.4, 11), 1.6, 'east'),
  facility('gate-fence', 'gate-fence-west', '유리 난간', rect(5.4, 6.9, 9.87, 9.93), 1, 'south'),
  facility('gate-post', 'gate-post-1', '출입 게이트', rect(6.9, 7.1, 9.7, 10.1), 1, 'south'),
  facility('gate-post', 'gate-post-2', '출입 게이트', rect(8, 8.2, 9.7, 10.1), 1, 'south'),
  facility('gate-post', 'gate-post-3', '출입 게이트', rect(9.1, 9.3, 9.7, 10.1), 1, 'south'),
  facility('gate-fence', 'gate-fence-east', '유리 난간', rect(9.3, 10.6, 9.87, 9.93), 1, 'south'),
  facility('locker-bank', 'lockers', '사물함', LOCKER_BANK, LOCKER_BANK_HEIGHT, 'west'),

  // 휴게 라운지: 남쪽 벽을 따라 설비, 양옆에 테이블. 커피머신은 커피 바 위에 올린다.
  facility('fridge', 'fridge', '냉장고', rect(10.8, 11.5, 10.55, 11.2), 1.8, 'north'),
  facility('counter', 'counter', '커피 바', rect(11.5, 12.9, 10.6, 11.2), COUNTER_HEIGHT, 'north'),
  facility('coffee-machine', 'coffee-machine', '커피머신', rect(11.9, 12.4, 10.7, 11.15), 0.45, 'north', COUNTER_HEIGHT),
  facility('sink', 'sink', '싱크', rect(12.9, 13.7, 10.6, 11.2), COUNTER_HEIGHT, 'north'),
  facility('water-dispenser', 'water-dispenser', '정수기', rect(13.8, 14.15, 10.8, 11.2), 1.3, 'north'),
  facility('recycling', 'recycling', '분리수거', rect(14.25, 15.25, 10.8, 11.2), 0.9, 'north'),
  ...loungeSet(1, 11.7, 9),
  ...loungeSet(2, 16.9, 8.8),
  ...loungeSet(3, 16.9, 10.35),
  facility('plant', 'plant-lounge', '식물', rect(17.5, 17.9, 10.75, 11.15), 1.2, 'north'),

  // 자습 공간: 북쪽 벽 책장과 일반석 줄 끝의 낮은 책장
  facility('plant', 'plant-north-1', '식물', rect(5.9, 6.3, 0.05, 0.45), 1.2, 'south'),
  facility('bookshelf', 'bookshelf-north-1', '책장', rect(6.4, 8.4, 0, 0.35), 1.9, 'south'),
  facility('bookshelf', 'bookshelf-north-2', '책장', rect(8.4, 10.4, 0, 0.35), 1.9, 'south'),
  facility('plant', 'plant-north-2', '식물', rect(10.6, 11, 0.05, 0.45), 1.2, 'south'),
  facility('bookshelf', 'bookshelf-a', '낮은 책장', rect(6.2, 7.4, 5.64, 6), 1.1, 'south'),
  facility('bookshelf', 'bookshelf-b', '낮은 책장', rect(9.3, 10.5, 5.64, 6), 1.1, 'south'),
  facility('bookshelf', 'bookshelf-c', '낮은 책장', rect(12.4, 13.6, 5.64, 6), 1.1, 'south'),

  // 창고와 화장실
  facility('storage-shelf', 'storage-shelf', '창고 선반', rect(0, 0.45, 9, 11.1), 1.8, 'east'),
  facility('toilet', 'toilet-1', '변기', rect(2, 2.4, 10.5, 11.2), 0.8, 'north'),
  facility('washbasin', 'washbasin-1', '세면대', rect(2.95, 3.45, 10.75, 11.2), 0.85, 'north'),
  facility('toilet', 'toilet-2', '변기', rect(3.75, 4.15, 10.5, 11.2), 0.8, 'north'),
  facility('washbasin', 'washbasin-2', '세면대', rect(4.7, 5.2, 10.75, 11.2), 0.85, 'north'),
]

export interface LockerBox {
  readonly number: LockerNumber
  readonly box: Box
}

const LOCKER_TIERS = 3
const LOCKER_COLUMNS = LOCKER_COUNT / LOCKER_TIERS

/** 사물함 12칸. 앞에서 볼 때 왼쪽 위가 1번이고 오른쪽으로 갈수록 커진다. */
export const LOCKERS: readonly LockerBox[] = Array.from({ length: LOCKER_COUNT }, (_, index) => {
  const column = index % LOCKER_COLUMNS
  const tierFromTop = Math.floor(index / LOCKER_COLUMNS)
  const width = (LOCKER_BANK.maxZ - LOCKER_BANK.minZ) / LOCKER_COLUMNS
  const height = LOCKER_BANK_HEIGHT / LOCKER_TIERS
  // 사물함 앞에 선 사람은 동쪽을 보므로 왼쪽이 북쪽이다.
  const z = LOCKER_BANK.minZ + column * width
  const top = LOCKER_BANK_HEIGHT - tierFromTop * height
  return { number: index + 1, box: raise(rect(LOCKER_BANK.minX, LOCKER_BANK.maxX, z, z + width), top - height, top) }
})

// ── 4. 통로 ────────────────────────────────────

export interface Aisle {
  readonly id: string
  readonly name: string
  /** 사람이 지나가는 방향 */
  readonly direction: 'north-south' | 'east-west'
  readonly area: FloorRect
}

/** 비워 두어야 하는 길. 교차하는 곳에서는 서로 겹친다. */
export const AISLES: readonly Aisle[] = [
  { id: 'main', name: '중앙 통로', direction: 'east-west', area: rect(4.84, 18, 6.6, 8) },
  { id: 'north', name: '창가 앞 통로', direction: 'east-west', area: rect(4.84, 18, 1, 2) },
  { id: 'west', name: '집중석 옆 통로', direction: 'north-south', area: rect(4.84, 5.7, 0, 8) },
  { id: 'a-b', name: 'A열과 B열 사이', direction: 'north-south', area: rect(7.9, 8.8, 1, 8) },
  { id: 'b-c', name: 'B열과 C열 사이', direction: 'north-south', area: rect(11, 11.9, 1, 8) },
  { id: 'c-l', name: 'C열과 오픈 라이브러리 사이', direction: 'north-south', area: rect(14.1, 14.95, 1, 8) },
  { id: 'east', name: '동쪽 벽 앞 통로', direction: 'north-south', area: rect(17.15, 18, 1, 8) },
  ...[0, 1, 2, 3].map(
    (row): Aisle => ({
      id: `focus-${row + 1}`,
      name: `집중석 ${row + 1}번째 줄 뒤`,
      direction: 'east-west',
      area: rect(0, 4.84, row * 2 + 1.14, row * 2 + 2),
    }),
  ),
  { id: 'hall-outer', name: '게이트 바깥', direction: 'east-west', area: rect(5.8, 10.6, 10.1, 11.2) },
  { id: 'gate-1', name: '게이트 1', direction: 'north-south', area: rect(7.1, 8, 9.7, 10.1) },
  { id: 'gate-2', name: '게이트 2', direction: 'north-south', area: rect(8.2, 9.1, 9.7, 10.1) },
  { id: 'hall-inner', name: '게이트 안쪽', direction: 'east-west', area: rect(5.4, 10.1, 8.1, 9.7) },
  { id: 'lounge', name: '라운지 통로', direction: 'north-south', area: rect(12.6, 16, 8.1, 10.5) },
]

// ── 5. 서서 보는 시점 ─────────────────────────────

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
    position: { x: 7.55, y: STANDING_EYE_HEIGHT, z: 10.7 },
    yaw: FACING_YAW.north,
    pitch: -Math.PI / 36,
  },
  {
    id: 'lounge',
    name: '라운지에서 보기',
    position: { x: 15.2, y: STANDING_EYE_HEIGHT, z: 9 },
    yaw: FACING_YAW.west,
    pitch: -Math.PI / 18,
  },
]

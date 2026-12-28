// 50석의 자리, 책상, 칸막이를 만든다. 치수는 자습실 조감도를 바탕으로 추정했다.
// 좌석 번호와 종류는 '@/contracts'의 SEATS가 정하고, 여기서는 위치만 붙인다.
import { SEATS, type Seat, type SeatId, type SeatZone } from '@/contracts'
import {
  FACING_YAW,
  OPPOSITE,
  boundsOf,
  mm,
  moveFrom,
  raise,
  rectAhead,
  type Box,
  type Facing,
  type FloorPoint,
  type FloorRect,
  type Point3,
} from './geometry'

/** 앉은 사람의 눈높이와 귀 높이 */
export const SEATED_EYE_HEIGHT = 1.18
export const SEATED_EAR_HEIGHT = 1.15
export const DESK_HEIGHT = 0.74
export const CHAIR_SIZE = 0.5
export const PANEL_THICKNESS = 0.04
/** 스피커 크기: 가로 202 × 높이 84 × 깊이 83mm */
export const SPEAKER_SIZE = { width: 0.202, height: 0.084, depth: 0.083 } as const

/** 책상 앞 모서리에서 눈과 귀가 뒤로 떨어진 거리 */
const EYE_BACK = 0.2
const EAR_BACK = 0.29
/** 머리 가운데에서 한쪽 귀까지의 거리 */
const EAR_SIDE = 0.075

interface ZoneSpec {
  /** 옆자리와의 간격. 좌석 폭 기준값이다. */
  readonly seatWidth: number
  /** 칸막이 두께를 뺀 실제 책상 크기 */
  readonly deskWidth: number
  readonly deskDepth: number
}

const degrees = (value: number) => (value * Math.PI) / 180

export const ZONE_SPEC: Readonly<Record<SeatZone, ZoneSpec>> = {
  standard: { seatWidth: 0.72, deskWidth: 0.72, deskDepth: 0.55 },
  focus: { seatWidth: 1, deskWidth: 0.96, deskDepth: 0.6 },
  library: { seatWidth: 0.9, deskWidth: 0.9, deskDepth: 0.55 },
  window: { seatWidth: 1.43, deskWidth: 1.39, deskDepth: 0.6 },
}

export const PANEL_HEIGHT = { focus: 1.47, window: 1.38 } as const

export interface SeatCamera {
  readonly position: Point3
  /** 처음 바라보는 방향. yaw는 Three.js rotation.y, pitch는 위가 양수다. */
  readonly yaw: number
  readonly pitch: number
  /** 좌우로는 한 바퀴를 자유롭게 돌고, 위아래로만 각도를 제한한다. */
  readonly limits: { readonly minPitch: number; readonly maxPitch: number }
}

export interface SeatLayout extends Seat {
  /** 의자 가운데. 2D 지도의 좌석 위치와 음원 위치로 쓴다. */
  readonly x: number
  readonly z: number
  readonly facing: Facing
  readonly yaw: number
  readonly seatWidth: number
  readonly chair: FloorRect
  /** 이 좌석이 쓰는 책상 면. 공용 책상이면 자기 몫만 나타낸다. */
  readonly desk: { readonly area: FloorRect; readonly width: number; readonly depth: number; readonly height: number }
  readonly eyeHeight: number
  readonly ears: { readonly center: Point3; readonly left: Point3; readonly right: Point3 }
  /** 스피커 상자의 가운데와 방향. 앉은 사람을 마주 본다. */
  readonly speaker: { readonly position: Point3; readonly facing: Facing; readonly yaw: number }
  readonly camera: SeatCamera
}

/** 책상 상판. 일반석과 오픈 라이브러리는 여러 좌석이 상판 하나를 함께 쓴다. */
export interface Worktop {
  readonly id: string
  readonly zone: SeatZone
  readonly seatIds: readonly SeatId[]
  readonly area: FloorRect
  readonly height: number
}

export interface SeatPanel {
  readonly id: string
  readonly zone: keyof typeof PANEL_HEIGHT
  readonly facing: Facing
  readonly kind: 'front' | 'side'
  readonly box: Box
}

/** 좌석 하나가 놓이는 기준: 책상에서 사람 쪽 모서리의 가운데 점과 바라보는 방향 */
interface Anchor {
  readonly edge: FloorPoint
  readonly facing: Facing
}

// ── 1. 번호를 자리로 바꾸기 ─────────────────────────────

// 양쪽에 앉는 중앙 테이블. 한 묶음의 앞 절반은 동쪽, 뒤 절반은 서쪽을 본다.
const library = SEATS.filter(seat => seat.zone === 'library')
const TABLES = [
  ...['A', 'B', 'C'].map((id, i) => ({
    id, zone: 'standard' as const, x: 6.2, startZ: 2.2 + i * 3 * ZONE_SPEC.standard.seatWidth,
    seats: SEATS.filter(seat => seat.id.startsWith(id)),
  })),
  { id: 'L1', zone: 'library', x: 3.12, startZ: 2.55, seats: library.slice(0, 4) },
  { id: 'L2', zone: 'library', x: 3.12, startZ: 5.4, seats: library.slice(4) },
] as const

// 각 줄의 첫 책상 앞 모서리 중앙에서 다음 자리로 이동한다.
const focus = SEATS.filter(seat => seat.zone === 'focus')
const BOOTHS = [
  { zone: 'focus', facing: 'north', x: 1.3, z: .64, seats: focus.slice(0, 8) },
  { zone: 'focus', facing: 'west', x: .64, z: 2.68, seats: focus.slice(8) },
  { zone: 'window', facing: 'east', x: 8.72, z: 2.725, seats: SEATS.filter(seat => seat.zone === 'window') },
] as const

// 서쪽을 바라보는 줄에서는 앉은 사람의 왼쪽으로 번호가 커진다.
function boothEdge(row: typeof BOOTHS[number], index: number) {
  const step = ZONE_SPEC[row.zone].seatWidth * (row.facing === 'west' ? -1 : 1)
  return moveFrom(row, row.facing, 0, index * step)
}

function anchorOf(seat: Seat): Anchor {
  const row = BOOTHS.find(row => row.seats.includes(seat))
  if (row) return { edge: boothEdge(row, row.seats.indexOf(seat)), facing: row.facing }

  const table = TABLES.find(table => table.seats.includes(seat))
  if (!table) throw new Error(`책상 배치가 없습니다: ${seat.id}`)
  const index = table.seats.indexOf(seat)
  const perSide = table.seats.length / 2
  const { seatWidth, deskDepth } = ZONE_SPEC[seat.zone]
  const east = index < perSide
  return {
    edge: { x: mm(table.x + (east ? -deskDepth : deskDepth)), z: mm(table.startZ + (index % perSide + .5) * seatWidth) },
    facing: east ? 'east' : 'west',
  }
}

// ── 2. 자리에 의자, 책상, 눈, 귀, 스피커 붙이기 ─────────────

function layoutOf(seat: Seat): SeatLayout {
  const { edge, facing } = anchorOf(seat)
  const spec = ZONE_SPEC[seat.zone]
  // 책상 모서리를 기준으로 앞, 오른쪽, 높이를 주면 공간 좌표로 바꾼다.
  const at = (ahead: number, right: number, y: number): Point3 => ({ ...moveFrom(edge, facing, ahead, right), y: mm(y) })
  const speakerFacing = OPPOSITE[facing]

  return {
    ...seat,
    ...moveFrom(edge, facing, -CHAIR_SIZE / 2, 0),
    facing,
    yaw: FACING_YAW[facing],
    seatWidth: spec.seatWidth,
    chair: rectAhead(edge, facing, -CHAIR_SIZE, 0, CHAIR_SIZE),
    desk: {
      area: rectAhead(edge, facing, 0, spec.deskDepth, spec.deskWidth),
      width: spec.deskWidth,
      depth: spec.deskDepth,
      height: DESK_HEIGHT,
    },
    eyeHeight: SEATED_EYE_HEIGHT,
    ears: {
      center: at(-EAR_BACK, 0, SEATED_EAR_HEIGHT),
      left: at(-EAR_BACK, -EAR_SIDE, SEATED_EAR_HEIGHT),
      right: at(-EAR_BACK, EAR_SIDE, SEATED_EAR_HEIGHT),
    },
    speaker: {
      // 책상 안쪽 오른편. 책과 노트북을 놓을 가운데는 비워 둔다.
      position: at(spec.deskDepth - 0.12, spec.deskWidth / 2 - 0.17, DESK_HEIGHT + SPEAKER_SIZE.height / 2),
      facing: speakerFacing,
      yaw: FACING_YAW[speakerFacing],
    },
    camera: {
      position: at(-EYE_BACK, 0, SEATED_EYE_HEIGHT),
      yaw: FACING_YAW[facing],
      pitch: degrees(-15),
      limits: { minPitch: degrees(-60), maxPitch: degrees(40) },
    },
  }
}

export const SEAT_LAYOUTS: readonly SeatLayout[] = SEATS.map(layoutOf)

const layoutById: ReadonlyMap<SeatId, SeatLayout> = new Map(SEAT_LAYOUTS.map((seat) => [seat.id, seat]))

export function seatLayout(id: SeatId): SeatLayout {
  const found = layoutById.get(id)
  if (!found) throw new Error(`좌석 배치가 없습니다: ${id}`)
  return found
}

export function seatsInZone(zone: SeatZone): readonly SeatLayout[] {
  return SEAT_LAYOUTS.filter((seat) => seat.zone === zone)
}

// ── 3. 책상 상판과 칸막이 ────────────────────────────

function worktopFor(id: string, zone: SeatZone, seats: readonly SeatLayout[]): Worktop {
  return {
    id,
    zone,
    seatIds: seats.map((seat) => seat.id),
    area: boundsOf(seats.map((seat) => seat.desk.area)),
    height: DESK_HEIGHT,
  }
}

export const WORKTOPS: readonly Worktop[] = [
  ...SEAT_LAYOUTS.filter(seat => seat.zone === 'focus' || seat.zone === 'window').map(seat =>
    worktopFor(`desk-${seat.id}`, seat.zone, [seat]),
  ),
  ...TABLES.map(table => worktopFor(`desk-${table.id}`, table.zone, table.seats.map(seat => seatLayout(seat.id)))),
]

// 한 줄의 정면판과 자리 사이에 공유하는 옆판. 서쪽을 볼 때는 오른쪽이 북쪽이다.
function panelsFor(row: typeof BOOTHS[number]): SeatPanel[] {
  const { zone, facing } = row
  const count = row.seats.length
  const { seatWidth, deskDepth } = ZONE_SPEC[zone]
  // 창가의 정면판은 창밖이 보이도록 낮추고, 옆판은 그대로 둔다.
  const panel = (kind: SeatPanel['kind'], index: number, area: FloorRect): SeatPanel => ({
    id: `panel-${facing}-${kind}-${index}`, zone, facing, kind, box: raise(area, 0, zone === 'window' && kind === 'front' ? .96 : PANEL_HEIGHT[zone]),
  })
  return [
    panel('front', 0, rectAhead(boothEdge(row, (count - 1) / 2), facing, deskDepth, deskDepth + PANEL_THICKNESS,
      count * seatWidth + PANEL_THICKNESS)),
    ...Array.from({ length: count + 1 }, (_, i) =>
      panel('side', i, rectAhead(boothEdge(row, i - .5), facing, -.28, deskDepth, PANEL_THICKNESS))),
  ]
}

export const SEAT_PANELS: readonly SeatPanel[] = BOOTHS.flatMap(panelsFor)

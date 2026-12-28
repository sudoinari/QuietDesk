// 50석의 자리, 책상, 칸막이를 만든다. 모든 치수는 가상 공간의 예시 값이다.
// 좌석 번호와 종류는 '@/contracts'의 SEATS가 정하고, 여기서는 위치만 붙인다.
import { SEATS, type Seat, type SeatId, type SeatZone } from '@/contracts'
import {
  FACING_YAW,
  OPPOSITE,
  boundsOf,
  mm,
  moveFrom,
  raise,
  rect,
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
  /** 정면에서 좌우로 돌아볼 수 있는 각도 */
  readonly lookSide: number
}

const degrees = (value: number) => (value * Math.PI) / 180

export const ZONE_SPEC: Readonly<Record<SeatZone, ZoneSpec>> = {
  standard: { seatWidth: 1.2, deskWidth: 1.16, deskDepth: 0.58, lookSide: degrees(110) },
  focus: { seatWidth: 1.2, deskWidth: 1.16, deskDepth: 0.6, lookSide: degrees(90) },
  library: { seatWidth: 0.9, deskWidth: 0.9, deskDepth: 0.6, lookSide: degrees(110) },
  window: { seatWidth: 1.1, deskWidth: 1.1, deskDepth: 0.5, lookSide: degrees(110) },
}

/** 칸막이 윗면 높이. 일반석은 눈높이보다 낮고, 집중석은 눈높이보다 높다. */
export const PANEL_HEIGHT = { standard: 1.1, focus: 1.45 } as const

export interface SeatCamera {
  readonly position: Point3
  /** 처음 바라보는 방향. yaw는 Three.js rotation.y, pitch는 위가 양수다. */
  readonly yaw: number
  readonly pitch: number
  /** 둘러볼 수 있는 범위. yaw는 처음 방향에서 좌우로 maxYawOffset까지다. */
  readonly limits: { readonly maxYawOffset: number; readonly minPitch: number; readonly maxPitch: number }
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

/** 책상 상판. 오픈 라이브러리와 창가석은 여러 좌석이 상판 하나를 함께 쓴다. */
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
  readonly kind: 'front' | 'side'
  readonly box: Box
}

/** 좌석 하나가 놓이는 기준: 책상에서 사람 쪽 모서리의 가운데 점과 바라보는 방향 */
interface Anchor {
  readonly edge: FloorPoint
  readonly facing: Facing
}

// ── 1. 번호를 자리로 바꾸기 ─────────────────────────────

/** 일반석 세 줄에서 맞댄 책상의 가운데 x */
const STANDARD_CENTER_X = { A: 6.8, B: 9.9, C: 13 } as const
const STANDARD_ROWS = ['A', 'B', 'C'] as const
const STANDARD_START_Z = 2
const FOCUS_ROW_PITCH = 2
const LIBRARY_CENTER_X = 16.05
const LIBRARY_START_Z = 2
const WINDOW_START_X = 11.4
/** 맞댄 책상의 가운데 선에서 사람 쪽 모서리까지 */
const PAIR_HALF_DEPTH = 0.6

/** 마주 보는 두 줄. 앞 번호는 서쪽에서 동쪽을, 뒤 번호는 동쪽에서 서쪽을 본다. */
function facingPair(index: number, perSide: number, centerX: number, firstZ: number, width: number): Anchor {
  const onWestSide = index < perSide
  return {
    edge: {
      x: mm(centerX + (onWestSide ? -PAIR_HALF_DEPTH : PAIR_HALF_DEPTH)),
      z: mm(firstZ + (index % perSide) * width),
    },
    facing: onWestSide ? 'east' : 'west',
  }
}

function anchorOf(seat: Seat): Anchor {
  // 'F07' → 6. 번호는 1부터, 계산은 0부터 센다.
  const index = Number(seat.id.slice(1)) - 1
  const width = ZONE_SPEC[seat.zone].seatWidth
  // 칸막이가 양 끝에도 있으므로 첫 좌석은 칸막이 두께의 절반만큼 밀린다.
  const firstOffset = PANEL_THICKNESS / 2 + width / 2

  switch (seat.zone) {
    case 'standard': {
      const row = seat.id.charAt(0) as (typeof STANDARD_ROWS)[number]
      return facingPair(index, 3, STANDARD_CENTER_X[row], STANDARD_START_Z + firstOffset, width)
    }
    case 'library':
      return facingPair(index, 5, LIBRARY_CENTER_X, LIBRARY_START_Z + width / 2, width)
    case 'focus': {
      // 북쪽부터 네 줄, 한 줄에 서쪽부터 네 자리
      const rowStart = Math.floor(index / 4) * FOCUS_ROW_PITCH
      return {
        edge: {
          x: mm(firstOffset + (index % 4) * width),
          z: mm(rowStart + PANEL_THICKNESS + ZONE_SPEC.focus.deskDepth),
        },
        facing: 'north',
      }
    }
    case 'window':
      return {
        edge: { x: mm(WINDOW_START_X + width / 2 + index * width), z: ZONE_SPEC.window.deskDepth },
        facing: 'north',
      }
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
      limits: { maxYawOffset: spec.lookSide, minPitch: degrees(-60), maxPitch: degrees(40) },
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
  ...[...seatsInZone('standard'), ...seatsInZone('focus')].map((seat) =>
    worktopFor(`desk-${seat.id}`, seat.zone, [seat]),
  ),
  worktopFor('desk-library', 'library', seatsInZone('library')),
  worktopFor('desk-window', 'window', seatsInZone('window')),
]

function panel(zone: SeatPanel['zone'], kind: SeatPanel['kind'], id: string, area: FloorRect): SeatPanel {
  return { id, zone, kind, box: raise(area, 0, PANEL_HEIGHT[zone]) }
}

/** 일반석 한 줄: 가운데 긴 칸막이 하나와, 좌석 경계마다 양쪽으로 뻗은 옆 칸막이 */
function standardPanels(row: (typeof STANDARD_ROWS)[number]): SeatPanel[] {
  const x = STANDARD_CENTER_X[row]
  const half = PANEL_THICKNESS / 2
  const width = ZONE_SPEC.standard.seatWidth
  const endZ = STANDARD_START_Z + 3 * width + PANEL_THICKNESS
  const sides = [0, 1, 2, 3].flatMap((line) => {
    const z = STANDARD_START_Z + line * width
    return [
      panel('standard', 'side', `panel-${row}-w${line}`, rect(x - PAIR_HALF_DEPTH, x - half, z, z + PANEL_THICKNESS)),
      panel('standard', 'side', `panel-${row}-e${line}`, rect(x + half, x + PAIR_HALF_DEPTH, z, z + PANEL_THICKNESS)),
    ]
  })
  return [panel('standard', 'front', `panel-${row}-front`, rect(x - half, x + half, STANDARD_START_Z, endZ)), ...sides]
}

/** 옆 칸막이가 책상보다 사람 쪽으로 더 나온 길이 */
const FOCUS_SIDE_EXTRA = 0.3

/** 집중석 한 줄: 정면 칸막이 하나와 부스 사이의 긴 옆 칸막이 다섯 개 */
function focusPanels(row: number): SeatPanel[] {
  const { seatWidth, deskDepth } = ZONE_SPEC.focus
  const front = row * FOCUS_ROW_PITCH
  const back = front + PANEL_THICKNESS
  return [
    panel('focus', 'front', `panel-F${row + 1}-front`, rect(0, 4 * seatWidth + PANEL_THICKNESS, front, back)),
    ...[0, 1, 2, 3, 4].map((line) =>
      panel(
        'focus',
        'side',
        `panel-F${row + 1}-s${line}`,
        rect(line * seatWidth, line * seatWidth + PANEL_THICKNESS, back, back + deskDepth + FOCUS_SIDE_EXTRA),
      ),
    ),
  ]
}

export const SEAT_PANELS: readonly SeatPanel[] = [
  ...STANDARD_ROWS.flatMap(standardPanels),
  ...[0, 1, 2, 3].flatMap(focusPanels),
]

import { describe, expect, it } from 'vitest'
import { LOCKER_COUNT, SEAT_IDS, isSeatId, type SeatZone } from '@/contracts'
import {
  AISLES,
  FACILITIES,
  LOCKERS,
  MIN_PASSAGE_WIDTH,
  OPENINGS,
  ROOM,
  SEAT_LAYOUTS,
  SEAT_PANELS,
  SPEAKER_SIZE,
  STANDING_VIEWS,
  WALLS,
  WORKTOPS,
  boxesOverlap,
  centerOf,
  distanceToRect,
  raise,
  rect,
  rectsOverlap,
  seatLayout,
  seatsInZone,
  type Box,
  type FloorPoint,
  type FloorRect,
} from './index'

interface Solid {
  readonly id: string
  readonly box: Box
}

/** 방 안에 놓인 물체. 의자는 사람이 앉아 뒤로 나온 상태로 본다. */
const furniture: readonly Solid[] = [
  ...FACILITIES,
  ...SEAT_PANELS,
  ...WORKTOPS.map(({ id, area, height }) => ({ id, box: raise(area, 0, height) })),
  ...SEAT_LAYOUTS.map(({ id, chair }) => ({ id: `chair-${id}`, box: raise(chair, 0, 0.9) })),
]
/** 지나갈 수 없는 것 전부. 창문은 벽처럼 막힌 것으로 본다. */
const windows = OPENINGS.filter((opening) => opening.kind === 'window')
const doors = OPENINGS.filter((opening) => opening.kind !== 'window')
const solids: readonly Solid[] = [...WALLS, ...windows, ...furniture]

const STEP = 0.05
const RADIUS = MIN_PASSAGE_WIDTH / 2

/**
 * 폭 0.8m 길 찾기(너비 우선 탐색).
 * 지름 0.8m 원이 아무것에도 닿지 않고 놓이는 점만 5cm 간격으로 이어 간다.
 * 입구 문 한가운데에서 시작해 갈 수 있는 점을 모두 돌려준다.
 */
function reachableFromEntrance(extra: readonly FloorRect[] = []): FloorPoint[] {
  const obstacles: readonly FloorRect[] = [...solids.map((solid) => solid.box), ...extra]
  const isFree = (point: FloorPoint) =>
    point.x >= -0.2 &&
    point.x <= ROOM.width + 0.2 &&
    point.z >= -0.2 &&
    point.z <= ROOM.depth + 0.2 &&
    obstacles.every((area) => distanceToRect(point, area) >= RADIUS - 1e-6)

  const entrance = OPENINGS.find((opening) => opening.kind === 'entrance')
  if (!entrance) throw new Error('입구가 없습니다')
  const door = centerOf(entrance.box)
  const queue: [number, number][] = [[Math.round(door.x / STEP), Math.round(door.z / STEP)]]
  const seen = new Set(queue.map(String))
  const result: FloorPoint[] = []
  // 반복하는 동안 queue 뒤에 붙인 점도 차례대로 처리된다.
  for (const [col, row] of queue) {
    const point = { x: col * STEP, z: row * STEP }
    if (!isFree(point)) continue
    result.push(point)
    const nearby: [number, number][] = [[col + 1, row], [col - 1, row], [col, row + 1], [col, row - 1]]
    for (const next of nearby) {
      if (seen.has(String(next))) continue
      seen.add(String(next))
      queue.push(next)
    }
  }
  return result
}

const canReach = (points: readonly FloorPoint[], target: FloorRect, within: number) =>
  points.some((point) => distanceToRect(point, target) <= within + 1e-6)

/** 원의 가장자리가 의자에 닿는 거리에 격자 한 칸의 여유를 둔다. */
const canReachSeat = (points: readonly FloorPoint[], chair: FloorRect) => canReach(points, chair, RADIUS + STEP)

describe('좌석 목록', () => {
  it('50개 번호가 고유하고 계약의 번호와 같다', () => {
    const ids = SEAT_LAYOUTS.map((seat) => seat.id)
    expect(new Set(ids).size).toBe(50)
    expect(ids).toEqual(SEAT_IDS)
  })

  it.each<[SeatZone, number, number]>([
    ['standard', 18, .72],
    ['focus', 16, 1],
    ['library', 10, 0.9],
    ['window', 6, 1.43],
  ])('%s은 %i석이고 옆자리 간격이 %fm다', (zone, count, width) => {
    const seats = seatsInZone(zone)
    expect(seats).toHaveLength(count)
    for (const seat of seats) {
      const others = seats.filter((other) => other !== seat && other.facing === seat.facing)
      const nearest = Math.min(...others.map((other) => Math.hypot(other.x - seat.x, other.z - seat.z)))
      expect(nearest, seat.id).toBeCloseTo(width, 6)
    }
  })

  it('예약할 수 없는 시설은 좌석 번호를 쓰지 않는다', () => {
    expect(FACILITIES.filter(({ id }) => isSeatId(id))).toEqual([])
    expect(new Set(FACILITIES.map(({ id }) => id)).size).toBe(FACILITIES.length)
  })

  it('사물함 12칸이 서로 겹치지 않고 사물함 묶음 안에 들어 있다', () => {
    const bank = FACILITIES.find(({ kind }) => kind === 'locker-bank')
    expect(LOCKERS.map((locker) => locker.number)).toEqual(Array.from({ length: LOCKER_COUNT }, (_, i) => i + 1))
    LOCKERS.forEach((a, i) => {
      expect(bank && boxesOverlap(a.box, bank.box)).toBe(true)
      expect(LOCKERS.slice(i + 1).some((b) => boxesOverlap(a.box, b.box))).toBe(false)
    })
  })
})

describe('배치', () => {
  it('종류별 방향과 자리가 정해진 구역에 있다', () => {
    const focus = seatsInZone('focus')
    expect(focus.slice(0, 8).every(s => s.facing === 'north' && s.z < 1)).toBe(true)
    expect(focus.slice(8).every(s => s.facing === 'west' && s.x < 1)).toBe(true)
    for (const seat of seatsInZone('window')) {
      expect(seat.facing).toBe('east')
      expect(seat.x).toBeGreaterThan(ROOM.width - 1.4)
      expect(windows.some(({ box }) => seat.z > box.minZ && seat.z < box.maxZ)).toBe(true)
    }
    expect(seatsInZone('library').every(s => s.x > 2 && s.x < ROOM.width / 2)).toBe(true)
    expect(seatsInZone('standard').every(s => s.x > ROOM.width / 2 && s.x < 7.5)).toBe(true)
    expect(WORKTOPS.flatMap(top => top.seatIds).sort()).toEqual([...SEAT_IDS].sort())
    const longRow = WORKTOPS.filter(top => top.zone === 'standard')
    expect(longRow.map(top => top.seatIds.length)).toEqual([6, 6, 6])
    expect(longRow[0].area.maxZ).toBe(longRow[1].area.minZ)
    expect(longRow[1].area.maxZ).toBe(longRow[2].area.minZ)
    const left = WORKTOPS.filter(top => top.zone === 'library')
    expect(left.map(top => top.seatIds.length)).toEqual([4, 6])
    expect(left[1].area.minZ - left[0].area.maxZ).toBeGreaterThanOrEqual(MIN_PASSAGE_WIDTH)
    for (const top of [...longRow, ...left]) {
      const seats = top.seatIds.map(seatLayout)
      const half = seats.length / 2
      seats.slice(0, half).forEach((a, i) => {
        const b = seats[i + half]
        expect([a.facing, b.facing]).toEqual(['east', 'west'])
        expect(a.z).toBe(b.z)
        expect(a.desk.area.maxX).toBe(b.desk.area.minX)
      })
    }
  })

  it('가구와 벽이 서로 겹치지 않는다', () => {
    const overlaps = solids.flatMap((a, i) =>
      solids
        .slice(i + 1)
        .filter((b) => boxesOverlap(a.box, b.box))
        .map((b) => `${a.id} × ${b.id}`),
    )
    expect(overlaps).toEqual([])
  })

  it('가구가 모두 9.6 × 12.6m 안에 있다', () => {
    const outside = furniture.filter(
      ({ box }) =>
        box.minX < 0 || box.maxX > ROOM.width || box.minZ < 0 || box.maxZ > ROOM.depth || box.maxY > ROOM.height,
    )
    expect(outside).toEqual([])
  })
})

describe('통로', () => {
  it('통로와 문의 폭이 0.8m 이상이고 통로에 물건이 없다', () => {
    for (const { id, area, direction } of AISLES) {
      const width = direction === 'north-south' ? area.maxX - area.minX : area.maxZ - area.minZ
      expect(width, id).toBeGreaterThanOrEqual(MIN_PASSAGE_WIDTH)
      expect(solids.filter((solid) => rectsOverlap(solid.box, area)).map((solid) => solid.id), id).toEqual([])
    }
    for (const { id, box } of doors) {
      expect(Math.max(box.maxX - box.minX, box.maxZ - box.minZ), id).toBeGreaterThanOrEqual(MIN_PASSAGE_WIDTH)
    }
  })

  const reachable = reachableFromEntrance()

  it('입구에서 50석 모두의 의자 옆까지 폭 0.8m 길이 있다', () => {
    const blocked = SEAT_LAYOUTS.filter((seat) => !canReachSeat(reachable, seat.chair)).map((seat) => seat.id)
    expect(blocked).toEqual([])
  })

  it('출입문, 창가 두 곳과 모든 통로까지 폭 0.8m 길이 있다', () => {
    expect(doors.map(door => door.kind)).toEqual(['entrance'])
    expect(windows).toHaveLength(2)
    for (const { box } of windows) {
      expect(box.minX).toBe(ROOM.width)
      const z = centerOf(box).z
      expect(canReach(reachable, rect(7.65, 7.65, z, z), STEP)).toBe(true)
    }
    for (const { area, id } of AISLES) {
      const { x, z } = centerOf(area)
      expect(canReach(reachable, rect(x, x, z, z), STEP), id).toBe(true)
    }
    for (const { id, box } of doors) {
      const { x, z } = centerOf(box)
      expect(canReach(reachable, rect(x, x, z, z), STEP), id).toBe(true)
    }
  })

  it('출입구를 막으면 어떤 좌석에도 닿지 못한다(길 찾기 자체의 확인)', () => {
    const blockedPath = reachableFromEntrance([rect(3.05, 5.05, 12.1, 12.18)])
    expect(blockedPath.length).toBeGreaterThan(0)
    expect(SEAT_LAYOUTS.some((seat) => canReachSeat(blockedPath, seat.chair))).toBe(false)
  })
})

describe('시점, 귀, 스피커', () => {
  /** 카메라와 같은 높이에 있으면서 0.3m보다 가까운 물체 */
  const tooClose = (position: FloorPoint & { y: number }) =>
    solids
      .filter(({ box }) => box.minY <= position.y && position.y <= box.maxY && distanceToRect(position, box) < 0.3)
      .map((solid) => solid.id)

  it('좌석 카메라가 벽과 책상 안에 있지 않다', () => {
    for (const { id, camera, eyeHeight } of SEAT_LAYOUTS) {
      expect(camera.position.y).toBe(eyeHeight)
      expect(tooClose(camera.position), id).toEqual([])
      // 위에서 봐도 어떤 책상과도 겹치지 않는다.
      expect(WORKTOPS.filter(({ area }) => distanceToRect(camera.position, area) === 0), id).toEqual([])
    }
  })

  it('서서 보는 시점도 물체 안에 있지 않다', () => {
    for (const { id, position } of STANDING_VIEWS) expect(tooClose(position), id).toEqual([])
  })

  it('카메라가 자기 책상을 향한다', () => {
    for (const { id, camera, desk } of SEAT_LAYOUTS) {
      // Three.js에서 yaw만큼 돈 카메라의 앞 방향은 (-sin, -cos)이다.
      const ahead = {
        x: camera.position.x - Math.sin(camera.yaw) * 0.4,
        z: camera.position.z - Math.cos(camera.yaw) * 0.4,
      }
      expect(distanceToRect(ahead, desk.area), id).toBe(0)
    }
  })

  it('왼쪽 귀와 오른쪽 귀가 바라보는 방향에 맞다', () => {
    const north = seatLayout('F01').ears
    expect(north.left.x).toBeLessThan(north.right.x)
    const east = seatLayout('A01').ears
    expect(east.left.z).toBeLessThan(east.right.z)
    const west = seatLayout('A04').ears
    expect(west.left.z).toBeGreaterThan(west.right.z)
  })

  it('스피커가 자기 책상 위에 온전히 올라가 있다', () => {
    for (const { id, facing, speaker, desk } of SEAT_LAYOUTS) {
      const facesNorthSouth = facing === 'north' || facing === 'south'
      const halfX = (facesNorthSouth ? SPEAKER_SIZE.width : SPEAKER_SIZE.depth) / 2
      const halfZ = (facesNorthSouth ? SPEAKER_SIZE.depth : SPEAKER_SIZE.width) / 2
      const { x, y, z } = speaker.position
      expect(x - halfX, id).toBeGreaterThanOrEqual(desk.area.minX)
      expect(x + halfX, id).toBeLessThanOrEqual(desk.area.maxX)
      expect(z - halfZ, id).toBeGreaterThanOrEqual(desk.area.minZ)
      expect(z + halfZ, id).toBeLessThanOrEqual(desk.area.maxZ)
      expect(y - SPEAKER_SIZE.height / 2, id).toBeCloseTo(desk.height, 3)
    }
  })
})

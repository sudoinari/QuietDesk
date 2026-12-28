import * as T from 'three'
import { describe, expect, it } from 'vitest'
import { AISLES, FACILITIES, ROOM, SEAT_LAYOUTS, SEAT_PANELS, WALLS, WORKTOPS, boxesOverlap, raise, type Box } from '@/domain/seats'
import { roomCamera } from './camera'
import type { Part, Shape } from './parts'
import { roomParts } from './room'

// 크기를 곱하기 전의 모양이 차지하는 범위. 등받이와 잎만 한 변이 1인 상자를 벗어난다.
const unit = new T.Box3(new T.Vector3(-.5, -.5, -.5), new T.Vector3(.5, .5, .5))
const special: Partial<Record<Shape, T.Box3>> = {
  back: new T.Box3(new T.Vector3(-.5, -.5, -2), new T.Vector3(.5, .5, .5)),
  blade: new T.Box3(new T.Vector3(-.5, 0, 0), new T.Vector3(.5, 1.02, 1.02)),
}
const local = (part: Part) => special[part.shape] ?? unit
const flat = (part: Part) => ['shade', 'glow'].includes(part.finish)

const { open, closed } = roomParts()
const solid = open.pieces.filter(part => !flat(part))
const furniture = solid.filter(part => part.owner !== 'shell')

function boxOf(parts: readonly Part[]): Box {
  const box = new T.Box3()
  for (const part of parts) box.union(local(part).clone().applyMatrix4(part.matrix))
  return { minX: box.min.x, maxX: box.max.x, minY: box.min.y, maxY: box.max.y, minZ: box.min.z, maxZ: box.max.z }
}
const grow = (box: Box, by: number): Box => ({
  minX: box.minX - by, maxX: box.maxX + by, minY: box.minY - by, maxY: box.maxY + by, minZ: box.minZ - by, maxZ: box.maxZ + by,
})
const within = (inner: Box, outer: Box) =>
  inner.minX >= outer.minX && inner.maxX <= outer.maxX && inner.minY >= outer.minY && inner.maxY <= outer.maxY &&
  inner.minZ >= outer.minZ && inner.maxZ <= outer.maxZ

// 눈에서 나간 선이 처음 만나는 부품까지의 거리. 유리는 지나간다.
const targets = [...solid, ...closed.pieces.filter(part => part.finish !== 'leaf')]
  .filter(part => part.finish !== 'glass').map(part => ({ part, inverse: part.matrix.clone().invert() }))
function firstHit(from: T.Vector3, direction: T.Vector3, skip: string) {
  const ray = new T.Ray(), point = new T.Vector3()
  let near = Infinity, owner = ''
  for (const { part, inverse } of targets) {
    if (part.owner === skip) continue
    ray.set(from, direction).applyMatrix4(inverse)
    if (local(part).containsPoint(ray.origin)) return { distance: 0, owner: part.owner }
    if (!ray.intersectBox(local(part), point)) continue
    const distance = point.applyMatrix4(part.matrix).distanceTo(from)
    if (distance < near) [near, owner] = [distance, part.owner]
  }
  return { distance: near, owner }
}
const toward = (yaw: number, pitch: number) => new T.Vector3(0, 0, -1).applyEuler(new T.Euler(pitch, yaw, 0, 'YXZ'))
const degree = Math.PI / 180

describe('가구의 크기와 자리', () => {
  it('천장 선풍기가 방 한가운데에 있고 가구보다 높다', () => {
    const bounds = boxOf(solid.filter(part => part.owner === 'ceiling-fan'))
    expect((bounds.minX + bounds.maxX) / 2).toBeCloseTo(ROOM.width / 2, 0)
    expect((bounds.minZ + bounds.maxZ) / 2).toBeCloseTo(ROOM.depth / 2, 0)
    expect(bounds.maxY).toBeCloseTo(ROOM.height)
    expect(bounds.minY).toBeGreaterThan(boxOf(furniture.filter(part => part.owner !== 'ceiling-fan')).maxY)
  })

  it('책상, 칸막이, 의자, 시설이 공용 배치의 상자를 벗어나지 않는다', () => {
    const plans: [string, Box][] = [
      ...WORKTOPS.map((top): [string, Box] => [top.id, raise(top.area, 0, top.height)]),
      ...SEAT_PANELS.map((panel): [string, Box] => [panel.id, panel.box]),
      ...SEAT_LAYOUTS.map((seat): [string, Box] => ['chair-' + seat.id, raise(seat.chair, 0, .9)]),
      ...SEAT_LAYOUTS.filter(seat => seat.facing === 'north').map((seat): [string, Box] =>
        ['cabinet-' + seat.id, raise({ ...seat.desk.area, maxZ: .42 }, 1.47, 1.87)]),
      ...FACILITIES.filter(item => item.kind !== 'locker-bank').map((item): [string, Box] => [item.id, item.box]),
    ]
    const wrong = plans.filter(([owner, plan]) => {
      const parts = furniture.filter(part => part.owner === owner)
      return !parts.length || !within(boxOf(parts), grow(plan, .035))
    }).map(([owner]) => owner)
    expect(wrong).toEqual([])
  })

  it('세 벽의 둥근 옆판과 입구 안내문, 분리수거통을 그린다', () => {
    expect(furniture.filter(part => part.shape === 'panel')).toHaveLength(9 + 9 + 7)
    expect(open.signs.map(sign => sign.text)).toEqual(expect.arrayContaining([
      '퇴실할 때 소등 철저', '절대 정숙', '좌석 이용 시 유의사항',
    ]))
    const bins = FACILITIES.filter(({ kind }) => kind.endsWith('-bin') || kind === 'mop-bucket')
    expect(bins.map(item => item.kind)).toEqual(['blue-bin', 'gray-bin', 'gray-bin', 'gray-bin', 'mop-bucket'])
    expect(bins.every(({ box }) => box.minZ > 11.12)).toBe(true)
  })

  it('가구가 벽을 뚫거나 방 밖으로 나가지 않는다', () => {
    const room = raise({ minX: 0, maxX: ROOM.width, minZ: 0, maxZ: ROOM.depth }, 0, ROOM.height)
    const wrong = furniture.filter(part => {
      const box = boxOf([part])
      return !within(box, grow(room, .005)) || WALLS.some(item => boxesOverlap(grow(box, -.004), item.box))
    })
    expect([...new Set(wrong.map(part => part.owner + ' ' + part.shape))]).toEqual([])
  })

  it('비워 둔 통로에 가구가 나오지 않는다', () => {
    const wrong = furniture.filter(part => {
      const box = boxOf([part])
      return box.maxY > .05 && box.minY < 2 && AISLES.some(({ area }) => boxesOverlap(grow(box, -.03), raise(area, 0, 2)))
    })
    expect([...new Set(wrong.map(part => part.owner + ' ' + part.shape))]).toEqual([])
  })
})

describe('앉은 시야', () => {
  const clear = { standard: 2, library: 2, window: 6, focus: .7 }

  it('50석 모두 정면 시야가 가까운 가구나 벽에 막히지 않는다', () => {
    const wrong: string[] = []
    for (const seat of SEAT_LAYOUTS) {
      const { x, y, z } = seat.camera.position
      const eye = new T.Vector3(x, y, z)
      for (const yaw of [-24, -12, 0, 12, 24]) {
        for (const pitch of [0, 8, 16]) {
          const hit = firstHit(eye, toward(seat.yaw + yaw * degree, pitch * degree), '')
          // 집중석은 칸막이가 있는 자리이므로 책상 깊이만큼만 비어 있으면 된다.
          if (hit.distance < clear[seat.zone]) wrong.push(`${seat.id} ${yaw}/${pitch} ${hit.owner} ${hit.distance.toFixed(2)}m`)
        }
      }
    }
    expect(wrong).toEqual([])
  })

  it('어느 쪽으로 돌아봐도 카메라가 가구나 벽 안에 들어가지 않는다', () => {
    const wrong: string[] = []
    const { near } = roomCamera().camera
    for (const seat of SEAT_LAYOUTS) {
      const { x, y, z } = seat.camera.position
      const { minPitch, maxPitch } = seat.camera.limits
      for (const turn of [-180, -135, -110, -90, -55, -45, 0, 45, 55, 90, 110, 135]) {
        for (const pitch of [minPitch, 0, maxPitch]) {
          const hit = firstHit(new T.Vector3(x, y, z), toward(seat.yaw + turn * degree, pitch), '')
          if (hit.distance < .2) wrong.push(`${seat.id} ${hit.owner} ${hit.distance.toFixed(2)}m`)
        }
      }
    }
    expect(near).toBeGreaterThan(0)
    expect(wrong).toEqual([])
  })
})

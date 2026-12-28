import * as T from 'three'
import { describe, expect, it } from 'vitest'
import { SEAT_IDS } from '@/contracts'
import { FACILITIES, SEAT_PANELS, distanceToRect, SEAT_LAYOUTS, SPEAKER_SIZE, STANDING_VIEWS, centerOf } from '@/domain/seats'
import { createRoom } from './room'
import { flightPath, roomCamera } from './camera'

describe('같은 좌석 배치로 만든 3D 방', () => {
  it('50개 좌석의 번호판과 책상 중앙을 눌러도 같은 ID를 찾는다', () => {
    const room = roomCamera()
    expect(SEAT_IDS).toHaveLength(50)
    expect(new Set(SEAT_LAYOUTS.map(seat => seat.id))).toEqual(new Set(SEAT_IDS))
    for (const width of [320, 390, 768, 1024, 1440]) {
      room.resize(width, 620)
      for (const seat of SEAT_LAYOUTS) {
        const desk = centerOf(seat.desk.area)
        for (const v of [new T.Vector3(seat.x, seat.eyeHeight, seat.z), new T.Vector3(desk.x, seat.desk.height, desk.z)]) {
          const { x, y } = v.project(room.camera)
          expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThan(1)
          expect(room.pick(x, y), seat.id).toBe(seat.id)
        }
      }
    }
    expect(room.pick(-1, 1)).toBeNull()
  })

  it('전체 보기와 모든 좌석에서 다른 자리로 이동할 때 칸막이와 수납장을 통과하지 않는다', () => {
    const obstacles = [...SEAT_PANELS, ...FACILITIES].map(item => item.box)
    const seats = SEAT_LAYOUTS.map(seat => new T.Vector3().copy(seat.camera.position))
    const start = [...seats, roomCamera().camera.position, ...STANDING_VIEWS.map(view => new T.Vector3().copy(view.position))]
    for (const from of start) {
      for (const to of seats) {
        if (from === to) continue
        const path = flightPath(from, to)
        const collision = path.getPoints(40).some(p => obstacles.some(box =>
          p.y >= box.minY - .05 && p.y <= box.maxY + .05 && distanceToRect(p, box) < .05))
        expect(collision, `${from.toArray()} → ${to.toArray()}`).toBe(false)
      }
    }
  })

  it('선택 즉시 50개 눈 위치와 초기 방향이 일치하고 좌우로 360도 회전하며 상하 회전만 제한된다', { timeout: 20_000 }, () => {
    const room = createRoom({ small: true })
    const camera = room.camera
    for (const seat of SEAT_LAYOUTS) {
      room.selectSeat(seat.id)
      expect(room.selected).toBe(seat.id)
      expect(room.view).toBe(seat.id)
      expect(room.pick(0, 0)).toBeNull()
      const { position, pitch, yaw, limits } = seat.camera
      expect(camera.position.toArray()).toEqual([position.x, position.y, position.z])
      expect(camera.rotation.x).toBeCloseTo(pitch)
      expect(camera.rotation.y).toBeCloseTo(yaw)
      const dir = camera.getWorldDirection(new T.Vector3())
      const desk = centerOf(seat.desk.area)
      const toDesk = new T.Vector3(desk.x - position.x, 0, desk.z - position.z)
      expect(dir.setY(0).normalize().dot(toDesk.normalize())).toBeCloseTo(1)
      room.look(10, 10)
      expect(camera.rotation.y).toBeCloseTo(yaw + (10 % (Math.PI * 2)))
      expect(camera.rotation.x).toBeCloseTo(limits.maxPitch)
      room.look(-20, -20)
      expect(camera.rotation.y).toBeCloseTo(yaw + ((10 % (Math.PI * 2)) - 20) % (Math.PI * 2))
      expect(camera.rotation.x).toBeCloseTo(limits.minPitch)
      room.placeSpeaker(seat.id)
      expect(room.speaker.position).toMatchObject(seat.speaker.position)
      expect(room.speaker.rotation.y).toBe(seat.speaker.yaw)
    }
    room.selectSeat(null)
    expect(room.view).toBe('overview')
    expect(room.selected).toBeNull()
    room.dispose()
  })

  it('완성된 스피커 모형을 실제 크기로 상판 위에 놓는다', () => {
    const room = createRoom({ small: true })
    for (const id of ['A02', 'F06', 'L08', 'W03'] as const) {
      room.placeSpeaker(id)
      const seat = SEAT_LAYOUTS.find(item => item.id === id)!
      const box = new T.Box3()
      room.speaker.updateMatrixWorld(true)
      for (const mesh of room.speaker.children[0].children) box.expandByObject(mesh, true)
      const { x, y, z } = box.getSize(new T.Vector3())
      // 가로는 몸통 202mm에 왼쪽 끝의 고리 끈이 조금 더 나온다.
      expect(Math.max(x, z)).toBeGreaterThan(SPEAKER_SIZE.width - .001)
      expect(Math.max(x, z)).toBeLessThan(SPEAKER_SIZE.width + .03)
      expect(Math.abs(y - SPEAKER_SIZE.height)).toBeLessThan(.002)
      expect(Math.abs(box.min.y - seat.desk.height)).toBeLessThan(.001)
    }
    room.dispose()
  }, 20_000)

  it('확대하면 누른 지점을 지키고 좌석도 그대로 고를 수 있다', () => {
    const room = roomCamera()
    room.resize(320, 310)
    const seat = SEAT_LAYOUTS.find(item => item.id === 'F13')!
    const at = () => new T.Vector3(seat.x, seat.eyeHeight, seat.z).project(room.camera)
    const before = at()
    room.zoomBy(3, (before.x + 1) / 2, (1 - before.y) / 2)
    const after = at()
    expect(after.x).toBeCloseTo(before.x, 5)
    expect(after.y).toBeCloseTo(before.y, 5)
    expect(room.pick(after.x, after.y)).toBe('F13')
    room.zoomBy(100)
    expect(room.zoom).toBe(5)
    room.reset()
    expect(room.zoom).toBe(1)
  })

  it('입구와 안내판으로 이동해도 장면을 유지하고 외부 모형을 분리한다', () => {
    const room = createRoom({ small: true })
    const model = new T.Group()
    const meshes: T.InstancedMesh[] = []
    room.scene.traverse(node => { if (node instanceof T.InstancedMesh) meshes.push(node) })
    expect(meshes.some(m => m.name === 'back-solid' && m.count >= SEAT_IDS.length)).toBe(true)
    room.setOccupancy([{ seatId: 'A02', state: 'reserved' }])
    room.placeSpeaker('W01', model)
    for (const view of STANDING_VIEWS) {
      room.show(view.id)
      expect(room.camera.position).toMatchObject(view.position)
      expect(room.camera.rotation.y).toBeCloseTo(view.yaw)
      expect(room.camera.rotation.x).toBeCloseTo(view.pitch)
      expect(room.speaker.children[0]).toBe(model)
      expect(room.scene.getObjectById(meshes[0].id)).toBe(meshes[0])
    }
    room.placeSpeaker(null)
    expect(room.speaker.visible).toBe(false)
    expect(model.parent).toBeNull()
    room.dispose()
    expect(room.scene.children).toHaveLength(0)
  })
})

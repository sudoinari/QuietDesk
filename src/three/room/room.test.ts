import * as T from 'three'
import { describe, expect, it } from 'vitest'
import { SEAT_IDS } from '@/contracts'
import { SEAT_LAYOUTS, STANDING_VIEWS, centerOf } from '@/domain/seats'
import { createRoom } from './room'
import { roomCamera } from './camera'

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

  it('선택 즉시 50개 눈 위치와 초기 방향이 일치하고 회전은 제한 범위에서 멈춘다', () => {
    const room = createRoom()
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
      expect(camera.rotation.y).toBeCloseTo(yaw + limits.maxYawOffset)
      expect(camera.rotation.x).toBeCloseTo(limits.maxPitch)
      room.look(-20, -20)
      expect(camera.rotation.y).toBeCloseTo(yaw - limits.maxYawOffset)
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

  it('입구와 라운지로 이동해도 장면을 유지하고 외부 모형을 분리한다', () => {
    const room = createRoom()
    const model = new T.Group()
    const meshes: T.InstancedMesh[] = []
    room.scene.traverse(node => { if (node instanceof T.InstancedMesh) meshes.push(node) })
    expect(meshes.some(m => m.name === 'back-fabric' && m.count >= SEAT_IDS.length)).toBe(true)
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

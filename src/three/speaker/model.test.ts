import { Box3, Mesh, Raycaster, Vector3 } from 'three'
import { afterAll, expect, it } from 'vitest'
import { createSpeakerModel } from './model'

const model = createSpeakerModel()
afterAll(() => model.dispose())

it('부품 ID가 고유하고 모든 축의 정점 범위가 표의 예시 값과 2mm 안에서 일치한다', () => {
  const { parts } = model
  expect(new Set(parts.map(({ part }) => part.id)).size).toBe(parts.length)
  const body = new Box3()
  const errors: number[] = []
  for (const { part, group } of parts) {
    const bounds = new Box3().setFromObject(group, true)
    const actual = bounds.getSize(new Vector3()).toArray()
    if (part.id !== 'strap') body.union(bounds)
    const diff = Math.max(...actual.map((value, i) => Math.abs(value - part.size[i])))
    errors.push(diff)
    expect.soft(diff, part.id + ' ' + actual.join(',')).toBeLessThanOrEqual(2)
  }
  const size = body.getSize(new Vector3()).toArray()
  console.info('본체(mm)', size, '부품 최대 오차(mm)', Math.max(...errors))
  size.forEach((value, i) => expect.soft(Math.abs(value - [202, 84, 83][i])).toBeLessThanOrEqual(2))
})

it('분해 거리의 절반과 끝을 거쳐 원래 위치에 정확히 돌아온다', () => {
  for (const t of [0.5, 1, 0]) {
    model.setView('exploded', t)
    for (const { part, group } of model.parts) {
      expect(group.position.toArray()).toEqual(part.assembled.map((x, i) => x + (part.exploded[i] - x) * t))
    }
  }
  model.setView('exterior')
  for (const { part, group } of model.parts) expect(group.position.toArray()).toEqual(part.assembled)
})

it('단면에서 걷어 낸 천을 건너뛰고 드라이버를 선택하고 강조를 해제한다', () => {
  const ray = new Raycaster(new Vector3(58, 4, 200), new Vector3(0, 0, -1))
  expect(model.pick(ray)).toBe('front')
  model.setView('section')
  expect(model.select(model.pick(ray))?.id).toBe('driverR')
  const colors = model.parts.find(p => p.part.id === model.selected)!.colors
  for (const [material, initial] of colors) expect(material.emissive.equals(initial)).toBe(false)
  model.select(null)
  for (const [material, initial] of colors) expect(material.emissive.equals(initial)).toBe(true)
  model.setView('exterior')
})

it('앞뒤 천이 공유한 질감과 기하를 한 번만 해제한다', () => {
  const second = createSpeakerModel()
  const fabric = second.parts[0].group.children[0] as Mesh
  let released = 0
  fabric.geometry.addEventListener('dispose', () => released++)
  const material = second.parts[0].colors.keys().next().value!
  material.map!.addEventListener('dispose', () => released++)
  material.normalMap!.addEventListener('dispose', () => released++)
  second.dispose()
  second.dispose()
  expect(released).toBe(3)
})

it('구부린 책 표식과 점은 앞면과 옆면을 잃지 않고 천 앞에서 선택된다', () => {
  model.setView('exterior')
  const logo = model.parts.find(({ part }) => part.id === 'logo')!.group
  for (const shape of logo.children as Mesh[]) {
    expect(shape.geometry.groups.map(g => g.materialIndex)).toEqual([0, 1])
    expect(shape.geometry.groups.every(g => g.count > 0)).toBe(true)
  }
  for (const [x, y] of [[0, 12], [20.5, 4]]) {
    expect(model.pick(new Raycaster(new Vector3(x, y, 200), new Vector3(0, 0, -1)))).toBe('logo')
  }
})

import { Box3, BufferGeometry, Mesh, MeshStandardMaterial, Raycaster, Vector3 } from 'three'
import { afterAll, expect, it } from 'vitest'
import { createSpeakerModel } from './model'
import type { SpeakerPartId, XYZ } from './parts'

const model = createSpeakerModel()
afterAll(() => model.dispose())

const find = (id: SpeakerPartId) => model.parts.find(({ part }) => part.id === id)!

// 삼각형 하나를 꼭짓점 9개 값과 축별 최솟값·최댓값 6개, 모두 15개 숫자로 저장한다. 위치는 부품 기준이다.
const cache = new Map<SpeakerPartId, Float64Array[]>()
function triangles(id: SpeakerPartId) {
  const known = cache.get(id)
  if (known) return known
  const list: Float64Array[] = []
  const { group } = find(id), p = new Vector3()
  const seen = new Set<BufferGeometry>()
  for (const child of group.children as Mesh<BufferGeometry, MeshStandardMaterial>[]) {
    // 인쇄 필름은 두께가 없는 그림이라 빼고, 천의 안팎처럼 같은 기하는 한 번만 센다.
    if (child.material.transparent || seen.has(child.geometry)) continue
    seen.add(child.geometry)
    const position = child.geometry.getAttribute('position'), index = child.geometry.index!
    for (let i = 0; i < index.count; i += 3) {
      const t = new Float64Array(15)
      for (let k = 0; k < 3; k++) {
        p.fromBufferAttribute(position, index.getX(i + k)).applyMatrix4(child.matrixWorld).sub(group.position)
        t[k * 3] = p.x
        t[k * 3 + 1] = p.y
        t[k * 3 + 2] = p.z
      }
      for (let axis = 0; axis < 3; axis++) {
        t[9 + axis] = Math.min(t[axis], t[axis + 3], t[axis + 6])
        t[12 + axis] = Math.max(t[axis], t[axis + 3], t[axis + 6])
      }
      list.push(t)
    }
  }
  cache.set(id, list)
  return list
}

// 두 부품이 함께 차지하는 상자에 걸친 삼각형만 고른다. 원래 목록은 바꾸지 않는다.
function nearby(id: SpeakerPartId, area: Box3, at: Vector3) {
  const shift = at.toArray(), min = area.min.toArray(), max = area.max.toArray()
  return triangles(id)
    .filter(t => [0, 1, 2].every(k => t[9 + k] + shift[k] <= max[k] && t[12 + k] + shift[k] >= min[k]))
    .map(t => t.map((value, i) => value + shift[i % 3]))
}

// 삼각형이 걸친 4mm 칸의 이름을 모두 구한다. 같은 칸에 있는 삼각형끼리만 비교하면 된다.
function cells(t: Float64Array, area: Box3) {
  const [x0, y0, z0, x1, y1, z1] = [0, 1, 2, 3, 4, 5].map(k => {
    const axis = 'xyz'[k % 3] as 'x' | 'y' | 'z'
    return Math.floor(Math.min(area.max[axis], Math.max(area.min[axis], t[9 + k])) / 4)
  })
  const list: number[] = []
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
    list.push(((x + 500) * 1000 + y + 500) * 1000 + z + 500)
  }
  return list
}

// 삼각형 b의 한 변이 삼각형 a를 뚫는지 본다.
function pierces(a: Float64Array, b: Float64Array) {
  const ax = a[3] - a[0], ay = a[4] - a[1], az = a[5] - a[2], bx = a[6] - a[0], by = a[7] - a[1], bz = a[8] - a[2]
  for (let i = 0; i < 9; i += 3) {
    const j = (i + 3) % 9
    const dx = b[j] - b[i], dy = b[j + 1] - b[i + 1], dz = b[j + 2] - b[i + 2]
    const hx = dy * bz - dz * by, hy = dz * bx - dx * bz, hz = dx * by - dy * bx
    const det = ax * hx + ay * hy + az * hz
    if (Math.abs(det) < 1e-9) continue
    const sx = b[i] - a[0], sy = b[i + 1] - a[1], sz = b[i + 2] - a[2]
    const u = (sx * hx + sy * hy + sz * hz) / det
    if (u < 0 || u > 1) continue
    const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax
    const v = (dx * qx + dy * qy + dz * qz) / det, t = (bx * qx + by * qy + bz * qz) / det
    if (v >= 0 && u + v <= 1 && t >= 0 && t <= 1) return true
  }
  return false
}

const boxes = new Map<SpeakerPartId, Box3>()
function box(id: SpeakerPartId) {
  const { group } = find(id)
  if (!boxes.has(id)) boxes.set(id, new Box3().setFromObject(group, true).translate(group.position.clone().negate()))
  return boxes.get(id)!.clone().translate(group.position)
}

// 두 부품의 겉면이 서로 뚫고 지나가면 그 위치를 돌려준다.
function collision(one: SpeakerPartId, two: SpeakerPartId, shift = new Vector3()) {
  const area = box(one).translate(shift).intersect(box(two))
  if (area.isEmpty()) return null
  const first = nearby(one, area, find(one).group.position.clone().add(shift))
  const second = nearby(two, area, find(two).group.position)
  const grid = new Map<number, Float64Array[]>()
  for (const t of second) {
    for (const cell of cells(t, area)) {
      const list = grid.get(cell)
      if (list) list.push(t)
      else grid.set(cell, [t])
    }
  }
  for (const t of first) for (const cell of cells(t, area)) {
    for (const o of grid.get(cell) ?? []) {
      if (o[9] > t[12] || o[12] < t[9] || o[10] > t[13] || o[13] < t[10] || o[11] > t[14] || o[14] < t[11]) continue
      if (pierces(t, o) || pierces(o, t)) return [...t.slice(0, 3)].map(n => Number(n.toFixed(2)))
    }
  }
  return null
}

function collisions() {
  const found: string[] = []
  model.parts.forEach(({ part: a }, i) => model.parts.slice(i + 1).forEach(({ part: b }) => {
    const at = collision(a.id, b.id)
    if (at) found.push(a.id + '-' + b.id + ' @ ' + at.join(','))
  }))
  return found
}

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
    expect.soft(diff, part.id + ' ' + actual.map(n => n.toFixed(2)).join(',')).toBeLessThanOrEqual(2)
  }
  const size = body.getSize(new Vector3()).toArray()
  console.info('본체(mm)', size, '부품 최대 오차(mm)', Math.max(...errors))
  size.forEach((value, i) => expect.soft(Math.abs(value - [202, 84, 83][i]), String(value)).toBeLessThanOrEqual(2))
})

it('조립했을 때 부품의 겉면끼리 뚫고 지나가지 않는다', () => {
  model.setView('exterior')
  // 표시등의 빛 심지만 천의 올 사이로 일부러 나온다.
  expect(collisions().filter(name => !name.startsWith('front-display'))).toEqual([])
}, 30_000)

it('완전히 분해했을 때도 부품끼리 부딪치지 않는다', () => {
  model.setView('exploded')
  const found = collisions()
  model.setView('exterior')
  expect(found).toEqual([])
}, 30_000)

it('기판, 마이크, 전지, 단자, 배선이 받침이나 커넥터에 1mm 안으로 닿아 있다', () => {
  // [부품, 받치는 부품, 받침 쪽 방향]. 그 방향으로 1mm만 밀면 닿아야 떠 있지 않은 것이다.
  const supports: [SpeakerPartId, SpeakerPartId, XYZ][] = [
    ['board', 'frame', [0, 0, -1]], ['microphone', 'frame', [0, 1, 0]], ['battery', 'frame', [0, -1, 0]],
    ['usb', 'frame', [0, -1, 0]], ['protection', 'battery', [0, 0, -1]], ['harness', 'board', [0, 0, -1]],
    ['harness', 'protection', [0, 0, -1]], ['harness', 'driverL', [-1, 0, 0]], ['harness', 'driverR', [1, 0, 0]],
    ['driverL', 'chamberL', [0, 0, -1]], ['driverR', 'chamberR', [0, 0, -1]], ['dampingL', 'chamberL', [0, -1, 0]],
    ['controls', 'back', [0, -1, 0]], ['strap', 'capL', [0, 0, 1]], ['ringL', 'radiatorL', [0.4, 0, 0]],
  ]
  for (const [part, base, shift] of supports) {
    expect.soft(collision(part, base, new Vector3(...shift)), part + ' → ' + base).not.toBeNull()
  }
}, 30_000)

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
  for (const [material, initial] of find('driverR').colors) expect(material.emissive.equals(initial)).toBe(false)
  // 기하를 함께 쓰는 왼쪽 드라이버의 재질은 바뀌지 않는다.
  for (const [material, initial] of find('driverL').colors) expect(material.emissive.equals(initial)).toBe(true)
  model.select(null)
  for (const [material, initial] of find('driverR').colors) expect(material.emissive.equals(initial)).toBe(true)
  model.setView('exterior')
})

it('좌우 부품은 기하를, 앞뒤 천은 질감을 함께 쓰고 한 번씩만 해제한다', () => {
  const second = createSpeakerModel()
  const mesh = (id: SpeakerPartId) => second.parts.find(({ part }) => part.id === id)!.group.children[0] as
    Mesh<BufferGeometry, MeshStandardMaterial>
  expect(mesh('driverL').geometry).toBe(mesh('driverR').geometry)
  expect(mesh('front').material.map).toBe(mesh('back').material.map)
  let released = 0
  mesh('driverL').geometry.addEventListener('dispose', () => released++)
  mesh('front').material.map!.addEventListener('dispose', () => released++)
  mesh('front').material.normalMap!.addEventListener('dispose', () => released++)
  second.dispose()
  second.dispose()
  expect(released).toBe(3)
})

it('구부린 책 표식은 은색 앞면과 붉은 옆면을 갖고 천 앞에서 선택된다', () => {
  model.setView('exterior')
  expect(find('logo').group.children).toHaveLength(2)
  for (const [x, y] of [[0, 12], [20.5, 4]]) {
    expect(model.pick(new Raycaster(new Vector3(x, y, 200), new Vector3(0, 0, -1)))).toBe('logo')
  }
})

it('조립한 외형에서는 보일 수 없는 부품만 빼고, 단면과 분해에서는 모두 그린다', () => {
  const seen = (id: SpeakerPartId) => find(id).group.visible
  model.setView('exterior')
  expect(model.conceal(0)).toBe(true)
  expect(['board', 'radiatorL', 'ringR', 'front', 'capL', 'usb'].map(id => seen(id as SpeakerPartId)))
    .toEqual([false, false, false, true, true, true])
  model.conceal(-300)
  expect([seen('radiatorL'), seen('radiatorR')]).toEqual([true, false])
  model.setView('section')
  model.conceal(0)
  expect([seen('board'), seen('radiatorL'), seen('front')]).toEqual([true, true, false])
  model.setView('exploded')
  model.conceal(0)
  expect(model.parts.every(({ group }) => group.visible)).toBe(true)
  model.setView('exterior')
})

it('재질별로 합쳐 메시 수와 삼각형 수를 정한 한도 안에 둔다', () => {
  const count = (id: SpeakerPartId) => (find(id).group.children as Mesh[]).reduce((n, m) => n + m.geometry.index!.count / 3, 0)
  const meshes = model.parts.reduce((sum, { group }) => sum + group.children.length, 0)
  const faces = Object.fromEntries(model.parts.map(({ part }) => [part.id, count(part.id)]))
  const total = Object.values(faces).reduce((a, b) => a + b, 0)
  console.info('메시', meshes, '삼각형', total, faces)
  expect(meshes).toBeLessThanOrEqual(120)
  expect(total).toBeLessThanOrEqual(300_000)
})

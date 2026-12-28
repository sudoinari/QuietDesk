import * as T from 'three'
import { block, cord, disc, finish, mesh, panel, plate, rim, surface } from './geometry'
import type { XYZ } from './parts'

const pi = Math.PI
const pcb = 0x10282e
const nickel = 0xbdc6cd

// 인쇄만 2D로 그린다. 실물 규격이나 실제 칩 이름을 넣지 않는다.
function print(g: T.Group, label: string, width: number, at: XYZ, curved = false) {
  if (typeof document === 'undefined') return
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.font = 'bold 66px sans-serif'
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.fillText(label, 256, 73, 500)
  const paint = finish(0xffffff)
  paint.map = new T.CanvasTexture(canvas)
  paint.map.colorSpace = T.SRGBColorSpace
  paint.alphaTest = 0.32
  const geometry = curved ? surface(1, 16, (u, v) => {
    const a = (v - 0.5) * 0.55 + 0.83
    return [(u - 0.5) * width, 8.36 * Math.sin(a), 8.36 * Math.cos(a)]
  }) : new T.PlaneGeometry(width, width * 96 / 512)
  mesh(g, geometry, paint, at)
}

function socket(g: T.Group, at: XYZ) {
  const [x, y, z] = at
  block(g, finish(0xe7e2dc), [6, 3.6, 2.4], at, 0.42)
  const contact = finish(0x262a31, 0.35)
  for (const dx of [-1.25, 1.25]) block(g, contact, [1.5, 1.9, 0.45], [x + dx, y, z + 1.15], 0.18)
}

// 칩의 네 변에 구부러진 다리와 납땜 자리를 따로 만든다.
function chip(g: T.Group, x: number, y: number, size: number, label: string) {
  block(g, finish(0x151820, 0.08), [size, size, 1.7], [x, y, 1.15], 0.34)
  const tin = finish(nickel, 0.78, 0.38)
  for (let side = 0; side < 4; side++) {
    const pins = new T.Group()
    pins.position.set(x, y, 0)
    pins.rotation.z = side * pi / 2
    g.add(pins)
    for (let i = 1; i < size; i++) {
      const dx = i - size / 2
      block(pins, tin, [0.48, 1.7, 0.35], [dx, size / 2 + 0.6, 0.88]).rotation.x = -0.57
      block(pins, tin, [0.56, 0.89, 0.18], [dx, size / 2 + 1.45, 0.16])
    }
  }
  disc(g, tin, 0.31, 0.12, [x - size * 0.36, y + size * 0.36, 2])
  print(g, label, size * 0.93, [x, y, 2.05])
}

export function board(g: T.Group, [width, height]: XYZ) {
  const green = finish(pcb, 0.24), gold = finish(0xd7ab61, 0.69)
  const trace = finish(0x61a092, 0.54), metal = finish(nickel, 0.76, 0.31)
  plate(g, green, panel(width - 0.4, height - 0.4, 2.2), 1.32, [0, 0, -1.52])
  // 기판 배선이 꺾이는 곳에 납땜 점을 찍는다.
  for (let i = 0; i < 12; i++) {
    const y = -12.5 + i * 2.23
    const h = i % 2 ? 3 : -3
    const x = -22 + i * 3.4
    cord(g, trace, [[-25, y, 0], [x - 1, y, 0], [x + 1, y + h, 0], [24, y + h, 0]], 0.093)
    disc(g, gold, 0.39, 0.2, [x, y + h / 2, 0])
  }
  for (const x of [-26.6, 26.6]) {
    for (const y of [-13.6, 13.6]) {
      disc(g, gold, 1.55, 0.46, [x, y, 0.19])
      disc(g, finish(0x070c11), 0.94, 0.26, [x, y, 0.39])
    }
  }
  chip(g, -10, 3, 12, 'QDS • D7')
  chip(g, 13, -8, 7, 'QDS • A3')
  block(g, metal, [9, 11, 3], [-22, 6, 1.62], 0.62)
  print(g, 'QDS • R2', 8, [-22, 6, 3.18])
  const sink = finish(0x82909e, 0.76, 0.37)
  block(g, sink, [16, 12, 1.1], [14, 6.7, 0.65], 0.22)
  for (let x = 7; x <= 21; x += 1.55) block(g, sink, [0.73, 11.6, 5.1], [x, 6.7, 3.47], 0.17)
  for (const y of [1.5, 7.4]) {
    disc(g, finish(0x1c5965, 0.32), 2.43, 5.7, [2.3, y, 2.85])
    disc(g, metal, 2.31, 0.4, [2.3, y, 5.72])
    block(g, green, [3.3, 0.22, 0.18], [2.3, y, 5.89])
  }
  for (let i = 0; i < 18; i++) {
    const x = -21 + (i % 9) * 2.65, y = -9.55 - Math.floor(i / 9) * 3.3
    block(g, metal, [1.28, 2.25, 0.56], [x, y, 0.32])
    block(g, i % 3 ? green : gold, [1.29, 1.31, 0.68], [x, y, 0.35])
  }
  socket(g, [7, -13.35, 1.25])
  socket(g, [24.6, -4, 1.25])
  socket(g, [-25, -4, 1.25])
}

export function battery(g: T.Group, [width, diameter]: XYZ) {
  const film = finish(0x196274, 0.26, 0.31), metal = finish(nickel, 0.8, 0.29)
  for (const z of [-9, 9]) {
    disc(g, film, diameter / 2 - 0.25, width - 3, [0, 0, z]).rotation.y = pi / 2
    for (const s of [-1, 1]) {
      disc(g, metal, 7.5, 1, [s * 25.55, 0, z]).rotation.y = pi / 2
      rim(g, film, 7.8, 0.51, [s * 25.5, 0, z]).rotation.y = pi / 2
      rim(g, metal, 8.18, 0.2, [s * 21.8, 0, z]).rotation.y = pi / 2
      disc(g, metal, 3.3, 0.66, [s * 26.1, 0, z]).rotation.y = pi / 2
    }
    print(g, '−   QD CELL   +', 41, [0, 0, z], true)
  }
  for (const s of [-1, 1]) {
    block(g, metal, [0.6, 4.6, 22], [s * 26.63, 0, 0], 0.29)
    for (const z of [-9, 9]) disc(g, finish(0x7e8795), 0.72, 0.28, [s * 27, 0, z]).rotation.y = pi / 2
  }
}

export function protection(g: T.Group, [width, height]: XYZ) {
  block(g, finish(pcb), [width, height, 1.3], [0, 0, -0.68], 0.55)
  for (const x of [-21, 21]) rim(g, finish(nickel, 0.7), 1.24, 0.39, [x, 0, 0])
  for (const x of [-15, -7, 1]) chip(g, x, 0, 4, 'QDP')
  socket(g, [19, 0, 1.6])
  block(g, finish(0x222833), [7, 4, 3.4], [9, 0, 1.7], 0.34)
}

export function usb(g: T.Group) {
  const shell = panel(11, 4.7, 2.3)
  const hole = panel(9.6, 3.5, 1.7)
  shell.holes.push(hole)
  plate(g, finish(nickel, 0.75, 0.25), shell, 8, [0, 0, -6.3], 0.1)
  const black = finish(0x111419)
  block(g, black, [13, 6.8, 3.6], [0, 0, 2.7], 1.5)
  block(g, black, [7.4, 0.86, 6.8], [0, 0, -2.6], 0.38)
  block(g, finish(pcb), [16, 1.1, 6], [0, -2.63, 3.5], 0.34)
}

// 경로의 진행 방향을 기준으로 두 전선을 반 바퀴씩 엇갈리게 감는다.
export function harness(g: T.Group) {
  const start = new T.Vector3(0, 0.65, -2.5), end = new T.Vector3(12, -14, 8.4)
  const curve = new T.CubicBezierCurve3(start, new T.Vector3(0, 0.5, 7), new T.Vector3(12, -9, 15), end)
  const axes = curve.computeFrenetFrames(96, false)
  for (const sign of [-1, 1]) {
    const points: XYZ[] = []
    for (let i = 0; i <= 96; i++) {
      const a = i * pi / 12
      const p = curve.getPointAt(i / 96)
      p.addScaledVector(axes.normals[i], sign * Math.cos(a) * 0.71)
      p.addScaledVector(axes.binormals[i], sign * Math.sin(a) * 0.71)
      points.push([p.x, p.y, p.z])
    }
    cord(g, finish(sign > 0 ? 0xdd3028 : 0x23242a), points, 0.66)
  }
  for (const p of [start, end]) block(g, finish(0xe4dfd2), [4, 2.7, 2.7], [p.x, p.y, p.z], 0.3)
}

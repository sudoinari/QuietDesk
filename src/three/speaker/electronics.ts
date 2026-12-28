import * as T from 'three'
import { block, cord, disc, finish, mesh, panel, plate, rim, surface } from './geometry'
import type { XYZ } from './parts'

const pi = Math.PI
const pcb = 0x10282e
const nickel = 0xb4bdc6

// 캔버스에 그린 그림을 투명한 필름처럼 붙인다. Node 검사에서는 캔버스가 없어 건너뛴다.
function film(name: string, width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  draw(ctx)
  const paint = finish(0xffffff, 0, 0.7)
  paint.map = new T.CanvasTexture(canvas)
  paint.map.name = name
  paint.map.colorSpace = T.SRGBColorSpace
  paint.map.anisotropy = 8
  paint.transparent = true
  paint.depthWrite = false
  paint.side = T.FrontSide
  // 바탕과 거의 같은 높이에 있으므로 깊이를 조금 앞당겨 깜박임을 막는다.
  paint.polygonOffset = true
  paint.polygonOffsetFactor = paint.polygonOffsetUnits = -2
  return paint
}

// 첫 줄은 크게, 나머지는 작게 쓴다. 실물 규격이나 실제 칩 이름을 넣지 않는다.
function print(g: T.Group, lines: string[], width: number, at: XYZ, curved = false) {
  const height = lines.length > 1 ? 122 + (lines.length - 1) * 58 : 110
  const paint = film(lines.join(), 512, height, ctx => {
    ctx.fillStyle = '#eef3f5'
    ctx.textAlign = 'center'
    lines.forEach((line, i) => {
      ctx.font = (i ? '600 46px' : 'bold 84px') + ' Arial, sans-serif'
      ctx.fillText(line, 256, i ? 104 + i * 58 : 84, 500)
    })
  })
  if (!paint) return
  const tall = width * height / 512
  const geometry = curved ? surface(1, 16, (u, v) => {
    const a = (v - 0.5) * tall / 8.32 + 0.83
    return [(u - 0.5) * width, 8.32 * Math.sin(a), 8.32 * Math.cos(a)]
  }) : new T.PlaneGeometry(width, tall)
  mesh(g, geometry, paint, at)
}

function socket(g: T.Group, at: XYZ) {
  const [x, y, z] = at
  block(g, finish(0xd9d5cc, 0, 0.6), [6, 3.6, 2.4], at, 0.42)
  const contact = finish(0x262a31, 0.35)
  for (const dx of [-1.25, 1.25]) block(g, contact, [1.5, 1.9, 0.2], [x + dx, y, z + 1.15])
}

// 칩의 네 변에 구부러진 다리와 납땜 자리를 따로 만든다.
function chip(g: T.Group, x: number, y: number, size: number, lines: string[]) {
  block(g, finish(0x171a21, 0, 0.55), [size, size, 1.7], [x, y, 1.15], 0.3)
  const tin = finish(nickel, 0.75, 0.42)
  for (let side = 0; side < 4; side++) {
    const pins = new T.Group()
    pins.position.set(x, y, 0)
    pins.rotation.z = side * pi / 2
    g.add(pins)
    for (let i = 1; i < size; i++) {
      const dx = i - size / 2
      block(pins, tin, [0.48, 1.7, 0.3], [dx, size / 2 + 0.6, 0.75]).rotation.x = -0.57
      block(pins, tin, [0.56, 0.89, 0.18], [dx, size / 2 + 1.45, 0.16])
    }
  }
  disc(g, tin, size * 0.035, 0.1, [x - size * 0.38, y + size * 0.38, 2])
  print(g, lines, size * 0.82, [x, y - size * 0.03, 2.03])
}

// 기판 앞면의 배선, 납땜 점, 흰 글자를 한 장에 그린다. 1mm를 18픽셀로 그린다.
function boardPrint(g: T.Group, width: number, height: number) {
  const s = 18
  const paint = film('board', width * s, height * s, ctx => {
    ctx.scale(s, -s)
    ctx.translate(width / 2, -height / 2)
    const route = (points: [number, number][], line: number, color: string) => {
      ctx.strokeStyle = color
      ctx.lineWidth = line
      ctx.lineJoin = ctx.lineCap = 'round'
      ctx.beginPath()
      points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
      ctx.stroke()
    }
    const via = (x: number, y: number) => {
      ctx.fillStyle = '#c99f58'
      ctx.beginPath()
      ctx.arc(x, y, 0.42, 0, pi * 2)
      ctx.fill()
      ctx.fillStyle = '#0a1a1e'
      ctx.beginPath()
      ctx.arc(x, y, 0.18, 0, pi * 2)
      ctx.fill()
    }
    // 큰 칩의 다리에서 나와 45도로 꺾이는 신호선
    for (let i = 0; i < 11; i++) {
      const x = -15 + i, spread = (i - 5) * 0.5
      route([[x, 10.6], [x, 11.4], [x + spread, 12.4 + (i % 3) * 0.7], [x + spread, 14.6]], 0.2, '#3c8175')
      route([[x, -4.8], [x, -6 - (i % 2) * 0.6], [x + spread, -7.2 - (i % 2) * 0.6], [x + spread, -8.6]], 0.2, '#3c8175')
      if (i % 2) via(x + spread, 14.6)
    }
    // 큰 칩의 오른쪽 신호는 콘덴서 아래를 돌아 방열판 밑으로 들어간다.
    for (let i = 0; i < 4; i++) {
      const y = -2.9 - i * 0.5, x = -0.6 - i * 0.4
      route([[-2.1, 0.5 - i * 0.9], [x, 0.5 - i * 0.9], [x, y + 0.5], [x + 0.5, y], [6.4 + i * 0.5, y], [7 + i * 0.5, y + 0.6], [7 + i * 0.5, 2]], 0.2, '#3c8175')
    }
    // 전원과 스피커 출력은 넓은 선이다.
    route([[18.4, -8], [21.5, -8], [21.5, -12]], 1.1, '#2d695f')
    route([[18.4, -6.5], [22, -5]], 1.1, '#2d695f')
    route([[-22, -4], [-20, -6.8], [4, -6.8], [7.8, -8]], 0.7, '#2d695f')
    route([[-28, 15], [28, 15], [28, -15], [-28, -15], [-28, 15]], 0.12, '#6f8f8c')
    for (let x = -19; x <= 19; x += 3.8) if (x < 14) via(x, -14.4)
    for (const [x, y] of [[4.8, 11.4], [5, 14], [25.4, 10.4], [25.4, 7.8], [25.4, 5.2], [25.4, 2.6], [-19, -7.9]]) via(x, y)
    ctx.scale(1, -1)
    ctx.fillStyle = '#d5e0de'
    ctx.font = 'bold 1.5px Arial, sans-serif'
    ctx.fillText('QUIETDESK DSP', 8.6, -13.4)
    ctx.font = '1.2px Arial, sans-serif'
    ctx.fillText('SPK L', -27.6, 7.4)
    ctx.fillText('SPK R', 23.4, 7.4)
    ctx.fillText('BAT', 25.2, 11.2)
  })
  if (paint) mesh(g, new T.PlaneGeometry(width, height), paint, [0, 0, 0.02])
}

export function board(g: T.Group, [width, height]: XYZ) {
  const green = finish(pcb, 0.1, 0.5), gold = finish(0xcfa35a, 0.7, 0.42)
  const metal = finish(nickel, 0.72, 0.4), dark = finish(0x20252c, 0.1, 0.6)
  plate(g, green, panel(width - 0.4, height - 0.4, 2.2), 1.3, [0, 0, -1.5])
  boardPrint(g, width - 1.6, height - 1.4)
  for (const x of [-26.6, 26.6]) {
    for (const y of [-13.6, 13.6]) {
      disc(g, gold, 1.55, 0.3, [x, y, 0.1])
      disc(g, metal, 1.15, 0.5, [x, y, 0.35])
      block(g, dark, [1.5, 0.34, 0.12], [x, y, 0.6]).rotation.z = pi / 4
    }
  }
  chip(g, -10, 3, 12, ['QDS-D7', 'AUDIO CORE', 'CONCEPT'])
  chip(g, 13, -8, 7, ['QDS-A3', 'AMP'])
  block(g, metal, [8.6, 11, 3], [-23, 6, 1.62], 0.5)
  print(g, ['QDS-R2', 'WIRELESS'], 7.4, [-23, 6, 3.15])
  const sink = finish(0x7c8996, 0.7, 0.45)
  block(g, sink, [16, 12, 1.1], [14, 6.7, 0.65], 0.22)
  for (let x = 6.6; x <= 21.6; x += 1.5) block(g, sink, [0.7, 11.6, 5], [x, 6.7, 3.6], 0.15)
  for (const y of [1.5, 7.4]) {
    disc(g, finish(0x1c5965, 0.2, 0.5), 2.43, 5.5, [2.3, y, 2.85])
    disc(g, metal, 2.2, 0.3, [2.3, y, 5.7])
    for (const angle of [0, pi / 2]) block(g, dark, [2.8, 0.2, 0.1], [2.3, y, 5.87]).rotation.z = angle
  }
  block(g, dark, [5.6, 5.6, 2.8], [4.4, -10.2, 1.45], 0.5)
  print(g, ['4R7'], 4.6, [4.4, -10.2, 2.88])
  for (let i = 0; i < 18; i++) {
    const x = -21 + (i % 9) * 2.6, y = -9.55 - Math.floor(i / 9) * 3.1
    block(g, metal, [1.28, 2.25, 0.56], [x, y, 0.32])
    block(g, i % 3 ? dark : gold, [1.32, 1.31, 0.68], [x, y, 0.36])
  }
  socket(g, [21.5, -13.35, 1.25])
  socket(g, [24.8, -4, 1.25])
  socket(g, [-24.8, -4, 1.25])
}

export function battery(g: T.Group, [width, diameter]: XYZ) {
  const wrap = finish(0x1c6577, 0.1, 0.42), band = finish(0x7fc4c9, 0.1, 0.45)
  const metal = finish(nickel, 0.72, 0.4), weld = finish(0x7e8795, 0.5)
  for (const z of [-9, 9]) {
    disc(g, wrap, diameter / 2 - 0.25, width - 3, [0, 0, z]).rotation.y = pi / 2
    disc(g, band, diameter / 2 - 0.21, 3.6, [23, 0, z]).rotation.y = pi / 2
    for (const s of [-1, 1]) {
      disc(g, metal, 7.3, 0.7, [s * 25.7, 0, z]).rotation.y = pi / 2
      rim(g, wrap, 7.75, 0.5, [s * 25.45, 0, z]).rotation.y = pi / 2
      disc(g, metal, 3.3, 0.5, [s * 26.2, 0, z]).rotation.y = pi / 2
    }
    print(g, ['−  QD CELL  +', 'JUNGSAN STUDY · CONCEPT'], 25, [-9, 0, z], true)
  }
  for (const s of [-1, 1]) {
    block(g, metal, [0.5, 4.6, 22], [s * 26.68, 0, 0], 0.2)
    for (const z of [-9, 9]) for (const y of [-1.1, 1.1]) disc(g, weld, 0.55, 0.16, [s * 26.95, y, z]).rotation.y = pi / 2
  }
}

export function protection(g: T.Group, [, height]: XYZ) {
  const metal = finish(nickel, 0.72, 0.4), dark = finish(0x222833, 0.1, 0.6)
  block(g, finish(pcb, 0.1, 0.5), [48, height, 1.3], [0, 0, -0.68], 0.55)
  for (const x of [-22.4, 22.4]) rim(g, metal, 1, 0.3, [x, 2.2, 0])
  for (const x of [-15, -7, 1]) chip(g, x, 0, 4, ['QDP'])
  socket(g, [18, 0, 1.25])
  block(g, dark, [6, 4, 2.6], [9.4, 0, 1.3], 0.34)
  print(g, ['R010'], 4.8, [9.4, 0, 2.62])
  for (const s of [-1, 1]) {
    // 전지에 붙이는 완충 패드와, 전지 끝판으로 이어지는 니켈 띠
    block(g, dark, [5, 3.6, 1.25], [s * 10, 0, -2])
    block(g, metal, [4.6, 3.4, 0.3], [s * 25.2, -0.6, -0.68], 0.1)
    block(g, metal, [0.3, 3.4, 9.6], [s * 27.35, -0.6, -5.3], 0.1)
  }
}

export function usb(g: T.Group) {
  const metal = finish(nickel, 0.75, 0.35), black = finish(0x14171c, 0, 0.6)
  const shell = panel(11, 4.7, 2.3)
  shell.holes.push(panel(9.6, 3.5, 1.7))
  plate(g, metal, shell, 7.6, [0, 0, -5.9], 0.1)
  block(g, black, [13, 6.1, 3.6], [0, 0, 2.7], 1.2)
  block(g, black, [7.4, 0.86, 6.4], [0, 0, -2.4], 0.38)
  const contact = finish(0xcfa35a, 0.7, 0.42)
  for (let i = -3; i <= 3; i++) for (const y of [-0.46, 0.46]) block(g, contact, [0.4, 0.1, 4], [i * 0.9, y, -3], 0)
  block(g, finish(pcb, 0.1, 0.5), [16, 1.1, 6], [0, -2.6, 3.5], 0.34)
}

// 붉은 선과 검은 선을 반 바퀴씩 엇갈리게 감는다. 두 끝은 항상 커넥터 안에서 끝난다.
export function harness(g: T.Group) {
  const red = finish(0xc9302c, 0, 0.5), black = finish(0x23262d, 0, 0.5)
  const plug = finish(0xe0dbd0, 0, 0.6), copper = finish(0xd98a48, 0.75, 0.36)
  const at = (x: number, y: number, z: number) => new T.Vector3(x, y, z).sub(g.position)
  const housing = (p: T.Vector3) => block(g, plug, [5, 2.9, 2.6], [p.x, p.y, p.z], 0.3)

  // 기판과 보호 회로를 잇는 전원선. 좌표는 조립한 본체를 기준으로 적는다.
  const top = at(21.5, -3.35, 14.05), bottom = at(18, -18, 24.95)
  housing(top)
  housing(bottom)
  const curve = new T.CubicBezierCurve3(top.clone().add(new T.Vector3(0, 0, 1)), at(21.5, -3.4, 23),
    at(18, -15.5, 34.5), bottom.clone().add(new T.Vector3(0, 0, 1)))
  const axes = curve.computeFrenetFrames(80, false)
  for (const sign of [-1, 1]) {
    const points: XYZ[] = []
    for (let i = 0; i <= 80; i++) {
      const a = i * pi / 10
      const p = curve.getPointAt(i / 80)
      p.addScaledVector(axes.normals[i], sign * Math.cos(a) * 0.7)
      p.addScaledVector(axes.binormals[i], sign * Math.sin(a) * 0.7)
      points.push([p.x, p.y, p.z])
    }
    cord(g, sign > 0 ? red : black, points, 0.64)
  }

  // 드라이버선은 칸막이 구멍을 지나 단자 두 개로 갈라진다.
  for (const side of [-1, 1]) {
    housing(at(side * 24.8, 6, 14.05))
    for (const sign of [-1, 1]) {
      const points: XYZ[] = []
      for (let i = 0; i <= 24; i++) {
        const f = i / 24, a = f * pi * 2
        const spread = 0.7 + 1.1 * T.MathUtils.smoothstep(f, 0.6, 1)
        const p = at(side * (26.8 + 8.4 * f), 6 - 2 * T.MathUtils.smoothstep(f, 0, 0.8) + sign * spread * Math.cos(a),
          14.05 - 1.05 * f + sign * spread * Math.sin(a))
        points.push([p.x, p.y, p.z])
      }
      cord(g, sign > 0 ? red : black, points, 0.6)
      const end = at(side * 35.7, 4 + sign * 1.8, 13)
      block(g, copper, [1.6, 1.1, 0.8], [end.x, end.y, end.z], 0.15)
    }
  }
}

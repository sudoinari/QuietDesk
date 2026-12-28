import * as T from 'three'
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js'
import { band, block, disc, finish, mesh, panel, pill, plate, rim, surface, turned } from './geometry'
import type { XYZ } from './parts'

const pi = Math.PI
const blue = 0x244668

// 한 올씩 반 칸 어긋나게 놓는다. 높이 차를 법선(빛이 반사되는 방향)으로 바꾼다.
export function weave() {
  const n = 512, threads = 8, cell = n / threads
  const colors = new Uint8Array(n * n * 4), normals = new Uint8Array(colors.length)
  const heights = new Float32Array(n * n)
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const row = Math.floor(y / cell), b = (y + 0.5) / cell - row - 0.5
      const along = (x + 0.5) / cell + row * 0.5 - b * 0.46, column = Math.floor(along)
      const a = along - column - 0.5
      const thread = Math.max(0, 1 - (a * 2.02) ** 2 - (b * 1.9) ** 2)
      const h = Math.sqrt(thread) * (0.95 + 0.05 * Math.cos(32 * a + 10 * b))
      heights[y * n + x] = h
      // 올마다 밝기를 조금씩 달리해 인쇄한 무늬처럼 보이지 않게 한다.
      const strand = 0.96 + 0.07 * Math.abs(Math.sin((((column % threads) + threads) % threads) * 12.9 + row * 78.2))
      const k = (0.16 + 0.84 * h ** 0.8) * strand
      colors.set([45 * k, 92 * k, 132 * k, 255], (y * n + x) * 4)
    }
  }
  const at = (x: number, y: number) => heights[((y + n) % n) * n + (x + n) % n]
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = at(x - 2, y) - at(x + 2, y), dy = at(x, y - 2) - at(x, y + 2), dz = 0.2
      const scale = 127 / Math.hypot(dx, dy, dz)
      normals.set([128 + dx * scale, 128 + dy * scale, 128 + dz * scale, 255], (y * n + x) * 4)
    }
  }
  function tile(data: Uint8Array, srgb: boolean) {
    const map = new T.DataTexture(data, n, n)
    if (srgb) map.colorSpace = T.SRGBColorSpace
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.repeat.set(11, 10)
    // 비스듬히 보이는 위·아래에서도 무늬가 줄로 뭉치지 않게 한다.
    map.anisotropy = 12
    map.generateMipmaps = true
    map.minFilter = T.LinearMipmapLinearFilter
    map.magFilter = T.LinearFilter
    map.needsUpdate = true
    return map
  }
  return { map: tile(colors, true), normalMap: tile(normals, false) }
}

export function cloth(g: T.Group, [width, height]: XYZ, maps: ReturnType<typeof weave>, back: boolean) {
  const fabric = Object.assign(finish(0xffffff, 0, 0.86), maps)
  const inside = finish(0x1a232d, 0, 0.95)
  fabric.side = T.FrontSide
  inside.side = T.BackSide
  const radius = height / 2
  // 뒷면은 반 바퀴 돌리므로 충전 단자(x=19)의 자리가 이 안에서는 x=-19다.
  const port = (u: number, v: number) => back &&
    Math.abs((u - 0.5) * width + 19) < 7 && Math.abs(radius * Math.sin((v - 0.5) * pi) + 5) < 3.9
  // 앞뒤 천의 모서리는 0.1mm쯤 띄워 서로 파고들지 않게 한다.
  const shell = surface(back ? 86 : 30, 80, (u, v) => {
    const a = (v - 0.5) * (pi - 0.002), r = radius - 0.45 * (2 * u - 1) ** 8
    return [(u - 0.5) * width, r * Math.sin(a), r * Math.cos(a)]
  }, { hole: port })
  mesh(g, shell, fabric)
  mesh(g, shell, inside)
  const edge = finish(0x102337, 0, 0.8)
  for (const sign of [-1, 1]) block(g, edge, [width - 2, 0.8, 0.7], [0, sign * (radius - 0.98), 0.4], 0.3)
  if (back) {
    const bezel = panel(18, 10.8, 4.9)
    bezel.holes.push(panel(12.8, 6.4, 3.1))
    plate(g, finish(blue, 0, 0.7), bezel, 1.5, [-19, -39.3 * 0.125, 39.3 * 0.992], 0.3).rotation.x = 0.125
    g.rotation.y = pi
  }
}

// 직물과 만나는 곳은 원에 가깝고 입구에 다가갈수록 두 발과 물결이 드러난다.
export function cap(g: T.Group) {
  const rubber = finish(blue, 0, 0.62)
  // (x, 반지름, 물결의 세기). 안쪽 턱은 라디에이터가 앉는 자리다.
  const profile = new T.CatmullRomCurve3([[0.2, 38.6, 0], [0.25, 39.75, 0], [1.1, 40.2, 0], [4, 40.45, 0.15],
    [9, 40.8, 0.55], [12.6, 41, 0.9], [14.4, 40.35, 1], [15, 39, 1], [14.6, 37.7, 1], [13.2, 36.7, 0.83],
    [10.5, 35.8, 0.4], [7.4, 35.2, 0], [6.5, 35.4, 0], [6.1, 36.4, 0], [3, 36.5, 0], [0.4, 36.7, 0]]
    .map(p => new T.Vector3(...p)), true, 'centripetal')
  mesh(g, surface(54, 112, (u, v) => {
    const { x, y: base, z: weight } = profile.getPoint(u % 1)
    const a = (v % 1) * pi * 2 - pi, y = Math.sin(a), z = Math.cos(a)
    const feet = y < 0 ? Math.exp(-(((Math.abs(z) - 0.39) / 0.19) ** 2)) : 0
    const wave = 0.56 * Math.cos(6 * a) - 0.6 * Math.cos(4 * a)
    const r = base + weight * (wave + 4.2 * feet)
    return [x - weight * (0.95 - Math.cos(5 * a + 0.6)), r * y, r * z]
  }, { loop: 'uv' }), rubber)
}

// 은색 앞면과 붉은 테두리는 같은 책 모양을 공유한다.
export function emblem(g: T.Group, small = false) {
  const book = new T.Shape()
  book.moveTo(-22.8, 10).lineTo(-18.4, 10).lineTo(-18.4, -4.7)
  book.bezierCurveTo(-11, -3.4, -4, -5.4, 0, -10)
  book.bezierCurveTo(4, -5.4, 11, -3.4, 18.4, -4.7)
  book.lineTo(18.4, 10).lineTo(22.8, 10).lineTo(22.8, -10.4)
  book.bezierCurveTo(13, -7.6, 5, -8.5, 0, -16.2)
  book.bezierCurveTo(-5, -8.5, -13, -7.6, -22.8, -10.4)
  book.closePath()
  const dot = new T.Shape()
  dot.absarc(0, 8.8, 4, 0, 2 * pi, false)
  const silver = finish(0xd3d7dc, 0.2, 0.48), red = finish(0xd8232f, 0, 0.55)
  for (const shape of [book, dot]) {
    let geometry: T.BufferGeometry = new T.ExtrudeGeometry(shape, {
      depth: 1.9, bevelSize: 0.28, bevelThickness: 0.25, bevelSegments: 4, curveSegments: 20,
    })
    // 직선의 중간에도 정점을 넣어 몸통에 파묻히지 않게 한다.
    if (!small) {
      geometry = new TessellateModifier(3, 10).modify(geometry)
      const pos = geometry.getAttribute('position')
      const normal = geometry.getAttribute('normal')
      // 삼각형을 잘게 나누면 재질 구간 정보가 사라진다. 휘기 전에 은색 면과 붉은 옆면을 다시 구분한다.
      let split = 0
      while (split < pos.count && Math.abs(pos.getZ(split) - pos.getZ(split + 1)) < 0.001 &&
        Math.abs(pos.getZ(split) - pos.getZ(split + 2)) < 0.001) split += 3
      geometry.addGroup(0, split, 0)
      geometry.addGroup(split, pos.count - split, 1)
      for (let i = 0; i < pos.count; i++) {
        const a = (pos.getY(i) + g.position.y) / 40
        // 천의 바깥 면(반지름 40mm) 바로 위에 놓는다.
        const r = 40.3 + pos.getZ(i)
        pos.setXYZ(i, pos.getX(i), r * Math.sin(a) - g.position.y, r * Math.cos(a))
        // 앞면 반사가 삼각형마다 끊기지 않게 정점의 법선도 같은 각도로 돌린다.
        const y = normal.getY(i) * 40 / r, z = normal.getZ(i)
        normal.setXYZ(i, normal.getX(i), y * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - y * Math.sin(a))
      }
      geometry.normalizeNormals()
    }
    const badge = mesh(g, geometry, [shape === book ? silver : red, red])
    if (small) {
      badge.scale.setScalar(0.48)
      badge.position.set(0, 1, 2.1)
    }
  }
}

export function display(g: T.Group, [width]: XYZ) {
  const light = finish(0xfffffa)
  light.emissive.set(0xd4e6f2)
  const angle = Math.asin(g.position.y / 40)
  const strip = block(g, finish(0x1b2a35), [width, 3.4, 1], [0, 0.8, 34], 0.4)
  strip.rotation.x = -angle
  // 판에서 천의 올 사이로 살짝 나온 빛 심지다.
  for (let i = -5; i <= 5; i++) {
    const dot = disc(g, light, 0.48, 1.6, [i * 2.55, 0.16, 35.43])
    dot.rotation.x = -angle
  }
}

export function radiator(g: T.Group) {
  const dark = finish(0x1b2027, 0.1, 0.6), roll = finish(0x101318, 0, 0.5)
  const cone = finish(0x1d4a78, 0.1, 0.55), groove = finish(0x0e2742, 0.1, 0.7), metal = finish(0x8894a1, 0.7, 0.42)
  mesh(g, turned([[29.5, -3.1], [36, -3.1], [36, 1.9], [35.3, 2.55], [32.2, 2.55], [30.6, 1.7], [29.5, 1.2], [29.5, -3.1]]), dark)
  // 둥글게 솟은 고무 주름이 진동판을 테두리에 매단다.
  mesh(g, turned(Array.from({ length: 21 }, (_, i): [number, number] =>
    [21.4 + 8.4 * i / 20, 1.2 + 2.3 * Math.sin(pi * i / 20)])), roll)
  disc(g, groove, 21.5, 1.3, [0, 0, 1.85])
  // 뒤에는 오목한 판과 살, 무게 추가 보인다.
  mesh(g, turned([[21.5, 1.1], [12, -1.4], [8, -1.5]]), dark)
  for (let i = 0; i < 8; i++) {
    const a = i * pi / 4
    const rib = block(g, dark, [11, 1, 1.4], [14 * Math.cos(a), 14 * Math.sin(a), -0.9], 0.3)
    rib.rotation.z = a
  }
  disc(g, metal, 8, 1.7, [0, 0, -2.2])
  // 빗살의 양 끝이 원 밖으로 나가지 않도록 현 길이를 계산한다.
  for (let i = -9; i <= 9; i++) {
    const y = 2.16 * i
    const slat = block(g, cone, [2 * Math.sqrt(21 ** 2 - y ** 2), 1.15, 0.87],
      [-y * Math.sin(0.36), y * Math.cos(0.36), 2.62], 0.3)
    slat.rotation.z = 0.36
  }
  const mark = new T.Group()
  mark.position.z = 1.11
  emblem(mark, true)
  g.add(mark)
}

export function ring(g: T.Group, [wire, diameter]: XYZ) {
  const led = finish(0xffffff)
  led.emissive.set(0xbfd3de)
  rim(g, led, (diameter - wire) / 2, wire / 2, [0, 0, 0])
}

// 캡 뒤쪽의 못에 걸린 납작한 고리다. 빛 고리를 가리지 않게 몸체 뒤로 늘어진다.
export function strap(g: T.Group) {
  const rubber = finish(blue, 0, 0.74), metal = finish(0xadb9ca, 0.75, 0.38)
  disc(g, finish(0x11263b, 0, 0.7), 3.2, 1.2, [0, 0, -0.45])
  disc(g, metal, 1.8, 8.4, [0, 0, -5.2])
  disc(g, metal, 3, 0.9, [0, 0, -9.8])
  const turn = 0.5
  const path: [number, number][] = [[3, 0], [1.6, 2.8], [-6, 4.6], [-18, 7.6], [-27, 7.6], [-32.6, 4.6], [-34.4, 0], [-32.6, -4.6], [-27, -7.4], [-18, -7.2], [-6, -4.6], [1.6, -2.8]]
  const loop = band(g, rubber, path.map(([x, y]) =>
    [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)]), 7.4, 1.8)
  loop.position.z = -5.2
}

export function controls(g: T.Group, [width, , depth]: XYZ) {
  const rubber = finish(blue, 0, 0.66), seam = finish(0x0d2440, 0, 0.8), ink = finish(0xe2edf5, 0, 0.6)
  // 막대 아랫면은 몸통 곡면(반지름 40mm)에 맞춰 내려간다.
  const body = (z: number) => Math.sqrt(40.2 ** 2 - z * z) - g.position.y
  const top = 1.5
  pill(g, rubber, width, depth, [[0, 1], [0.6, 1], [0.86, 0.92], [0.96, 0.6], [1, 0.2]], body)
  for (let i = -2; i <= 2; i++) {
    const x = i * 17
    pill(g, seam, 14.6, 9.6, [[0, 1.04], [0.97, 1.04]], () => 0.8, x)
    pill(g, rubber, 13.8, 8.8, [[0, top], [0.7, top], [0.9, top - 0.08], [1, 1.2]], () => 0.8, x)
    const line = (dx: number, dz: number, length: number, angle = 0) => {
      block(g, ink, [length, 0.26, 0.86], [x + dx, top + 0.1, dz], 0.12).rotation.y = angle
    }
    const arc = (radius: number, start: number, length: number, dz = 0) => {
      const shape = new T.TorusGeometry(radius, 0.42, 8, 36, length).rotateZ(start).rotateX(-pi / 2).scale(1, 0.32, 1)
      mesh(g, shape, ink, [x, top + 0.1, dz])
    }
    if (i === -2) {
      // 전원: 위가 열린 원과 세로선
      arc(2.4, pi / 2 + 0.6, 2 * pi - 1.2)
      line(0, -1.9, 2.7, pi / 2)
    } else if (i === 0) {
      const play = new T.Shape()
      play.moveTo(-1.8, -2.5).lineTo(2.7, 0).lineTo(-1.8, 2.5).closePath()
      const icon = new T.ExtrudeGeometry(play, { depth: 0.24, bevelEnabled: false }).rotateX(-pi / 2)
      mesh(g, icon, ink, [x, top, 0])
    } else if (i === 2) {
      // 연결: 점에서 퍼지는 두 줄의 전파
      disc(g, ink, 0.75, 0.24, [x, top + 0.1, 2]).rotation.x = pi / 2
      for (const radius of [2.3, 4.2]) arc(radius, pi / 4, pi / 2, 2)
    } else {
      line(0, 0, 4.8)
      if (i === 1) line(0, 0, 4.8, pi / 2)
    }
  }
  const hole = finish(0x071220, 0, 0.9)
  for (const sign of [-1, 1]) {
    for (let j = -1; j <= 1; j++) disc(g, hole, 0.55, 0.2, [sign * 47.5 + j * 2.3, 0.96, 0]).rotation.x = pi / 2
  }
}

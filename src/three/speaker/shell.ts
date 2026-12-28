import * as T from 'three'
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js'
import { block, cord, disc, finish, mesh, rim, surface, turned } from './geometry'
import type { Paint } from './geometry'
import type { XYZ } from './parts'

const pi = Math.PI
const blue = 0x123455

// 한 올씩 반 칸 어긋나게 놓는다. 높이 차를 법선(빛이 반사되는 방향)으로 바꾼다.
export function weave() {
  const n = 256
  const colors = new Uint8Array(n * n * 4), normals = new Uint8Array(colors.length)
  function height(x: number, y: number) {
    const row = Math.floor(y), b = y - row - 0.5
    const a = T.MathUtils.euclideanModulo(x + row * 0.5 - b * 0.46, 1) - 0.5
    const thread = Math.max(0, 1 - (a * 2.04) ** 2 - (b * 1.85) ** 2)
    return Math.sqrt(thread) * (0.94 + 0.06 * Math.cos(32 * a + 10 * b))
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4, u = x / 32, v = y / 32, d = 1 / 32
      const h = height(u, v)
      const k = 0.15 + 0.8 * h + Math.sin(19 * x + y * 71) * 0.045
      colors.set([36 * k, 79 * k, 117 * k, 255], i)
      const normal = new T.Vector3(height(u - d, v) - height(u + d, v),
        height(u, v - d) - height(u, v + d), 0.14).normalize()
      normals.set([127 + 127 * normal.x, 127 + 127 * normal.y, 127 + 127 * normal.z, 255], i)
    }
  }
  function tile(data: Uint8Array, srgb: boolean) {
    const map = new T.DataTexture(data, n, n)
    if (srgb) map.colorSpace = T.SRGBColorSpace
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.repeat.set(11, 10)
    map.anisotropy = 4
    map.generateMipmaps = true
    map.minFilter = T.LinearMipmapLinearFilter
    map.magFilter = T.LinearFilter
    map.needsUpdate = true
    return map
  }
  return { map: tile(colors, true), normalMap: tile(normals, false) }
}

export function cloth(g: T.Group, [width, height, depth]: XYZ, maps: ReturnType<typeof weave>, back: boolean) {
  const fabric = Object.assign(finish(0xffffff, 0.06, 0.76), maps)
  const shell = surface(88, 128, (u, v) => {
    const a = (v - 0.5) * pi
    const r = depth - 0.45 * (2 * u - 1) ** 8 + 0.06 * Math.sin(88 * pi * u + 80 * pi * v)
    return [(u - 0.5) * width, r * Math.sin(a), r * Math.cos(a)]
  })
  mesh(g, shell, fabric)
  const edge = finish(0x102337)
  for (const sign of [-1, 1]) {
    block(g, edge, [width - 1, 1.4, 0.82], [0, sign * (height / 2 - 0.8), 0.39], 0.3)
  }
  if (back) g.rotation.y = pi
}

// 직물과 만나는 곳은 원에 가깝고 입구에 다가갈수록 두 발과 물결이 드러난다.
export function cap(g: T.Group) {
  const rubber = finish(blue, 0.07, 0.53)
  const profile = [[-0.6, 39.4, 0], [-0.35, 39.85, 0], [0.6, 40.05, 0], [4, 40.35, 0.15],
    [9, 40.8, 0.55], [13, 40.9, 0.91], [14.6, 40.25, 1], [15, 39, 1],
    [14.7, 37.8, 1], [13.6, 36.7, 0.83], [11, 35.6, 0.44], [6, 35.1, 0], [0, 35.3, 0], [-0.6, 39.4, 0]]
  mesh(g, surface(profile.length - 1, 160, (u, v) => {
    const [x, base, weight] = profile[Math.round(u * (profile.length - 1))]
    const a = v * pi * 2 - pi, y = Math.sin(a), z = Math.cos(a)
    const feet = y < 0 ? Math.exp(-(((Math.abs(z) - 0.39) / 0.19) ** 2)) : 0
    const wave = 0.56 * Math.cos(6 * a) - 0.6 * Math.cos(4 * a)
    const r = base + weight * (wave + 4.7 * feet)
    return [x - weight * (0.95 - Math.cos(5 * a + 0.6)), r * y, r * z]
  }), rubber)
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
  const silver = finish(0xe3e7f2, 0.59, 0.42), red = finish(0xd8232f, 0.14, 0.48)
  for (const shape of [book, dot]) {
    let geometry: T.BufferGeometry = new T.ExtrudeGeometry(shape, {
      depth: 2, bevelSize: 0.28, bevelThickness: 0.25, bevelSegments: 4,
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
        const r = 40 + pos.getZ(i)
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
      badge.position.set(0, 1, 2)
    }
  }
}

export function display(g: T.Group, [width]: XYZ) {
  const light = finish(0xfffffa)
  light.emissive.set(0xf0faff)
  const angle = Math.asin(g.position.y / 40)
  const strip = block(g, finish(0x12202a), [width, 3.4, 1], [0, 0.8, 34], 0.4)
  strip.rotation.x = -angle
  for (let i = -5; i <= 5; i++) {
    const dot = disc(g, light, 0.42, 1.6, [i * 2.55, 0.16, 35.43])
    dot.rotation.x = -angle
  }
}

export function radiator(g: T.Group) {
  const dark = finish(0x12171e, 0.19, 0.47), cone = finish(0x17385a, 0.34, 0.45)
  disc(g, dark, 36, 5.4, [0, 0, -0.45])
  mesh(g, turned([[21, 2], [22, 2.8], [23.5, 3.6], [25, 3.9], [26.5, 3.55],
    [28, 2.4], [29, 1.3], [30, 1], [32, 2.4], [32.4, 1.5]]), dark)
  disc(g, cone, 21.5, 0.54, [0, 0, 2.25])
  // 빗살의 양 끝이 원 밖으로 나가지 않도록 현 길이를 계산한다.
  for (let i = -9; i <= 9; i++) {
    const y = 2.16 * i
    const slat = block(g, cone, [2 * Math.sqrt(21 ** 2 - y ** 2), 1.03, 0.87],
      [-y * Math.sin(0.36), y * Math.cos(0.36), 2.62], 0.26)
    slat.rotation.z = 0.36
  }
  const mark = new T.Group()
  mark.position.z = 1.11
  emblem(mark, true)
  g.add(mark)
}

export function ring(g: T.Group, [wire, diameter]: XYZ) {
  const led = finish(0xffffff)
  led.emissive.set(0xdff3ff)
  rim(g, led, (diameter - wire) / 2, wire / 2, [0, 0, 0])
}

export function strap(g: T.Group) {
  const points: XYZ[] = [[2, -16, -5], [-2, -16, -5], [-6, 0, -4], [-6, 17, 1],
    [-3, 18, 6], [0, 14, 6], [1, 0, 5], [2, -16, 4]]
  cord(g, finish(blue, 0, 0.82), points, 2.15, true)
  block(g, finish(0x11263b), [5, 6, 15], [1, -15, 0], 2)
  disc(g, finish(0xadb9ca, 0.8), 1.5, 15.5, [1, -15, 0])
}

export function controls(g: T.Group, [width, , depth]: XYZ) {
  const rubber = finish(blue, 0.03, 0.54)
  const ink: Paint = finish(0xbed5e6, 0.4)
  block(g, finish(0x0e253e), [width, 2.2, depth], [0, -0.6, 0], 1.08)
  for (let i = -2; i <= 2; i++) {
    const x = i * 17
    block(g, rubber, [16.8, 1.75, 10.8], [x, 1, 0], 0.85)
    const line = (dx: number, dz: number, angle = 0, length = 4) => {
      block(g, ink, [length, 0.31, 0.53], [x + dx, 1.88, dz], 0.14).rotation.y = angle
    }
    if (i === -2) {
      mesh(g, new T.TorusGeometry(2, 0.28, 8, 32, pi * 1.65).rotateZ(2.12).rotateX(-pi / 2), ink, [x, 1.87, 0])
      line(0, -1.7, pi / 2, 2.6)
    } else if (i === 0) {
      mesh(g, new T.CylinderGeometry(2.65, 2.65, 0.3, 3).rotateY(pi / 2), ink, [x, 1.9, 0])
    } else if (i === 2) {
      for (const sign of [-1, 1]) {
        line(0, sign * 1.3, sign * 0.64)
        line(0, -sign * 1.3, sign * 0.64)
      }
    } else {
      line(0, 0)
      if (i === 1) line(0, 0, pi / 2)
    }
  }
  for (const sign of [-1, 1]) {
    block(g, rubber, [11, 1.6, 10.8], [sign * 47.7, 0.9, 0], 0.8)
    for (let j = -1; j <= 1; j++) disc(g, finish(0x071220), 0.54, 0.3, [sign * 48 + j * 2.3, 1.65, 0]).rotation.x = pi / 2
  }
}

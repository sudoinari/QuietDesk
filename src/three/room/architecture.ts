import { OPENINGS, ROOM, ROOM_AREAS, WALLS, centerOf, type Opening } from '@/domain/seats'
import { Parts, brass, cream, ink, oak, pine, sides, wall } from './parts'

const trim = { base: .09, cap: .06 }

// 창밖도 입체로 만든다. 카메라 방향에 따라 창틀 사이로 다른 풍경이 보인다.
function garden(p: Parts, bottom: number) {
  const ground = -bottom
  p.box('#8fae6a', [0, ground - .1, -21], [90, .2, 41], 'plaster')
  p.box('#dccfae', [0, ground + .01, -4.6], [70, .02, 1.7], 'plaster')
  p.box('#cfe5f0', [0, 12, -40], [150, 40, .1], 'light')
  // 잎 그림 한 장. 높은 잎일수록 밝고 멀수록 하늘색이 섞인다.
  const leaf = (x: number, y: number, z: number, size: number, light: number, i: number, far = 0) => {
    const mix = (near: number, sky: number) => Math.round(Math.min(255, near * light * (1 - far) + sky * far))
    const hue = (i * 37 % 10) / 10
    p.add('plane', `rgb(${mix(132 + 34 * hue, 178)},${mix(172 + 14 * hue, 205)},${mix(72 + 12 * hue, 200)})`,
      [x, y, z], [size, size, 1], 'leaf', [Math.sin(i * 5.1) * .5, Math.sin(i * 2.3) * .75, i * 1.7])
  }
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 34; i++) {
      leaf((i - 17) * 2.7 + row, ground + 2.6 + Math.sin(i * 1.9 + row) * .8 - row * .7, -30 + row * 6, 6.4, .8, i + row * 40, .62 - row * .2)
    }
  }
  for (let i = 0; i < 64; i++) leaf((i - 32) * .42, ground + .28 + .16 * Math.sin(i * 3.7), -1.7 + Math.sin(i) * .3, 1.05, .86 + .16 * Math.sin(i * 1.3), i)
  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * 2.9 + Math.sin(i * 7) * .7, z = -6.4 - (i * 5 % 4) * 1.5
    const height = 2.5 + .6 * Math.sin(i * 4), lean = Math.sin(i * 9) * .2
    p.rod('#84674c', [x, ground, z], [x + lean, ground + height, z], .17, 'matte')
    for (const side of sides) p.rod('#84674c', [x + lean * .7, ground + height * .7, z], [x + lean + side * .7, ground + height + .6, z], .07, 'matte')
    for (let k = 0; k < 34; k++) {
      // 해바라기 씨처럼 돌려 가며 놓으면 잎이 고르게 퍼진다.
      const a = k * 2.4, up = 1 - 2 * (k + .5) / 34, r = Math.sqrt(1 - up * up)
      leaf(x + lean + 1.35 * r * Math.cos(a), ground + height + .75 + 1.05 * up, z + 1.2 * r * Math.sin(a), 1.35,
        .72 + .3 * up + .12 * Math.sin(k * 3), i * 40 + k, .08 + (-z - 6) * .02)
    }
  }
}

function windowFrame(p: Parts, w: number, h: number, d: number) {
  p.box('#cfe6e4', [0, h / 2, -d * .2], [w, h, .012], 'glass')
  // 창턱은 벽 안에만 두어 창가석 상판과 겹치지 않게 한다.
  p.box(oak, [0, .012, 0], [w, .024, d], 'wood')
  const n = 5
  for (let i = 0; i <= n; i++) p.soft(ink, [(i / n - .5) * (w - .05), h / 2, -d * .2], [.05, h, .07], 'coat', .005)
  for (const y of [.045, h - .025]) p.soft(ink, [0, y, -d * .2], [w, .05, .07], 'coat', .005)
  // 블라인드는 위로 걷어 두어 앉은 눈높이의 풍경을 가리지 않는다.
  p.soft(oak, [0, h - .035, d * .22], [w - .02, .06, .075], 'wood', .006)
  for (let i = 0; i < 6; i++) p.box('#d2a878', [0, h - .078 - i * .016, d * .22], [w - .05, .005, .062], 'wood')
  for (const s of sides) p.box(cream, [s * w * .38, h - .42, d * .24], [.006, .54, .006])
}

function opening(room: Parts, inside: Parts, { box, id, kind }: Opening) {
  const { x, z } = centerOf(box)
  const dx = box.maxX - box.minX
  const dz = box.maxZ - box.minZ
  const w = Math.max(dx, dz)
  const d = Math.min(dx, dz)
  const h = box.maxY - box.minY
  const yaw = dz > dx ? -Math.PI / 2 : kind === 'entrance' ? Math.PI : 0
  const p = (kind === 'entrance' ? inside : room).at([x, box.minY, z], yaw)
  const above = ROOM.height - box.maxY
  if (above > 0) {
    p.box(wall, [0, h + above / 2, 0], [w, above, d], 'plaster')
    p.box(oak, [0, h + above - trim.cap / 2, 0], [w, trim.cap, d + .012], 'wood')
  }
  if (box.minY > 0) p.box(wall, [0, -box.minY / 2, 0], [w, box.minY, d], 'plaster')
  if (kind === 'window') {
    windowFrame(p, w, h, d)
    garden(inside.at([x, box.minY, z], yaw), box.minY)
    return
  }
  for (const s of sides) p.soft(ink, [s * (w / 2 - .018), h / 2, 0], [.036, h, d + .02], 'coat', .004)
  p.soft(ink, [0, h - .022, 0], [w, .044, d + .02], 'coat', .004)
  if (kind === 'passage') {
    p.box(pine, [0, h + above / 2 - .02, d / 2 + .012], [w, above - .04, .024], 'coat')
    p.sign('J U N G S A N   S T U D Y', [0, h + above / 2 - .02, d / 2 + .026], w * .5, .15, cream)
    return
  }
  if (kind === 'entrance' || id === 'door-lounge') {
    p.box('#bfe0da', [0, h / 2, 0], [w - .07, h - .04, .02], 'glass')
    p.box(ink, [0, h / 2, 0], [.012, h - .05, .026], 'coat')
    safetyDots(p, w - .1)
    for (const s of sides) {
      for (const face of sides) {
        p.rod(brass, [s * .09, .8, face * .05], [s * .09, 1.36, face * .05], .024, 'metal')
        for (const y of [.86, 1.3]) p.rod(brass, [s * .09, y, 0], [s * .09, y, face * .05], .016, 'metal')
      }
    }
    if (id === 'door-lounge') p.at([0, 0, 0], Math.PI).sign('LOUNGE', [0, h + .28, d / 2 + .003], .62, .23, pine)
  } else {
    const exit = kind === 'emergency-exit'
    p.soft(exit ? pine : oak, [0, h / 2 - .01, 0], [w - .08, h - .03, .044], exit ? 'coat' : 'wood', .004)
    for (const s of sides) {
      p.rod(brass, [w * .36, .98, s * .02], [w * .36, .98, s * .06], .02, 'metal')
      p.rod(brass, [w * .37, .98, s * .06], [w * .24, .98, s * .06], .02, 'metal')
    }
    if (exit) p.sign('EXIT', [0, h + .2, d / 2 + .004], .42, .16, '#ffffff', '#1d7a52')
  }
}

// 유리에 붙인 점 두 줄. 열린 통로와 유리를 멀리서도 구별하게 한다.
function safetyDots(p: Parts, w: number) {
  const n = Math.max(2, Math.round(w / .11))
  for (let i = 0; i < n; i++) {
    for (const y of [1.0, 1.07]) p.box('#ffffff', [w * ((i + .5) / n - .5), y, .0115], [.026, .026, .001])
  }
}

// 각 구역의 폭에서 천장 레일 간격을 구한다.
function lighting(inside: Parts) {
  const { width, height, depth } = ROOM
  inside.box('#f7f2e8', [width / 2, height + .04, depth / 2], [width, .08, depth], 'plaster')
  for (const { area, id } of ROOM_AREAS) {
    const { x, z } = centerOf(area)
    const w = area.maxX - area.minX
    const span = (area.maxZ - area.minZ) * .8
    const rows = Math.ceil(w / 2.8)
    for (let i = 0; i < rows; i++) {
      const light = inside.at([x + w * ((i + .5) / rows - .5), height, z])
      if (id === 'lounge') {
        light.rod(ink, [0, 0, 0], [0, -.42, 0], .01)
        light.add('pot', pine, [0, -.49, 0], [.38, .19, .38], 'coat', [Math.PI, 0, 0])
        light.add('cylinder', '#fff1d2', [0, -.583, 0], [.34, .008, .34], 'light')
      } else {
        for (const s of sides) light.rod('#b9b2a4', [0, 0, span * s * .42], [0, -.13, span * s * .42], .006)
        light.soft('#ded5c4', [0, -.15, 0], [.075, .05, span], 'coat', .01)
        light.box('#fff6e4', [0, -.177, 0], [.058, .006, span - .03], 'light')
      }
    }
  }
}

// 마루널은 줄마다 이음매를 어긋나게 놓는다. 널마다 밝기가 조금씩 다르다.
function floorboards(room: Parts) {
  const { width, depth } = ROOM
  room.box('#7d6247', [width / 2, -.106, depth / 2], [width + .4, .2, depth + .4])
  const rows = Math.round(depth / .187), deep = depth / rows
  const tones = ['#dcbb94', '#d4b087', '#e0c29d', '#d8b68f', '#cfa97f']
  for (let row = 0, n = 0; row < rows; row++) {
    for (let x = -(row * 7 % 5) * .43; x < width; n++) {
      const length = 1.7 + (n * 13 % 7) * .12
      const from = Math.max(0, x), to = Math.min(width, x + length)
      if (to - from > .02) {
        room.box(tones[(n * 11 + row * 3) % tones.length], [(from + to) / 2, -.01, deep * (row + .5)], [to - from - .002, .02, deep - .002], 'wood')
      }
      x += length
    }
  }
}

function tiles(room: Parts, area: { minX: number; maxX: number; minZ: number; maxZ: number }) {
  const w = area.maxX - area.minX, d = area.maxZ - area.minZ
  const nx = Math.round(w / .75), nz = Math.round(d / .75)
  room.box('#a9a698', [area.minX + w / 2, .001, area.minZ + d / 2], [w, .002, d])
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      room.box(['#d6d2c6', '#d0ccc0', '#dad6cb'][(i * 5 + j * 7) % 3],
        [area.minX + w * (i + .5) / nx, .003, area.minZ + d * (j + .5) / nz], [w / nx - .004, .006, d / nz - .004], 'stone')
    }
  }
}

export function architecture(room: Parts, inside: Parts) {
  const { width, depth, height } = ROOM
  for (const { box, material } of WALLS) {
    const { x, z } = centerOf(box)
    const w = box.maxX - box.minX
    const d = box.maxZ - box.minZ
    // 전체 보기에서는 남쪽 외벽을 천장과 함께 가려 내부가 보이게 한다.
    const p = (box.minZ >= depth ? inside : room).at([x, 0, z])
    p.box(oak, [0, height - trim.cap / 2, 0], [w + .012, trim.cap, d + .012], 'wood')
    p.box(material === 'glass' ? ink : oak, [0, trim.base / 2, 0], [w + .012, trim.base, d + .012], material === 'glass' ? 'coat' : 'wood')
    if (material === 'glass') {
      p.box('#bfe0da', [0, height / 2, 0], [w, height, .02], 'glass')
      const n = Math.ceil(w / 1.3)
      for (let i = 0; i <= n; i++) p.soft(ink, [(w - .04) * (i / n - .5), height / 2, 0], [.04, height, d * .8], 'coat', .004)
      safetyDots(p, w - .1)
    } else {
      p.box(wall, [0, height / 2, 0], [w, height, d], 'plaster')
    }
  }
  OPENINGS.forEach(item => opening(room, inside, item))
  lighting(inside)
  // 오픈 라이브러리 옆 벽의 원목 살과 간판
  const library = ROOM_AREAS.find(area => area.id === 'library')!.area
  const feature = room.at([width, 0, centerOf(library).z], -Math.PI / 2)
  const span = library.maxZ - library.minZ
  feature.box('#8a6747', [0, height / 2, .008], [span, height - .12, .016], 'wood')
  for (let i = 0; i < 46; i++) feature.box(oak, [span * ((i + .5) / 46 - .5), height / 2, .032], [.05, height - .12, .034], 'wood')
  feature.soft(pine, [0, 1.72, .062], [2.1, .46, .026], 'coat', .01)
  feature.sign('OPEN  LIBRARY', [0, 1.72, .0765], 1.2, .33, cream)
  for (const { id, area } of ROOM_AREAS) if (id === 'hall' || id === 'restroom') tiles(room, area)
  floorboards(room)
}

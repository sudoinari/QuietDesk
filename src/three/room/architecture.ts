import { OPENINGS, ROOM, WALLS, centerOf, type Box } from '@/domain/seats'
import { Parts, sides } from './parts'

const plaster = '#e5dfcf'
const skirting = '#6d6b5d'
const oakStain = '#6a4130'
const sashWood = '#875c42'
const seal = '#4d3a31'
export const WINDOW_COLUMNS = 4
export const WINDOW_TRANSOM = .57
export const CURTAIN_GATHER = .12

function solidBox(p: Parts, box: Box, color: string, finish: 'plaster' | 'coat') {
  const { x, z } = centerOf(box)
  const h = box.maxY - box.minY
  p.box(color, [x, box.minY + h / 2, z], [box.maxX - box.minX, h, box.maxZ - box.minZ], finish)
}

/** 자습실 한가운데 천장에 달린 선풍기. */
function ceilingFan(room: Parts) {
  const fan = room.named('ceiling-fan').at([ROOM.width / 2, ROOM.height, ROOM.depth / 2])
  fan.box(seal, [0, -.07, 0], [.05, .14, .05], 'coat')
  fan.box(oakStain, [0, -.175, 0], [.2, .1, .2], 'coat')
  for (let blade = 0; blade < 3; blade++) {
    fan.at([0, 0, 0], blade * Math.PI * 2 / 3).soft(sashWood, [0, -.175, .215], [.15, .024, .31], 'coat', .01)
  }
}

function floor(room: Parts) {
  const { width, depth } = ROOM
  room.box('#858277', [width / 2, -.101, depth / 2], [width + .36, .18, depth + .36])
  room.box('#c9c5b5', [width / 2, -.011, depth / 2], [width, .018, depth], 'stone')
  const columns = Math.round(width / .65)
  const rows = Math.round(depth / .65)
  const w = width / columns
  const d = depth / rows
  const tones = ['#dfdbca', '#e2ddcc', '#ded9c8', '#e3dfcf', '#e0dacb']
  for (let z = 0; z < rows; z++) {
    for (let x = 0; x < columns; x++) {
      room.box(tones[(x * 13 + z * 7 + x * z) % tones.length],
        [(x + .5) * w, -.004, (z + .5) * d], [w - .0018, .008, d - .0018], 'stone')
    }
  }
}

function openingInfill(p: Parts, box: Box) {
  if (box.minY > 0) solidBox(p, { ...box, minY: 0, maxY: box.minY }, plaster, 'plaster')
  if (box.maxY < ROOM.height) solidBox(p, { ...box, minY: box.maxY, maxY: ROOM.height }, plaster, 'plaster')
}

// 오른쪽 벽 안쪽에서 봤을 때 창턱 위의 원점이다. z가 클수록 방 안쪽이다.
function woodWindow(room: Parts, box: Box) {
  const { x, z } = centerOf(box)
  const h = box.maxY - box.minY
  const w = box.maxZ - box.minZ
  const wallDepth = box.maxX - box.minX
  const p = room.at([x, box.minY, z], -Math.PI / 2)
  openingInfill(room, box)

  // 한 창틀에 위아래 두 단의 미닫이 창이 들어간다.
  const transom = h * WINDOW_TRANSOM
  p.box('#ada99a', [0, .011, .02], [w + .022, .03, wallDepth + .11], 'stone')
  for (const y of [.044, transom, h - .033]) {
    p.box(oakStain, [0, y, .002], [w, y === transom ? .105 : .062, .106], 'wood')
    p.box(sashWood, [0, y, .058], [w, y === transom ? .037 : .026, .012], 'wood')
  }
  for (let column = 0; column <= WINDOW_COLUMNS; column++) {
    const at = (w - .062) * (column / WINDOW_COLUMNS - .5)
    p.box(oakStain, [at, h / 2 + .012, .002], [.062, h - .04, .106], 'wood')
  }

  const tiers = [[.075, transom - .052], [transom + .052, h - .065]]
  const step = (w - .062) / WINDOW_COLUMNS
  for (let column = 0; column < WINDOW_COLUMNS; column++) {
    const at = step * (column + .5 - WINDOW_COLUMNS / 2)
    for (const [bottom, top] of tiers) {
      const center = (bottom + top) / 2
      const height = top - bottom
      const width = step - .062
      const track = column % 2 ? .016 : -.028
      p.box('#d7e4e8', [at, center, track], [width, height, .012], 'glass')
      for (const side of sides) {
        p.box(sashWood, [at + side * (width / 2 - .014), center, track + .014], [.028, height, .04], 'wood')
        p.box(sashWood, [at, center + side * (height / 2 - .012), track + .014], [width, .024, .04], 'wood')
      }
      if (bottom < transom) p.soft(seal, [at + width / 2 - .055, center, track + .038], [.021, .105, .012], 'coat')
    }
  }

  const curtainTop = ROOM.height - box.minY - .09
  p.rod('#777365', [-w / 2 - .05, curtainTop + .022, .158], [w / 2 + .05, curtainTop + .022, .158], .024)
  for (const side of sides) {
    const outer = side * (w / 2 + .03)
    for (let pleat = 0; pleat < 10; pleat++) {
      const start = outer - side * pleat * ((CURTAIN_GATHER + .03) / 10)
      const shift = side * (.022 - pleat * .005)
      const inset = .159 + Math.sin(pleat * 1.62) * .022
      const hem = -.23 + Math.cos(pleat * .81) * .017
      const tones = ['#c5b99d', '#ada084', '#d5c7aa', '#b9ab8e']
      p.rod(tones[pleat % tones.length], [start, curtainTop, inset], [start + shift, hem, inset + .012],
        .058, 'fabric')
      p.add('cylinder', '#959183', [start, curtainTop + .015, .159], [.015, .027, .046], 'coat')
    }
  }
}

function entrance(room: Parts, inside: Parts, box: Box) {
  const { x, z } = centerOf(box)
  const w = box.maxX - box.minX
  const d = box.maxZ - box.minZ
  const h = box.maxY - box.minY
  openingInfill(inside, box)

  const p = room.at([x, 0, z])
  const frame = '#607078'
  const door = '#77858a'
  for (const side of sides) {
    p.box(frame, [side * (w / 2 - .018), h / 2, 0], [.036, h, d + .035], 'coat')
    p.box('#9ba8ab', [side * (w / 2 - .02), h / 2, d / 2 + .022], [.048, h, .012], 'coat')
  }
  p.box(frame, [0, h - .024, 0], [w, .048, d + .035], 'coat')
  p.box('#9ba8ab', [0, h - .013, d / 2 + .022], [w, .029, .012], 'coat')
  p.box('#b5b3a4', [0, .003, 0], [w - .075, .006, d + .1], 'metal')

  // 문짝이 바깥으로 열려 있어 입구와 시점을 가리지 않는다.
  const leaf = p.at([-w / 2 + .048, 0, d / 2], -Math.PI * .30)
  const leafWidth = w - .089
  const leafHeight = h - .061
  const liteBottom = leafHeight * .56
  const liteTop = leafHeight * .87
  const stile = .17
  leaf.box(door, [leafWidth / 2, liteBottom / 2 + .012, 0], [leafWidth, liteBottom, .05], 'coat')
  leaf.box(door, [leafWidth / 2, (liteTop + leafHeight) / 2 + .012, 0], [leafWidth, leafHeight - liteTop, .05], 'coat')
  for (const side of sides) {
    leaf.box(door, [leafWidth / 2 + side * (leafWidth - stile) / 2, (liteBottom + liteTop) / 2 + .012, 0],
      [stile, liteTop - liteBottom, .05], 'coat')
    for (const y of [liteBottom, liteTop]) {
      leaf.box(frame, [leafWidth / 2, y + .012, side * .024], [leafWidth - 2 * stile + .042, .028, .018], 'coat')
    }
    for (const edge of sides) {
      leaf.box(frame, [leafWidth / 2 + edge * (leafWidth / 2 - stile), (liteBottom + liteTop) / 2 + .012, side * .024],
        [.028, liteTop - liteBottom, .018], 'coat')
    }
    const knobX = leafWidth - .095
    leaf.rod('#9da5a6', [knobX, 1.01, side * .025], [knobX, 1.01, side * .065], .05, 'metal')
    leaf.rod('#b5bbba', [knobX, 1.01, side * .056], [knobX, 1.01, side * .085], .073, 'metal')
  }
  leaf.box('#d5e2e5', [leafWidth / 2, (liteBottom + liteTop) / 2 + .012, 0],
    [leafWidth - 2 * stile, liteTop - liteBottom, .012], 'glass')
  for (const y of [.27, leafHeight - .24]) leaf.rod(frame, [0, y - .045, -.028], [0, y + .045, -.028], .03, 'metal')
}

function wallClock(room: Parts) {
  const p = room.at([ROOM.width / 2, 2.37, .029])
  const forward = Math.PI / 2
  const rim = '#323332'
  p.add('pot', rim, [0, 0, 0], [.375, .057, .375], 'coat', [forward, 0, 0])
  p.add('pot', '#f7f6ec', [0, 0, .032], [.322, .009, .322], 'matte', [forward, 0, 0])
  for (let i = 0; i < 60; i++) {
    const angle = i * Math.PI / 30
    const hour = i % 5 === 0
    const along = hour ? .014 : .006
    p.add('box', hour ? rim : '#656663', [Math.sin(angle) * .144, Math.cos(angle) * .144, .037],
      [hour ? .0048 : .0024, along, .001], 'matte', [0, 0, -angle])
  }
  for (const [value, x, y] of [['12', 0, .111], ['3', .113, 0], ['6', 0, -.112], ['9', -.113, 0]] as const) {
    p.sign(value, [x, y, .038], .048, .033, rim)
  }
  p.rod(rim, [0, 0, .041], [-.065, .04, .041], .01, 'matte')
  p.rod(rim, [0, 0, .043], [.057, .097, .043], .007, 'matte')
  p.rod('#943831', [-.01, .013, .046], [.055, -.069, .046], .0035, 'matte')
  p.rod(rim, [0, 0, .043], [0, 0, .049], .015, 'matte')
}

function backWallHardware(room: Parts) {
  const p = room.at([ROOM.width * .77, 2.39, .038])
  p.soft('#c8c2b4', [0, 0, .02], [.215, .245, .095], 'coat', .011)
  p.box('#575851', [0, .01, .07], [.116, .122, .007], 'coat')
  for (let slit = 0; slit < 9; slit++) {
    p.box('#2e3432', [0, -.039 + slit * .012, .075], [.104, .005, .004])
  }
  for (const x of [-.27, -.35]) {
    p.box('#e7e0cd', [x, -.19, -.026], [.038, .067, .024], 'coat')
    p.box('#575751', [x, -.19, -.012], [.013, .026, .004])
  }
}

function fluorescent(p: Parts) {
  p.soft('#8b8d88', [0, -.024, 0], [.406, .048, 1.246], 'coat', .005)
  p.box('#c5c9c6', [0, -.051, 0], [.367, .009, 1.208], 'coat')
  p.box('#e9eeef', [0, -.056, 0], [.338, .007, 1.178], 'light')
}

function cassetteAc(p: Parts) {
  p.soft('#dddcd3', [0, -.036, 0], [1.154, .072, 1.154], 'coat', .021)
  p.soft('#171d1d', [0, -.072, 0], [.861, .009, .861], 'matte')
  p.box('#777e79', [0, -.079, 0], [.644, .009, .644], 'coat')
  for (let offset = -.285; offset < .3; offset += .035) {
    p.box('#4c5550', [offset, -.086, 0], [.015, .008, .617], 'matte')
    p.box('#a7aaa0', [0, -.09, offset], [.617, .006, .012], 'coat')
  }
  for (const turn of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const vent = p.at([0, 0, 0], turn)
    vent.box('#61665e', [0, -.075, .47], [.841, .008, .084], 'matte')
    vent.add('box', '#bbbcb1', [0, -.081, .47], [.841, .018, .049], 'coat', [.32, 0, 0])
  }
}

function ceiling(inside: Parts) {
  const { width, height, depth } = ROOM
  inside.box('#dedfdb', [width / 2, height + .035, depth / 2], [width, .07, depth], 'acoustic')
  for (let x = .6; x < width - .05; x += .6) {
    inside.box('#c4c3ba', [x, height - .001, depth / 2], [.003, .002, depth], 'plaster')
  }
  for (let z = .6; z < depth - .05; z += .6) {
    inside.box('#c4c3ba', [width / 2, height - .001, z], [width, .002, .003], 'plaster')
  }
  inside.box('#e3e2d8', [width - .30, height - .043, depth / 2], [.6, .086, depth], 'plaster')
  for (const x of [1.38, 3.32, 6.10, 8.25]) {
    for (const z of [1.14, 3.47, 5.8, 8.13, 10.46, 11.89]) {
      fluorescent(inside.at([x, height, z]))
    }
  }
  for (const z of [3.22, 8.4]) cassetteAc(inside.at([4.76, height, z]))
}

// 창 건너 학교 건물과 나무가 유리 뒤의 원경을 만든다.
function courtyard(inside: Parts) {
  const p = inside.at([ROOM.width + .25, 0, ROOM.depth / 2], -Math.PI / 2)
  p.box('#c3c29e', [0, -1.28, -24], [65, .22, 47], 'plaster')
  p.box('#c4c2b8', [0, -1.155, -7.2], [47, .026, 2.3], 'stone')
  for (const [x, width, height, z] of [[-12.6, 15.6, 5.7, -26], [11.5, 21.4, 4.6, -31]] as const) {
    p.box('#b8bcc0', [x, height / 2 - 1.2, z], [width, height, 3.2], 'plaster')
    for (let i = 1.2; i < width - 1.1; i += 2.2) {
      for (let y = -.16; y < height - 1.9; y += 1.56) {
        p.box('#899ea5', [x - width / 2 + i, y, z + 1.607], [1.45, .89, .02], 'coat')
      }
    }
  }
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * 3.9
    const z = -13 - (i * 7 % 4) * 1.5
    const top = 1.39 + Math.sin(i * 6.1) * .39
    p.rod('#7b6d54', [x, -1.18, z], [x + .14, top, z], .13, 'matte')
    for (let branch = 0; branch < 13; branch++) {
      const angle = branch * 2.4
      const spread = Math.sqrt(branch / 13)
      p.add('plane', ['#8f9d71', '#93a17f', '#a0a987'][branch % 3],
        [x + Math.cos(angle) * spread * 1.25, top + (1 - spread) * 1.1 + .2, z + Math.sin(angle) * spread * .96],
        [1.9, 1.75, 1], 'leaf', [.24, angle, 0])
    }
  }
}

export function architecture(room: Parts, inside: Parts) {
  for (const { box } of WALLS) {
    if (box.minZ >= ROOM.depth) {
      solidBox(inside, box, plaster, 'plaster')
      solidBox(room, { ...box, maxY: .105 }, skirting, 'coat')
    } else if (box.maxX <= 0) {
      // 조감도에서는 가까운 왼쪽 벽을 잘라 책상과 통로를 보여 준다.
      const cutHeight = 1.15
      solidBox(room, { ...box, maxY: cutHeight }, plaster, 'plaster')
      solidBox(inside, { ...box, minY: cutHeight }, plaster, 'plaster')
    } else {
      solidBox(room, box, plaster, 'plaster')
    }
  }
  const { width, depth } = ROOM
  room.box(skirting, [width / 2, .058, .008], [width, .116, .016], 'coat')
  room.box(skirting, [.008, .058, depth / 2], [.016, .116, depth], 'coat')
  room.box(skirting, [width - .008, .058, depth / 2], [.016, .116, depth], 'coat')
  for (const { box, kind } of OPENINGS) {
    if (kind === 'window') woodWindow(room, box)
    else if (kind === 'entrance') entrance(room, inside, box)
  }
  floor(room)
  wallClock(room)
  ceilingFan(room)
  backWallHardware(room)
  ceiling(inside)
  courtyard(inside)
}

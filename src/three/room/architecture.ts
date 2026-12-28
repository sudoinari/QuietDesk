import { OPENINGS, ROOM, ROOM_AREAS, WALLS, centerOf, type Opening } from '@/domain/seats'
import { Parts, brass, cream, ink, oak, pine, sides } from './parts'

// 창밖도 입체 도형으로 만든다. 카메라 방향에 따라 창틀 사이로 다른 풍경이 보인다.
function windowView(p: Parts, exterior: Parts, w: number, h: number, d: number) {
  p.box('#ace0ed', [0, h / 2, 0], [w, h, .012], 'glass')
  p.box(oak, [0, 0, .015], [w, .038, d + .046], 'wood')
  for (let i = 0; i <= 4; i++) {
    p.box(ink, [(i / 4 - .5) * w, h / 2, 0], [.042, h, d * .86], 'metal')
  }
  for (let i = 0; i < 16; i++) {
    p.add('box', '#bc966d', [0, h - .044 - i * .069, d * .37], [w, .011, .083], 'wood', [.37, 0, 0])
  }
  for (const s of sides) p.box(cream, [s * w * .38, h - .55, d * .39], [.009, 1.1, .009])
  // 낮은 관목, 산책길, 먼 언덕을 서로 다른 깊이에 놓는다.
  exterior.box('#95b579', [0, -.94, -18], [85, .19, 36])
  exterior.box('#e5dabc', [0, -.84, -3.5], [65, .02, 1.6])
  exterior.box('#daf1fe', [0, 8, -32], [105, 22, .1], 'light')
  for (let i = 0; i < 11; i++) {
    exterior.add('oval', i % 2 ? '#95b7a6' : '#94acb0', [(i - 5) * 6, -2, -24 + i % 2], [15, 9 + i % 4, 11])
  }
  for (let i = 0; i < 48; i++) {
    exterior.add('oval', ['#80a35a', '#aec974', '#93b669'][i % 3], [(i - 23) * .52, -.67, -1.88 + Math.sin(i) * .22],
      [.98, .87 + .3 * Math.sin(i * 3.7), .85])
  }
  for (let i = 0; i < 16; i++) {
    const tree = exterior.at([(i - 7.5) * 2.9, -.84, -5 - i % 4])
    const ht = 2.18 + .57 * Math.sin(i * 4)
    tree.add('cylinder', '#875e40', [0, ht / 2, 0], [.16, ht, .16])
    for (const side of sides) {
      tree.add('cylinder', '#916749', [side * .29, ht - .32, 0], [.067, 1.03, .067], 'matte', [0, 0, -side * .62])
    }
    for (let k = 0; k < 21; k++) {
      const angle = k * 2.4
      const r = Math.sqrt(k / 21)
      tree.add('oval', ['#b5cf7b', '#699760', '#83a952', '#95b764'][(i + k) % 4],
        [1.35 * r * Math.cos(angle), ht + 1.42 * (1 - r) + .18 * Math.sin(i + k), r * Math.sin(angle)],
        [1.19, .91 + .29 * Math.sin(i - k), 1.13])
    }
  }
}

function opening(room: Parts, inside: Parts, { box, id, kind }: Opening) {
  const { x, z } = centerOf(box)
  const dx = box.maxX - box.minX
  const dz = box.maxZ - box.minZ
  const w = Math.max(dx, dz)
  const d = Math.min(dx, dz)
  const h = box.maxY - box.minY
  const yaw = dz > dx ? -Math.PI / 2 : kind === 'entrance' ? Math.PI : 0
  const layer = kind === 'entrance' ? inside : room
  const p = layer.at([x, box.minY, z], yaw)
  const above = ROOM.height - box.maxY
  if (above > 0) p.box(cream, [0, h + above / 2, 0], [w, above, d])
  if (box.minY > 0) p.box(cream, [0, -box.minY / 2, 0], [w, box.minY, d])
  if (kind === 'window') {
    windowView(p, inside.at([x, box.minY, z], yaw), w, h, d)
    return
  }
  for (const s of sides) p.box(ink, [s * (w / 2 - .018), h / 2, 0], [.036, h, d], 'metal')
  p.box(ink, [0, h - .022, 0], [w, .044, d], 'metal')
  if (kind === 'passage') {
    p.box(pine, [0, h + above / 2, d / 2], [w, above, .028])
    p.sign('J U N G S A N   S T U D Y', [0, h + above / 2, d / 2 + .016], w * .62, .157, cream)
    return
  }
  if (kind === 'entrance' || id === 'door-lounge') {
    p.box('#93c8c6', [0, h / 2, 0], [w - .07, h, .025], 'glass')
    p.box(ink, [0, h / 2, 0], [.018, h, .03], 'metal')
    for (const s of sides) {
      for (const face of sides) {
        p.add('cylinder', brass, [s * .088, 1.04, face * .042], [.028, .64, .028], 'metal')
        for (const end of sides) p.box(brass, [s * .088, 1.04 + end * .26, face * .024], [.02, .019, .044], 'metal')
      }
    }
    if (id === 'door-lounge') p.at([0, 0, 0], Math.PI).sign('LOUNGE', [0, h + .25, d / 2 + .001], .86, .18, pine)
  } else {
    const exit = kind === 'emergency-exit'
    p.box(exit ? pine : oak, [0, h / 2, 0], [w - .065, h - .022, .044], exit ? 'matte' : 'wood')
    for (const s of sides) p.box(brass, [w * .3, .94, s * .043], [.136, .024, .048], 'metal')
    if (exit) p.sign('EXIT', [0, h + .173, d / 2 + .002], .39, .145, cream, pine)
  }
}

// 각 구역의 중심과 길이에서 천장 레일 간격을 구한다.
function lighting(inside: Parts) {
  const { width, height, depth } = ROOM
  inside.box('#f5ebd9', [width / 2, height + .04, depth / 2], [width, .08, depth])
  for (const { area, id } of ROOM_AREAS) {
    const { x, z } = centerOf(area)
    const w = area.maxX - area.minX
    const d = area.maxZ - area.minZ
    const rows = Math.ceil(w / 2.8)
    for (let i = 0; i < rows; i++) {
      const light = inside.at([x + w * ((i + .5) / rows - .5), height, z])
      const span = d * .78
      if (id === 'lounge') {
        light.add('cylinder', ink, [0, -.232, 0], [.014, .464, .014])
        light.add('pot', pine, [0, -.55, 0], [.41, .21, .41], 'metal', [Math.PI, 0, 0])
        light.add('oval', '#fff2c7', [0, -.64, 0], [.28, .118, .28], 'light')
      } else {
        for (const s of sides) light.add('cylinder', ink, [0, -.075, span * s * .42], [.009, .15, .009])
        light.box('#615445', [0, -.152, 0], [.122, .05, span], 'metal')
        light.box('#fff6dc', [0, -.181, 0], [.102, .01, span - .024], 'light')
      }
    }
  }
}

export function architecture(room: Parts, inside: Parts) {
  const { width, depth, height } = ROOM
  room.box('#99846a', [width / 2, -.105, depth / 2], [width + .4, .2, depth + .4])
  const count = Math.ceil(depth / .23)
  for (let i = 0; i < count; i++) {
    room.box(['#eddcca', '#e9d5bb', '#ecd9c1'][i % 3], [width / 2, -.02, depth * (i + .5) / count],
      [width, .04, depth / count - .002], 'wood')
  }
  for (const { id, area } of ROOM_AREAS) {
    if (id === 'hall' || id === 'lounge') {
      const { x, z } = centerOf(area)
      room.box(id === 'lounge' ? '#d6c1a5' : '#c9cbc2', [x, -.009, z], [area.maxX - area.minX, .02, area.maxZ - area.minZ])
    }
  }
  for (const { box, material } of WALLS) {
    const { x, z } = centerOf(box)
    const w = box.maxX - box.minX
    const d = box.maxZ - box.minZ
    const glass = material === 'glass'
    // 전체 보기에서는 남쪽 외벽은 천장과 함께 가려 내부가 보이게 한다.
    const wall = (box.minZ >= depth ? inside : room).at([x, 0, z])
    wall.box(glass ? '#80bfb8' : cream, [0, height / 2, 0], [w, height, d], glass ? 'glass' : 'matte')
    wall.box(ink, [0, .046, 0], [w + .004, .092, d + .004])
    wall.box(oak, [0, height - .04, 0], [w + .006, .08, d + .006], 'wood')
    if (glass) {
      const n = Math.ceil(w / 1.3)
      for (let i = 0; i < n; i++) wall.box(ink, [w * (i / n - .5), height / 2, 0], [.03, height, d], 'metal')
      wall.box(cream, [0, 1.07, 0], [w, .034, d + .002])
    }
  }
  OPENINGS.forEach(item => opening(room, inside, item))
  lighting(inside)
  // 오픈 라이브러리 옆 벽의 원목 살과 간판
  const library = ROOM_AREAS.find(area => area.id === 'library')!.area
  const feature = room.at([width, 0, centerOf(library).z], -Math.PI / 2)
  const span = library.maxZ - library.minZ
  feature.box('#956f4c', [0, height / 2, .01], [span, height, .02], 'wood')
  for (let i = 0; i < 54; i++) feature.box(oak, [span * ((i + .5) / 54 - .5), height / 2, .036], [.053, height, .035], 'wood')
  feature.box(pine, [0, 1.54, .065], [2.41, .58, .028])
  feature.sign('OPEN  LIBRARY', [0, 1.54, .081], 1.86, .244, cream)
}

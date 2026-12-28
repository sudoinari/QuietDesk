import { FACILITIES, FACING_YAW, LOCKERS, centerOf, type FacilityKind } from '@/domain/seats'
import { bindings, chair } from './furniture'
import { Parts, brass, cream, ink, oak, pine, sides } from './parts'

// 작은 화분과 바닥 화분에 같은 잎 모양을 쓴다.
export function plant(p: Parts, h: number) {
  p.add('pot', '#eee4d3', [0, h * .16, 0], [h * .32, h * .32, h * .32])
  p.add('cylinder', '#644b34', [0, h * .32, 0], [h * .28, .008, h * .28])
  for (let i = 0; i < 17; i++) {
    const stem = p.at([0, h * .3, 0], i * 2.4)
    const angle = .14 + i * .059
    const length = h * (.67 - i * .017)
    stem.add('oval', ['#527039', '#789353', '#315645'][i % 3],
      [0, Math.cos(angle) * length / 2, Math.sin(angle) * length / 2],
      [.115 * h, length, .037 * h], 'matte', [angle, 0, 0])
  }
}

function shelf(p: Parts, w: number, h: number, d: number) {
  p.box('#926c4a', [0, h / 2, -d * .45], [w, h, d * .1], 'wood')
  for (const s of sides) p.box(oak, [s * (w / 2 - .017), h / 2, 0], [.034, h, d], 'wood')
  const levels = Math.round(h / .37)
  for (let row = 0; row <= levels; row++) {
    const y = .018 + (h - .036) * row / levels
    p.box(oak, [0, y, 0], [w - .064, .036, d], 'wood')
    if (row === levels) break
    for (let i = 0; i < (w - .15) / .058; i++) {
      const k = i + row * 11
      if (k % 13 < 3) continue
      const book = p.at([.08 - w / 2 + i * .058, y + .018, .014])
      const height = .204 + (k * 7 % 9) * .012
      book.box(bindings[k % bindings.length], [0, height / 2, 0], [.054, height, .197])
      book.box(cream, [0, .037, .099], [.04, .009, .002])
    }
  }
  if (h < 1.4) plant(p.at([w * .31, h, 0]), .41)
}

// 설비 앞쪽은 가구 기준 +z 방향이다.
function equipment(p: Parts, kind: FacilityKind, w: number, h: number, d: number) {
  const front = p.at([0, 0, d / 2])
  switch (kind) {
    case 'bookshelf':
    case 'storage-shelf':
      shelf(p, w, h, d)
      break
    case 'plant':
      plant(p, h)
      break
    case 'lounge-chair':
      chair(p.at([0, 0, 0], Math.PI), '#ad7048', w, h)
      break
    case 'lounge-table':
      p.add('cylinder', oak, [0, h - .025, 0], [w, .05, d], 'wood')
      p.add('cylinder', ink, [0, h / 2, 0], [.074, h - .05, .074], 'metal')
      p.add('cylinder', ink, [0, .018, 0], [w * .57, .036, d * .57], 'metal')
      plant(p.at([0, h, 0]), .25)
      break
    case 'locker-bank':
      p.box(ink, [0, h / 2, -.016], [w, h, d - .032])
      break
    case 'kiosk':
      p.box(ink, [0, .03, 0], [w, .06, d], 'metal')
      p.box(cream, [0, h / 2, -.04], [w * .8, h, d - .08])
      front.add('round', ink, [0, h - .35, -.045], [w, .7, .09])
      front.box('#e3f1e9', [0, h - .34, .003], [w * .88, .57, .006], 'light')
      front.sign('JUNGSAN STUDY', [0, h - .22, .009], w * .73, .047, pine)
      front.sign('CHECK IN', [0, h - .46, .009], w * .66, .077, cream, pine)
      front.box(ink, [0, .81, -.055], [.22, .023, .054])
      break
    case 'gate-fence':
      p.box('#8eb9ba', [0, h / 2, 0], [w, h, d], 'glass')
      p.box(ink, [0, h - .016, 0], [w, .032, d], 'metal')
      break
    case 'gate-post':
      p.add('round', '#a3b0ac', [0, h / 2, 0], [w, h, d], 'metal')
      p.box(ink, [0, h - .03, 0], [w * .92, .064, d * .93])
      front.box('#6ef7c8', [0, h - .12, 0], [w * .61, .018, .01], 'light')
      break
    case 'counter':
    case 'sink':
    case 'washbasin':
      p.box(pine, [0, h / 2, 0], [w - .008, h, d - .01])
      p.box(cream, [0, h - .028, 0], [w, .056, d])
      front.box(brass, [0, h - .122, 0], [.19, .016, .017], 'metal')
      if (kind === 'counter') {
        front.sign('REFRESH', [0, h + .97, -d + .013], w * .7, .164, pine)
        plant(p.at([w * .34, h, .04]), .36)
      } else {
        p.add('round', '#647575', [0, h, .055], [w * .69, .015, d * .59], 'metal')
        p.add('cylinder', ink, [0, h + .14, -d * .34], [.025, .28, .025], 'metal')
        p.box(ink, [0, h + .28, -d * .2], [.025, .026, d * .32], 'metal')
      }
      break
    case 'coffee-machine':
    case 'water-dispenser':
      p.add('round', kind === 'coffee-machine' ? ink : cream, [0, h / 2, 0], [w, h, d], 'metal')
      front.box('#182729', [0, h - .247, 0], [w * .72, .28, .012])
      front.box('#99dbd1', [0, h - .068, .007], [w * .37, .04, .012], 'light')
      front.box('#919f9c', [0, h - .39, .045], [w * .73, .021, .128], 'metal')
      front.add('pot', cream, [0, h - .328, .05], [.084, .103, .084])
      break
    case 'fridge':
      p.add('round', '#d1d8d4', [0, h / 2, 0], [w, h, d], 'metal')
      front.box(ink, [0, h * .66, 0], [w * .95, .016, .01])
      front.box(ink, [w * .36, h * .46, .018], [.03, h * .32, .05], 'metal')
      break
    case 'recycling':
      p.box(oak, [0, h / 2, 0], [w, h, d], 'wood')
      for (const i of [-1, 0, 1]) {
        p.add('cylinder', ink, [i * w * .32, h, 0], [.21, .008, .21])
        front.sign(['PAPER', 'CANS', 'PET'][i + 1], [i * w * .32, h * .74, .004], .18, .058)
      }
      break
    case 'toilet':
      p.add('oval', cream, [0, h * .33, 0], [w, h * .61, d * .88])
      p.box(cream, [0, h * .55, -d * .35], [w, h * .9, d * .28])
  }
}

export function facilities(room: Parts) {
  for (const { box, facing, kind } of FACILITIES) {
    const { x, z } = centerOf(box)
    const across = facing === 'east' || facing === 'west'
    const width = box.maxX - box.minX
    const depth = box.maxZ - box.minZ
    const p = room.at([x, box.minY, z], FACING_YAW[facing] + Math.PI)
    equipment(p, kind, across ? depth : width, box.maxY - box.minY, across ? width : depth)
    if (kind !== 'lounge-chair') p.spot([0, .003, 0], 1.8 * (across ? depth : width), 1.8 * (across ? width : depth))
  }
  for (const { box, number } of LOCKERS) {
    const locker = room.at([box.minX, (box.maxY + box.minY) / 2, centerOf(box).z], -Math.PI / 2)
    locker.box(oak, [0, 0, -.016], [box.maxZ - box.minZ - .008, box.maxY - box.minY - .008, .032], 'wood')
    locker.sign(String(number).padStart(2, '0'), [-.095, .17, .002], .104, .071)
    locker.add('round', ink, [.115, 0, .014], [.064, .135, .028])
  }
}

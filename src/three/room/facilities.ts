import { FACILITIES, FACING_YAW, LOCKERS, centerOf, type FacilityKind } from '@/domain/seats'
import { bindings, chair, plant } from './furniture'
import { Parts, brass, cream, ink, oak, pine, sides } from './parts'

function shelf(p: Parts, w: number, h: number, d: number) {
  p.box('#b98d62', [0, h / 2, -d * .47], [w - .01, h - .01, d * .05], 'wood')
  for (const s of sides) p.soft(oak, [s * (w / 2 - .015), h / 2, 0], [.03, h, d], 'wood', .003)
  const levels = Math.round(h / .37)
  for (let row = 0; row <= levels; row++) {
    const y = .014 + (h - .028) * row / levels
    p.box(oak, [0, y, 0], [w - .06, .028, d - .004], 'wood')
    if (row === levels) break
    // 두께와 높이가 다른 책을 왼쪽부터 꽂고, 가끔 빈칸을 둔다.
    let x = .04 - w / 2
    for (let i = 0; x < w / 2 - .09; i++) {
      const k = i * 5 + row * 11
      const thick = .026 + (k * 7 % 6) * .006
      if (k % 23 > 19) {
        x += .13
        continue
      }
      const height = .2 + (k * 7 % 9) * .011
      const book = p.at([x + thick / 2, y + .014, d / 2 - .125])
      book.box(bindings[k * 3 % bindings.length], [0, height / 2, 0], [thick, height, .19])
      if (k % 3 === 0) book.box('#efe4cb', [0, height * .78, .0955], [thick * .8, .03, .001])
      x += thick + .002
    }
  }
  if (h < 1.4) plant(p.at([w * .3, h, 0]), .34, .15)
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
      plant(p, h, .235)
      break
    case 'lounge-chair':
      chair(p.at([0, 0, 0], Math.PI), '#b87c55', w, h)
      break
    case 'lounge-table':
      // 상판은 아래로 갈수록, 받침은 위로 갈수록 좁아지게 해 얇아 보이게 한다.
      p.add('pot', oak, [0, h - .016, 0], [w, .032, d], 'wood')
      p.rod(ink, [0, .02, 0], [0, h - .03, 0], .05)
      p.add('pot', ink, [0, .012, 0], [w * .58, .024, d * .58], 'coat', [Math.PI, 0, 0])
      plant(p.at([0, h, 0]), .22, .09)
      break
    case 'locker-bank':
      p.box('#c9a577', [0, h / 2, -.012], [w, h, d - .024], 'wood')
      break
    case 'kiosk':
      p.soft(ink, [0, .015, 0], [w, .03, d], 'coat', .006)
      p.soft(cream, [0, (h - .68) / 2 + .02, -.05], [w * .5, h - .7, d * .4], 'coat', .02)
      p.soft(ink, [0, h - .36, 0], [w * .86, .72, .06], 'coat', .02)
      p.box('#eaf3ec', [0, h - .36, .0305], [w * .78, .64, .002], 'light')
      p.sign('JUNGSAN STUDY', [0, h - .15, .033], w * .5, .11, pine)
      p.sign('CHECK IN', [0, h - .52, .033], w * .56, .125, '#ffffff', pine)
      break
    case 'gate-fence':
      p.box('#bfe0da', [0, h / 2, 0], [w, h - .04, .014], 'glass')
      p.soft(ink, [0, h - .015, 0], [w, .03, d], 'coat', .006)
      p.soft(ink, [0, .02, 0], [w, .04, d], 'coat', .006)
      break
    case 'gate-post':
      p.soft('#e5e0d5', [0, h / 2 - .02, 0], [w, h - .04, d], 'coat', .03)
      p.soft(ink, [0, h - .02, 0], [w, .04, d], 'coat', .015)
      front.box('#7fe0bd', [0, h - .12, 0], [w * .5, .014, .004], 'light')
      break
    case 'counter':
    case 'sink':
    case 'washbasin':
      // 몸통은 상판 바로 아래에서 끝난다. 같은 높이로 두면 두 면이 겹쳐 얼룩이 생긴다.
      p.box(ink, [0, .04, -.03], [w - .01, .08, d - .06], 'coat')
      for (const s of sides) p.soft(pine, [s * w * .25, (h + .05) / 2, 0], [w * .5 - .006, h - .13, d - .02], 'coat', .004)
      p.soft('#ece7dc', [0, h - .02, 0], [w, .04, d], 'stone', .005)
      for (const s of sides) front.rod(brass, [s * .05, h - .12, .012], [s * (.05 + w * .13), h - .12, .012], .012, 'metal')
      if (kind === 'counter') {
        front.sign('REFRESH', [0, h + .9, -d + .012], .72, .27, pine)
        plant(p.at([w * .38, h, .02]), .3, .12)
        for (let i = 0; i < 3; i++) p.add('pot', cream, [-w * .42 + i * .1, h + .045, .12 - i * .05], [.08, .09, .08], 'stone')
      } else {
        // 개수대는 상판보다 살짝 올라온 테와 어두운 바닥으로 깊이를 나타낸다.
        p.soft('#b9c1bf', [0, h + .002, .04], [w * .66, .012, d * .6], 'metal', .005)
        p.soft('#5d6968', [0, h + .006, .04], [w * .6, .006, d * .52], 'coat', .003)
        p.rod(brass, [0, h, -d * .36], [0, h + .24, -d * .36], .022, 'metal')
        p.rod(brass, [0, h + .232, -d * .37], [0, h + .2, 0], .02, 'metal')
      }
      break
    case 'coffee-machine':
    case 'water-dispenser': {
      const coffee = kind === 'coffee-machine'
      p.soft(coffee ? '#3a4646' : '#f0ebe0', [0, h / 2, -.03], [w, h, d - .06], 'coat', .02)
      front.box('#1d2828', [0, h - .23, -.058], [w * .74, .24, .004])
      front.box('#a8e6d6', [0, h - .06, -.058], [w * .36, .034, .004], 'light')
      front.soft('#b9c1bf', [0, h - .36, -.02], [w * .76, .016, .09], 'metal', .004)
      front.rod('#b9c1bf', [0, h - .12, -.03], [0, h - .19, -.03], .03, 'metal')
      front.add('pot', cream, [0, h - .312, -.02], [.07, .08, .07], 'stone')
      break
    }
    case 'fridge':
      p.soft('#e6e2d8', [0, h * .33, -.01], [w, h * .66 - .008, d - .02], 'coat', .025)
      p.soft('#e6e2d8', [0, h * .83, -.01], [w, h * .34 - .008, d - .02], 'coat', .025)
      for (const [from, to] of [[.38, .6], [.72, .86]]) front.rod(brass, [w * .38, h * from, .012], [w * .38, h * to, .012], .018, 'metal')
      break
    case 'recycling':
      p.soft(oak, [0, h / 2, 0], [w, h, d], 'wood', .006)
      for (const i of [-1, 0, 1]) {
        p.add('cylinder', ink, [i * w * .32, h, 0], [.2, .006, .2], 'coat')
        front.sign(['PAPER', 'CANS', 'PET'][i + 1], [i * w * .32, h * .78, .003], .2, .075)
      }
      break
    case 'toilet':
      p.soft('#f7f4ec', [0, .2, .06], [w * .82, .4, d * .7], 'stone', .1)
      p.soft('#fffdf6', [0, .41, .08], [w * .9, .03, d * .68], 'stone', .012)
      p.soft('#f7f4ec', [0, h * .5, -d * .39], [w, h, d * .2], 'stone', .03)
  }
}

export function facilities(room: Parts) {
  for (const { id, box, facing, kind } of FACILITIES) {
    const { x, z } = centerOf(box)
    const across = facing === 'east' || facing === 'west'
    const width = box.maxX - box.minX
    const depth = box.maxZ - box.minZ
    const p = room.named(id).at([x, box.minY, z], FACING_YAW[facing] + Math.PI)
    const w = across ? depth : width, d = across ? width : depth
    equipment(p, kind, w, box.maxY - box.minY, d)
    if (kind !== 'lounge-chair') p.spot([0, .008, 0], w * 1.25 + .1, d * 1.25 + .1, .55)
  }
  for (const { box, number } of LOCKERS) {
    const p = room.named('locker-' + number).at([box.minX, (box.maxY + box.minY) / 2, centerOf(box).z], -Math.PI / 2)
    p.soft('#e6c296', [0, 0, -.009], [box.maxZ - box.minZ - .008, box.maxY - box.minY - .008, .022], 'wood', .004)
    p.sign(String(number).padStart(2, '0'), [-.08, .2, .003], .2, .075)
    p.soft(ink, [.13, 0, .008], [.03, .12, .016], 'coat', .006)
  }
}

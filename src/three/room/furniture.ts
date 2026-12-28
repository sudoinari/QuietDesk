import * as T from 'three'
import {
  CHAIR_SIZE, PANEL_HEIGHT, SEAT_LAYOUTS, SEAT_PANELS, WORKTOPS, centerOf, seatLayout, type SeatLayout,
} from '@/domain/seats'
import { Parts, brass, cream, ink, oak, pine, sides, type XYZ } from './parts'

export const bindings = ['#8d5a45', '#d9c6a0', '#46596e', '#b07a4f', '#5f8677', '#d8cfbd', '#3f4f4a']

// 상판 두께와 상판 위 물건의 자리. 좌석 기준으로 오른쪽이 +x, 사람 쪽이 +z다.
const TOP = .034
const LAMP = { x: -.42, back: .15, height: .33 }
/** 라이브러리 가운데 콘센트 띠의 폭과 높이 */
const SPINE = { width: .07, height: .078 }

export function chair(p: Parts, fabric: string, size = CHAIR_SIZE, height = .87) {
  const w = size * .9, seat = .45
  p.spot([0, .005, 0], size * 1.5, size * 1.5, .5)
  p.add('cushion', fabric, [0, seat - .032, 0], [w, .064, w], 'fabric', [0, 0, 0], .028)
  p.soft(ink, [0, seat - .074, 0], [w * .84, .02, w * .84], 'coat', .006)
  p.add('back', fabric, [0, height - .15, size * .43], [w, .3, .045], 'fabric', [-.1, 0, 0])
  for (const x of sides) {
    // 등받이 기둥은 방석 뒤에서 올라가고, 다리는 바닥으로 갈수록 조금 벌어진다.
    p.rod(ink, [x * w * .34, seat - .07, size * .36], [x * w * .34, height - .2, size * .455], .02)
    for (const z of sides) p.rod(ink, [x * w * .36, seat - .07, z * w * .36], [x * size * .47, 0, z * size * .47], .024)
  }
}

// 잎은 r보다 멀리 뻗지 않는다. 벽이나 옆 가구를 뚫지 않게 하는 한계다.
export function plant(p: Parts, h: number, r: number) {
  const pot = Math.min(h * .3, r * 1.7)
  p.add('pot', '#ece3d3', [0, pot / 2, 0], [pot, pot, pot], 'plaster')
  p.add('cylinder', '#4d3a2a', [0, pot * .99, 0], [pot * .92, .008, pot * .92])
  const n = 22
  for (let i = 0; i < n; i++) {
    // 가운데 잎은 곧게 서고 바깥 잎은 짧고 넓게 휜다.
    const out = (i + 1) / n
    const length = (h - pot) * (.98 - .5 * out) * (.92 + .08 * Math.sin(i * 5))
    p.at([0, pot * .97, 0], i * 2.4).add('blade', ['#5d8246', '#476f3d', '#7a9b57', '#3d6340'][i % 4],
      [0, 0, 0], [Math.min(.24 * length, r * .6), length, r * (.25 + .7 * out)], 'coat')
  }
}

// 갓 아래로 빛이 새는 낮은 탁상등. 앉은 눈높이(1.18m)보다 낮아 앞을 가리지 않는다.
function deskLamp(p: Parts, height: number, foot = true) {
  if (foot) {
    p.spot([0, .001, 0], .22, .22, .5)
    p.add('pot', cream, [0, .008, 0], [.13, .016, .13], 'coat', [Math.PI, 0, 0])
  }
  p.rod(brass, [0, 0, 0], [0, height - .05, 0], .012, 'metal')
  p.add('pot', cream, [0, height - .035, 0], [.21, .07, .21], 'coat', [Math.PI, 0, 0])
  p.add('cylinder', '#ffeec9', [0, height - .071, 0], [.185, .004, .185], 'light')
  p.glow([0, .003, 0], .62, .56, .2)
}

function book(p: Parts, color: string, thick: number) {
  p.soft(color, [0, thick / 2, 0], [.152, thick, .214], 'matte', .003)
  // 책등 반대쪽 세 면은 속지가 보이게 한다.
  p.box('#efe6d2', [.0025, thick / 2, 0], [.1495, thick - .007, .2155])
  p.box(brass, [0, thick + .0004, -.05], [.075, .0008, .004], 'metal')
}

function notebook(p: Parts) {
  p.spot([0, .001, 0], .42, .3, .5)
  p.box(pine, [0, .003, 0], [.302, .006, .213])
  for (const side of sides) {
    // 가운데로 갈수록 종이가 살짝 솟아 펼친 책처럼 보인다.
    p.add('box', '#fbf7ec', [side * .0735, .0095, 0], [.144, .008, .203], 'matte', [0, 0, -side * .025])
    for (let j = 0; j < 9; j++) p.add('box', '#cfc7b6', [side * .074, .0136, -.066 + j * .017], [.112, .0004, .0009], 'matte', [0, 0, -side * .025])
  }
  p.rod(ink, [.192, .0065, .07], [.17, .0065, -.07], .008)
  p.rod(brass, [.1712, .0065, -.062], [.1692, .0065, -.075], .0083, 'metal')
}

// 좌석마다 놓인 물건을 달리해 모두 같은 자리로 보이지 않게 한다. 오른쪽 안쪽은 스피커 자리로 비운다.
function belongings(p: Parts, seat: SeatLayout, index: number) {
  const { width, depth } = seat.desk
  notebook(p.at([.01, 0, .06], .05 - (index % 3) * .06))
  const left = p.at([-.31 * width, 0, .02])
  if (index % 3 === 1) {
    left.spot([0, .001, 0], .27, .34, .6)
    book(left.at([0, 0, 0], -.1), bindings[index % 7], .026)
    book(left.at([.004, .026, 0], .16), bindings[(index + 3) % 7], .02)
  } else if (index % 3 === 2) {
    left.spot([0, .001, 0], .14, .14, .6)
    left.add('pot', '#e9dfcd', [0, .045, 0], [.082, .09, .082], 'stone')
    // 컵 안을 파내는 대신 윗면에 음료 색을 얹는다.
    left.add('pot', '#5a3d28', [0, .0896, 0], [.071, .002, .071], 'stone')
    left.rod('#e9dfcd', [-.036, .066, 0], [-.062, .046, 0], .011, 'stone')
  }
  // 등이 없는 자리에는 작은 화분을 둔다.
  if (index % 3 === 0 && seat.zone !== 'standard') plant(p.at([-.36 * width, 0, .09 - depth / 2 + .03]), .2, .085)
}

/** 벽이나 콘센트 띠에 붙인 얇은 콘센트와 번호판. z가 0인 면에서 앞으로 나온다. */
function outlet(p: Parts) {
  p.box('#faf6ec', [0, 0, .005], [.128, .062, .01], 'coat')
  for (const side of sides) {
    p.add('cylinder', '#ddd6c7', [side * .03, 0, .0105], [.044, .003, .044], 'matte', [Math.PI / 2, 0, 0])
    for (const pin of sides) p.box(ink, [side * .03 + pin * .0085, 0, .0125], [.0055, .0055, .001])
  }
}

function numberPlate(p: Parts, id: string) {
  p.box(pine, [0, 0, .004], [.128, .056, .008], 'coat')
  p.sign(id, [0, 0, .0085], .117, .044, '#ffffff')
}

function deskDetails(room: Parts, seat: SeatLayout, index: number) {
  const { x, z } = centerOf(seat.desk.area)
  const { height, width, depth } = seat.desk
  const desk = room.named(seat.id).at([x, height, z], seat.yaw)
  const rear = desk.at([0, 0, -depth / 2])
  belongings(desk, seat, index)

  if (seat.zone === 'focus') {
    const h = PANEL_HEIGHT.focus - height
    outlet(rear.at([0, .1, 0]))
    numberPlate(rear.at([0, .2, 0]), seat.id)
    // 선반은 얕게, 등은 선반 앞턱 뒤에 숨겨 시야 위쪽을 넓게 비운다.
    rear.soft(oak, [0, h - .03, .075], [width, .022, .15], 'wood', .004)
    rear.soft(oak, [0, h - .052, .143], [width, .044, .014], 'wood', .004)
    rear.box('#fff0d0', [0, h - .044, .075], [width - .1, .006, .035], 'light')
    rear.glow([0, h * .5, .002], width * 1.15, h * 1.25, .12, true)
    desk.glow([0, .001, -.06], width, depth * .95, .14)
    rear.soft('#c79a6b', [-.33, .37, .006], [.34, .23, .012], 'plaster', .003)
    for (const s of sides) {
      rear.box(s > 0 ? '#f1dfae' : '#faf5ea', [-.33 + s * .075, .372, .0125], [.105, .13, .001])
      rear.add('cylinder', pine, [-.33 + s * .075, .425, .016], [.012, .008, .012], 'coat', [Math.PI / 2, 0, 0])
    }
  } else if (seat.zone === 'standard') {
    outlet(rear.at([0, .1, 0]))
    numberPlate(rear.at([0, .2, 0]), seat.id)
    rear.spot([0, .001, .05], width, .22, .35)
    deskLamp(rear.at([LAMP.x, 0, LAMP.back]), LAMP.height)
  } else {
    // 라이브러리는 가운데 띠, 창가석은 창 아래 판에 콘센트와 번호를 나란히 붙인다.
    const face = rear.at([0, .043, seat.zone === 'library' ? SPINE.width / 2 : .018])
    outlet(face.at([.065, 0, 0]))
    numberPlate(face.at([-.08, 0, 0]), seat.id)
  }
}

/** 앉았을 때 켜 줄 등 하나의 위치. 창가석은 햇빛만 쓰므로 없다. */
export function lampOf(seat: SeatLayout): T.Vector3 | null {
  const { x, z } = centerOf(seat.desk.area)
  const { height, depth } = seat.desk
  const local: Partial<Record<SeatLayout['zone'], XYZ>> = {
    // 긴 띠 모양 등을 점 하나로 대신하므로 벽에서 떼어 놓아 한곳만 밝아지지 않게 한다.
    focus: [0, PANEL_HEIGHT.focus - height - .06, .32 - depth / 2],
    standard: [LAMP.x, LAMP.height - .09, LAMP.back - depth / 2],
    library: [-seat.seatWidth / 2, .27, -depth / 2],
  }
  const at = local[seat.zone]
  if (!at) return null
  return new T.Vector3(...at).applyAxisAngle(new T.Vector3(0, 1, 0), seat.yaw).add(new T.Vector3(x, height, z))
}

// 긴 상판은 좌석 수만큼 쪼개지 않고 공용 모델의 면 하나에 다리를 붙인다.
function tables(room: Parts) {
  for (const top of WORKTOPS) {
    const { x, z } = centerOf(top.area)
    const first = seatLayout(top.seatIds[0])
    const p = room.named(top.id).at([x, 0, z], first.yaw)
    const w = Math.max(top.area.maxX - top.area.minX, top.area.maxZ - top.area.minZ)
    const d = Math.min(top.area.maxX - top.area.minX, top.area.maxZ - top.area.minZ)
    const h = top.height
    p.soft(oak, [0, h - TOP / 2, 0], [w, TOP, d], 'wood', .006)
    // 칸막이가 있는 책상은 양옆 칸막이가 상판을 받친다.
    if (top.zone === 'focus' || top.zone === 'standard') {
      for (const s of sides) p.box(ink, [s * (w / 2 - .012), h - TOP - .02, 0], [.024, .04, d * .7], 'coat')
      continue
    }
    const sections = Math.ceil(w / 2.2)
    for (let i = 0; i <= sections; i++) {
      const leg = p.at([(w - .3) * (i / sections - .5), 0, 0])
      for (const s of sides) leg.soft(ink, [0, (h - TOP) / 2, s * (d / 2 - .075)], [.05, h - TOP, .05], 'coat', .006)
      leg.soft(ink, [0, h - TOP - .025, 0], [.05, .05, d - .12], 'coat', .006)
      leg.spot([0, .005, 0], .3, d * 1.1, .35)
    }
    if (top.zone === 'library') {
      p.soft(cream, [0, h + SPINE.height / 2, 0], [w - .04, SPINE.height, SPINE.width], 'coat', .006)
      p.spot([0, h + .001, 0], w, .2, .4)
      // 탁상등은 옆자리와의 경계에만 세워 정면을 비운다.
      const half = top.seatIds.length / 2
      for (let i = 1; i < half; i++) deskLamp(p.at([w * (i / half - .5), h, 0]), .36, false)
    } else {
      p.soft(oak, [0, h + .043, .009 - d / 2], [w, .086, .018], 'wood', .004)
      p.soft(ink, [0, h - TOP - .03, .05 - d / 2], [w - .3, .05, .03], 'coat', .005)
    }
  }
}

function partitions(room: Parts) {
  for (const { id, box, zone, kind } of SEAT_PANELS) {
    const { x, z } = centerOf(box)
    const w = box.maxX - box.minX
    const d = box.maxZ - box.minZ
    const height = box.maxY - box.minY
    const size = Math.max(w, d)
    const thick = Math.min(w, d)
    const p = room.named(id)
    p.at([x, 0, z], d > w ? Math.PI / 2 : 0).spot([0, .005, 0], size * 1.05, thick + .16, .5)
    if (kind === 'side' && zone === 'standard') {
      // 둥근 모서리가 앉은 사람 쪽을 보게 돌린다. 가운데 칸막이는 사람 반대쪽에 있다.
      const middle = SEAT_PANELS.filter(item => item.zone === zone && item.kind === 'front')
        .map(item => centerOf(item.box).x).reduce((a, b) => Math.abs(a - x) < Math.abs(b - x) ? a : b)
      p.at([x, 0, z], x < middle ? 0 : Math.PI).add('panel', '#dcb383', [0, height / 2, 0], [size, height, thick], 'wood')
      continue
    }
    const board = p.at([x, 0, z], d > w ? Math.PI / 2 : 0)
    const cap = .018
    board.soft(zone === 'focus' ? '#4b7a6d' : '#e8dfcf', [0, (height - cap) / 2, 0], [size, height - cap, thick], 'fabric', .005)
    board.soft(oak, [0, height - cap / 2, 0], [size, cap, thick], 'wood', .004)
  }
}

export function furnish(room: Parts) {
  partitions(room)
  tables(room)
  SEAT_LAYOUTS.forEach((seat, i) => {
    chair(room.named('chair-' + seat.id).at([seat.x, 0, seat.z], seat.yaw), seat.zone === 'focus' ? '#b99268' : seat.zone === 'library' ? '#6d8f7c' : '#3c7468')
    deskDetails(room, seat, i)
  })
}

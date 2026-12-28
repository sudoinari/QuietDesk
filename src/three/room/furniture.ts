import {
  CHAIR_SIZE, PANEL_HEIGHT, SEAT_LAYOUTS, SEAT_PANELS, WORKTOPS, centerOf, seatLayout, type SeatLayout,
} from '@/domain/seats'
import { Parts, brass, cream, ink, oak, pine, sides } from './parts'

export const bindings = ['#88523d', '#e9d5ae', '#45556a', '#ad7145', '#628779', '#e6ded1', '#3b4842']

export function chair(p: Parts, fabric: string, size = CHAIR_SIZE, height = .89) {
  const w = size * .89
  p.spot([0, .004, 0], size * 1.7, size * 1.65)
  p.add('round', ink, [0, .402, 0], [w, .04, w])
  p.add('round', fabric, [0, .452, 0], [w, .08, w], 'fabric')
  p.add('back', fabric, [0, height - .16, size * .43], [w, .32, .05], 'fabric', [-.095, 0, 0])
  for (const x of sides) {
    p.add('cylinder', ink, [x * w * .36, .53, size * .33], [.023, .31, .023], 'metal', [-.14, 0, 0])
    for (const z of sides) {
      p.add('cylinder', ink, [x * w * .39, .204, z * w * .39], [.027, .41, .027], 'metal', [-z * .14, 0, x * .14])
      p.spot([x * w * .45, .003, z * w * .45], .14, .14)
    }
  }
}

// 상판 중심을 기준으로 오른쪽은 스피커 자리로 비워 둔다.
function stationery(p: Parts, seat: SeatLayout, index: number) {
  const { width, depth } = seat.desk
  const books = p.at([-.32 * width, 0, -.15 * depth], -.09)
  books.spot([0, .001, 0], .37, .42)
  for (let i = 0; i < 2; i++) {
    const b = books.at([0, i * .03, 0], i * .18)
    const cover = bindings[(index + i * 2) % bindings.length]
    b.box(cover, [0, .015, 0], [.156, .03, .218])
    b.box(cream, [.003, .015, .001], [.154, .023, .219])
    b.box(brass, [0, .0305, -.035], [.094, .001, .005])
  }
  const note = p.at([0, 0, .072], .075)
  note.spot([0, .001, 0], .5, .36)
  note.box(pine, [0, .006, 0], [.294, .01, .205])
  for (const side of sides) {
    note.box('#fff9e9', [side * .0715, .014, 0], [.141, .01, .198])
    for (let j = 0; j < 10; j++) {
      note.box('#c7bca7', [side * .072, .0193, -.059 + j * .015], [.11, .0004, .00075])
    }
  }
  const pen = note.at([.166, .005, 0], -.14)
  pen.add('cylinder', ink, [0, 0, 0], [.009, .15, .009], 'metal', [Math.PI / 2, 0, 0])
  pen.box(brass, [0, 0, -.054], [.01, .01, .009])
}

function deskDetails(room: Parts, seat: SeatLayout, index: number) {
  const { x, z } = centerOf(seat.desk.area)
  const { height, width, depth } = seat.desk
  const desk = room.at([x, height, z], seat.yaw)
  const rear = desk.at([0, 0, -depth / 2])
  const focus = seat.zone === 'focus'
  const open = seat.zone === 'library' || seat.zone === 'window'
  stationery(desk, seat, index)

  // 콘센트는 마주 보는 자리와 겹치지 않게 자기 상판 안에 놓는다.
  rear.add('round', ink, [0, .054, .027], [.206, .087, .052])
  for (const side of sides) {
    rear.add('cylinder', '#55605d', [side * .046, .054, .054], [.063, .005, .063], 'metal', [Math.PI / 2, 0, 0])
    for (const pin of sides) {
      rear.add('oval', '#131d20', [side * .046 + pin * .011, .054, .057], [.009, .009, .003])
    }
  }
  const badge = rear.at([width * .24, open ? .047 : .195, .015])
  badge.add('round', focus ? pine : ink, [0, 0, 0], [.173, .071, .026])
  badge.sign(seat.id, [0, 0, .014], .132, .062, cream)

  if (focus) {
    const h = PANEL_HEIGHT.focus - height
    rear.box('#465c57', [0, h / 2, .005], [width - .012, h - .02, .01], 'fabric')
    rear.box(oak, [0, h - .034, .129], [width, .042, .258], 'wood')
    rear.add('round', ink, [0, h - .076, .196], [.81, .043, .065], 'metal')
    rear.box('#fff6ce', [0, h - .099, .196], [.765, .008, .052], 'light')
    rear.spot([0, h * .56, .013], 1.04, .73, true, true)
    desk.spot([0, .002, 0], width, depth, true)
    // 코르크 메모판과 핀
    rear.box('#af855d', [-.29, .385, .021], [.402, .25, .019], 'wood')
    for (const s of sides) {
      rear.add('box', s > 0 ? '#f0daa0' : cream, [-.29 + s * .08, .38, .032], [.13, .15, .002], 'matte', [0, 0, s * .09])
      rear.add('oval', pine, [-.29 + s * .08, .435, .037], [.016, .016, .01])
    }
  } else if (seat.zone === 'standard') {
    rear.box(oak, [0, .031, .012], [width, .062, .024], 'wood')
    rear.spot([0, .015, .002], width * 1.35, .34, false, true)
  } else if (seat.zone === 'window') {
    rear.box(oak, [0, .048, .011], [width, .096, .022], 'wood')
  }
}

// 긴 상판은 좌석 수만큼 쪼개지 않고 공용 모델의 면 하나에 다리를 붙인다.
function tables(room: Parts) {
  for (const top of WORKTOPS) {
    const { x, z } = centerOf(top.area)
    const first = seatLayout(top.seatIds[0])
    const p = room.at([x, 0, z], first.yaw)
    const w = Math.max(top.area.maxX - top.area.minX, top.area.maxZ - top.area.minZ)
    const d = Math.min(top.area.maxX - top.area.minX, top.area.maxZ - top.area.minZ)
    const h = top.height
    p.box(oak, [0, h - .024, 0], [w, .048, d], 'wood')
    p.box('#976343', [0, h - .052, 0], [w - .024, .012, d - .024], 'wood')
    p.spot([0, .002, 0], w * 1.55, d * 2.3)
    if (top.zone === 'focus' || top.zone === 'standard') continue

    const sections = Math.ceil(w / 2.2)
    for (let i = 0; i <= sections; i++) {
      const leg = p.at([(w - .24) * (i / sections - .5), 0, 0])
      for (const s of sides) leg.box(ink, [0, (h - .06) / 2, s * (d / 2 - .072)], [.06, h - .06, .055], 'metal')
      leg.box(ink, [0, .036, 0], [.06, .072, d - .1], 'metal')
    }
    if (top.zone === 'library') {
      // 공용 독서등은 중앙에 한 줄만 세운다.
      for (const s of sides) {
        p.add('cylinder', brass, [s * w * .481, h + .343, 0], [.023, .686, .023], 'metal')
      }
      p.box(pine, [0, h + .686, 0], [w - .105, .042, .088], 'metal')
      p.box('#fff2ce', [0, h + .662, 0], [w - .21, .008, .077], 'light')
    }
  }
}

export function furnish(room: Parts) {
  for (const { box, zone, kind } of SEAT_PANELS) {
    const { x, z } = centerOf(box)
    const w = box.maxX - box.minX
    const d = box.maxZ - box.minZ
    const height = box.maxY - box.minY
    const board = room.at([x, box.minY + height / 2, z], d > w ? Math.PI / 2 : 0)
    const size = Math.max(w, d)
    const thickness = Math.min(w, d)
    const rounded = kind === 'side' && zone === 'standard'
    board.add(rounded ? 'panel' : 'box', zone === 'focus' ? '#30645c' : '#eee7d8',
      [0, 0, 0], [size, height, thickness], zone === 'focus' ? 'fabric' : 'matte')
    if (!rounded) board.box(oak, [0, height / 2 - .011, 0], [size, .022, thickness + .003], 'wood')
  }
  tables(room)
  SEAT_LAYOUTS.forEach((seat, i) => {
    chair(room.at([seat.x, 0, seat.z], seat.yaw), seat.zone === 'focus' ? '#b28962' : pine)
    deskDetails(room, seat, i)
  })
}

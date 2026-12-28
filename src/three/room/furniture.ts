import {
  CHAIR_SIZE, FACING_YAW, LOCKERS, SEAT_LAYOUTS, SEAT_PANELS, WORKTOPS,
  boundsOf, centerOf, seatLayout, type SeatLayout,
} from '@/domain/seats'
import { Parts, sides } from './parts'

const walnut = '#684534'
const walnutEdge = '#79503b'
const walnutBack = '#5d4235'
const maple = '#c09670'
const steel = '#626563'
const rubber = '#373a38'
const topThickness = .028

function schoolChair(p: Parts) {
  const seat = .44
  const w = CHAIR_SIZE * .86
  p.spot([0, .005, 0], .67, .63, .42)
  p.soft(maple, [0, seat, -.014], [w, .033, .421], 'wood', .012)
  p.add('back', maple, [0, .753, .189], [w, .197, .035], 'wood', [-.09, 0, 0])
  for (const side of sides) {
    const inner = side * .157
    const outer = side * .195
    for (const end of sides) {
      p.rod(steel, [outer, .022, end * .20], [inner, seat - .016, end * .148], .022)
      p.soft(rubber, [outer, .017, end * .20], [.03, .034, .03], 'coat', .006)
    }
    p.rod(steel, [inner, .408, -.156], [inner, .408, .158], .02)
    p.rod(steel, [inner, .402, .151], [inner, .79, .193], .021)
    p.add('cylinder', '#adaba0', [inner, .734, .211], [.011, .003, .011], 'metal', [Math.PI / 2, 0, 0])
  }
  p.rod(steel, [-.176, .228, .172], [.176, .228, .172], .018)
}

// 잎은 화분의 바닥 면을 기준으로 배치한다.
export function plant(p: Parts, h: number, r: number) {
  const pot = Math.min(h * .3, r * 1.7)
  p.add('pot', '#ece3d3', [0, pot / 2, 0], [pot, pot, pot], 'plaster')
  p.add('cylinder', '#4d3a2a', [0, pot * .99, 0], [pot * .92, .008, pot * .92])
  const n = 22
  for (let i = 0; i < n; i++) {
    const out = (i + 1) / n
    const length = (h - pot) * (.98 - .5 * out) * (.92 + .08 * Math.sin(i * 5))
    p.at([0, pot * .97, 0], i * 2.4).add('blade', ['#5d8246', '#476f3d', '#7a9b57', '#3d6340'][i % 4],
      [0, 0, 0], [Math.min(.24 * length, r * .6), length, r * (.25 + .7 * out)], 'coat')
  }
}

// 공용 테이블은 실제 방처럼 마주 보게 붙인 학교 책상으로 보인다.
function tableModule(p: Parts, width: number, depth: number, height: number) {
  const legHeight = height - topThickness
  p.soft(maple, [0, height - topThickness / 2, 0], [width - .004, topThickness, depth - .004], 'wood', .006)
  for (const side of sides) {
    const x = side * (width / 2 - .055)
    p.soft(walnutEdge, [x, legHeight - .027, 0], [.036, .054, depth - .075], 'wood', .006)
    for (const end of sides) {
      const z = end * (depth / 2 - .055)
      p.soft(steel, [x, legHeight / 2, z], [.026, legHeight, .026], 'coat', .004)
      p.soft(rubber, [x, .018, z], [.035, .036, .035], 'coat', .005)
    }
  }
  for (const end of sides) {
    p.soft(walnutEdge, [0, legHeight - .029, end * (depth / 2 - .058)], [width - .12, .051, .023], 'wood', .003)
  }
}

function tables(room: Parts) {
  for (const top of WORKTOPS) {
    const p = room.named(top.id)
    const { x, z } = centerOf(top.area)
    const spanX = top.area.maxX - top.area.minX
    const spanZ = top.area.maxZ - top.area.minZ
    p.spot([x, .004, z], spanX + .22, spanZ + .22, .33)
    if (top.zone === 'standard' || top.zone === 'library') {
      const depth = spanX / 2
      for (const side of sides) {
        tableModule(p.at([x + side * depth / 2, 0, z], side * Math.PI / 2), spanZ, depth, top.height)
      }
      continue
    }
    const seat = seatLayout(top.seatIds[0])
    const { width, depth, height } = seat.desk
    const desk = p.at([x, 0, z], seat.yaw)
    desk.soft(walnutEdge, [0, height - topThickness / 2, 0], [width, topThickness, depth], 'wood', .006)
    for (const side of sides) {
      desk.box(walnut, [side * (width / 2 - .018), height - .05, 0], [.034, .046, depth - .045], 'wood')
    }
    desk.box(walnut, [0, height - .055, depth / 2 - .027], [width - .02, .052, .029], 'wood')
  }
}

function partitions(room: Parts) {
  for (const { id, box, kind, facing } of SEAT_PANELS) {
    const { x, z } = centerOf(box)
    const w = box.maxX - box.minX
    const d = box.maxZ - box.minZ
    const y = (box.minY + box.maxY) / 2
    const height = box.maxY - box.minY
    const board = room.named(id).at([x, 0, z], FACING_YAW[facing])
    // 옆판의 원호는 의자 쪽을 향한다. 긴 정면판의 모서리는 직선이다.
    if (kind === 'side') {
      const side = board.at([0, 0, 0], Math.PI / 2)
      side.add('panel', walnut, [0, y, 0], [Math.max(w, d), height, Math.min(w, d)], 'wood')
      side.spot([0, .003, 0], Math.max(w, d) * 1.04, Math.min(w, d) + .11, .39)
    } else {
      board.soft(walnutBack, [0, y, 0], [Math.max(w, d), height, Math.min(w, d)], 'wood', .005)
    }
  }
}

function cabinet(room: Parts, seat: SeatLayout) {
  const { minX, maxX } = seat.desk.area
  const compartments = LOCKERS.filter(({ box }) => {
    const { x } = centerOf(box)
    return minX <= x && x <= maxX
  })
  if (compartments.length === 0) return
  const area = boundsOf(compartments.map(({ box }) => box))
  const { x, z } = centerOf(area)
  const { minY, maxY } = compartments[0].box
  const p = room.named('cabinet-' + seat.id)
  const doorThickness = .028
  const depth = area.maxZ - area.minZ
  p.box(walnut, [x, (minY + maxY) / 2, z - doorThickness / 2],
    [area.maxX - area.minX, maxY - minY, depth - doorThickness], 'wood')
  for (const { number, box } of compartments) {
    const { x } = centerOf(box)
    const width = box.maxX - box.minX
    const face = p.at([x, (box.minY + box.maxY) / 2, box.maxZ])
    face.soft(walnutEdge, [0, 0, -doorThickness / 2], [width - .009, box.maxY - box.minY - .009, doorThickness], 'wood', .006)
    const pullX = (number % 2 === 0 ? -1 : 1) * Math.min(.115, width * .22)
    face.soft('#c7bab0', [pullX, -.108, .008], [.046, .009, .016], 'metal', .003)
    face.add('cylinder', '#514235', [pullX, -.081, .001], [.012, .002, .012], 'coat', [Math.PI / 2, 0, 0])
    face.sign(String(number), [0, .093, .002], .033, .018, '#e7dfcf')
  }
}

function cubicleDetails(room: Parts, seat: SeatLayout) {
  const { x, z } = centerOf(seat.desk.area)
  const { depth, height, width } = seat.desk
  const front = SEAT_PANELS.find(panel => panel.facing === seat.facing && panel.kind === 'front')!
  const number = room.named(front.id).at([x, height, z], seat.yaw)
  const plate = number.at([-width / 2 + .115, .105, -depth / 2 + .008])
  plate.soft('#e1dacf', [0, 0, 0], [.16, .075, .015], 'coat', .006)
  plate.sign(seat.id, [.026, 0, .008], .083, .039, '#352b25')
  plate.add('cylinder', '#706b63', [-.048, 0, .008], [.04, .004, .04], 'coat', [Math.PI / 2, 0, 0])
  for (const side of sides) {
    plate.add('cylinder', '#272823', [-.048 + side * .009, 0, .011], [.006, .003, .006], 'matte', [Math.PI / 2, 0, 0])
  }
}

export function furnish(room: Parts) {
  partitions(room)
  tables(room)
  for (const seat of SEAT_LAYOUTS) {
    schoolChair(room.named('chair-' + seat.id).at([seat.x, 0, seat.z], seat.yaw))
    if (seat.zone === 'focus' || seat.zone === 'window') cubicleDetails(room, seat)
    if (seat.zone === 'focus' && seat.facing === 'north') cabinet(room, seat)
  }
}

import { FACILITIES, FACING_YAW, centerOf } from '@/domain/seats'
import { plant } from './furniture'
import { Parts, sides } from './parts'

const tubing = '#585c59'
const rubber = '#303535'
const aluminum = '#a7aaa3'

function entranceDesk(p: Parts, w: number, h: number, d: number, supervisor: boolean) {
  const top = supervisor ? .043 : .031
  const frame = supervisor ? '#454644' : aluminum
  p.soft(supervisor ? '#bb8958' : '#c39260', [0, h - top / 2, 0], [w, top, d], 'wood', .008)
  if (supervisor) {
    p.box('#54534d', [0, (h - top) * .55, -d * .32], [w * .88, (h - top) * .67, .04], 'coat')
    for (const side of sides) {
      const x = side * w * .414
      p.soft(frame, [x, h * .48, -d * .13], [.064, h * .87, .07], 'coat', .006)
      p.soft(frame, [x, .033, 0], [.075, .05, d * .92], 'coat', .009)
      for (const foot of sides) p.soft(rubber, [x, .012, foot * d * .397], [.067, .024, .066], 'coat', .003)
    }
    const pages = p.at([-w * .31, h, -.07], -.16)
    pages.box('#ddd6c9', [0, .003, 0], [.22, .006, .28])
    pages.box('#f3efe3', [.004, .007, -.007], [.2, .002, .254])
    for (let line = 0; line < 5; line++) pages.box('#b2ada2', [0, .0082, -.06 + line * .023], [.15, .0004, .0015])
    return
  }

  p.box('#969992', [0, h - top - .035, -.03], [w * .88, .07, d * .74], 'coat')
  for (const side of sides) {
    const x = side * w * .375
    p.rod(frame, [x, .06, -.045], [x, h - top, -.045], .044, 'coat')
    p.rod(frame, [x, .052, -d * .4], [x, .052, d * .4], .047, 'coat')
    for (const foot of sides) p.soft(rubber, [x, .026, foot * d * .392], [.052, .052, .059], 'coat', .005)
  }
}

function supervisorChair(p: Parts, w: number, h: number, d: number) {
  const seat = .46
  const upholstery = '#535955'
  p.add('cushion', upholstery, [0, seat, .015], [w * .74, .075, d * .7], 'fabric', [0, 0, 0], .035)
  p.soft(rubber, [0, seat - .072, .012], [w * .5, .07, d * .45], 'coat')
  p.soft('#444a46', [0, h - .248, -d * .328], [w * .72, .464, .075], 'coat', .037, [.11, 0, 0])
  p.add('cushion', upholstery, [0, h - .249, -d * .265], [w * .65, .424, .045], 'fabric', [.11, 0, 0], .022)
  p.rod(tubing, [0, seat - .06, -d * .2], [0, h - .405, -d * .34], .05)
  p.rod(aluminum, [0, .14, .02], [0, seat - .095, .02], .044, 'metal')
  p.rod(rubber, [0, .065, .02], [0, .236, .02], .074)
  for (const side of sides) {
    const x = side * w * .419
    p.rod(tubing, [x * .75, seat - .025, .02], [x, .665, .02], .034)
    p.soft('#464a46', [x, .673, .014], [.064, .026, d * .55], 'coat', .012)
  }
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 2 / 5
    const x = Math.sin(angle) * w * .41
    const z = Math.cos(angle) * d * .41
    p.rod(tubing, [0, .098, .02], [x, .061, z], .04)
    p.add('cylinder', rubber, [x, .033, z], [.058, .035, .058], 'coat', [Math.PI / 2, -angle, 0])
  }
}

function soloChair(p: Parts, w: number, h: number, d: number) {
  const seat = .445
  const shell = '#586167'
  p.soft(shell, [0, seat, .012], [w * .9, .046, d * .88], 'coat', .023, [-.04, 0, 0])
  p.soft(shell, [0, h - .108, -d * .377], [w * .88, .194, .067], 'coat', .027, [.16, 0, 0])
  p.soft('#41484c', [0, h - .075, -d * .31], [w * .46, .037, .012], 'coat', .006)
  for (const side of sides) {
    const x = side * w * .326
    p.rod(aluminum, [x, seat - .02, -.05], [x, h - .145, -d * .388], .026, 'coat')
    p.rod(aluminum, [x, .054, .026], [x, seat - .02, .026], .035, 'coat')
    p.rod(aluminum, [x, .05, -d * .395], [x, .05, d * .395], .029, 'coat')
    for (const end of sides) p.add('cylinder', rubber, [x, .03, end * d * .397], [.058, .026, .058], 'coat', [0, 0, Math.PI / 2])
  }
  p.rod(aluminum, [-w * .326, .075, .07], [w * .326, .075, .07], .025, 'coat')
}

function partition(p: Parts, w: number, h: number, d: number) {
  const edge = '#42494b'
  p.box('#747e84', [0, (h + .03) / 2, 0], [w - .048, h - .078, d - .028], 'fabric')
  for (const side of sides) {
    p.soft(edge, [side * (w / 2 - .013), h / 2, 0], [.026, h, d], 'coat')
    p.soft(edge, [0, .04 + (side > 0 ? h - .058 : 0), 0], [w, .035, d], 'coat')
  }
  for (const side of sides) p.soft(edge, [side * w * .44, .017, 0], [.145, .034, d], 'coat')

  const paper = p.at([0, h - .27, (d - .028) / 2 + .004])
  const lights = paper.at([-w * .29, .033, 0])
  lights.box('#f5f3eb', [0, 0, 0], [.462, .276, .003])
  lights.sign('퇴실할 때 소등 철저', [0, .088, .002], .398, .061)
  lights.sign('개인 책상 스탠드 끄기', [0, .007, .002], .382, .035)
  lights.sign('마지막 학생은 교실 소등', [0, -.048, .002], .378, .033)
  lights.sign('퇴실 전 확인해 주세요', [0, -.105, .002], .353, .03)

  const quiet = paper.at([-w * .083, -.017, .001])
  quiet.box('#edece6', [0, 0, 0], [.287, .399, .003])
  quiet.box('#223551', [0, 0, .002], [.271, .383, .003])
  quiet.box('#e0e4e4', [0, -.043, .004], [.242, .228, .002])
  quiet.sign('절대 정숙', [0, .135, .004], .249, .073, '#f4df80')
  quiet.sign('모두의 공부를 위해', [0, .085, .004], .244, .028, '#dee4e2')
  quiet.add('cylinder', '#263f55', [0, -.016, .006], [.095, .005, .08], 'matte', [Math.PI / 2, 0, 0])
  quiet.add('cylinder', '#f4ead5', [0, -.028, .01], [.066, .004, .074], 'matte', [Math.PI / 2, 0, 0])
  quiet.soft('#263f55', [0, -.103, .008], [.106, .068, .008], 'matte', .003)
  quiet.rod('#f4ead5', [.015, -.107, .014], [.009, -.04, .014], .012, 'matte')
  quiet.sign('정숙을 지켜주세요', [0, -.166, .004], .247, .031, '#f4f4ed')

  const rules = paper.at([w * .109, -.066, 0])
  rules.box('#fcf9ee', [0, 0, 0], [.389, .464, .003])
  rules.box('#d9dfab', [0, .188, .002], [.368, .068, .003])
  rules.sign('좌석 이용 시 유의사항', [0, .185, .004], .355, .056, '#85431f')
  const guidelines = ['좌석 정리', '대화 금지', '음식물 금지', '휴대폰 무음', '소등 확인', '쓰레기 분리']
  for (let i = 0; i < guidelines.length; i++) {
    const x = (i % 2 ? 1 : -1) * .086
    const y = .103 - Math.floor(i / 2) * .096
    rules.sign(guidelines[i], [x, y, .003], .134, .033, '#f8f8e9', '#567254')
    for (let line = 0; line < 2; line++) rules.box('#b7bb9d', [x, y - .027 - line * .011, .003], [.114 - line * .023, .002, .001])
  }
  rules.box('#d9dfab', [0, -.204, .002], [.368, .031, .003])
}

function roundBin(p: Parts, w: number, h: number, d: number) {
  p.add('pot', '#194a86', [0, (h - .065) / 2, 0], [w * .96, h - .065, d * .96], 'coat')
  // 통 가장자리에 접힌 봉투와 뚜껑의 원형 홈을 겹친다.
  p.add('pot', '#a7aeb4', [0, h - .113, 0], [w * .973, .123, d * .973], 'coat')
  p.add('pot', '#154475', [0, h - .052, 0], [w, .079, d], 'coat')
  p.add('pot', '#2863a1', [0, h - .027, 0], [w * .86, .051, d * .86], 'coat')
  p.add('pot', '#183e73', [0, h - .025, 0], [w * .657, .05, d * .657], 'coat')
  p.add('pot', '#21548c', [0, h - .024, 0], [w * .57, .05, d * .57], 'coat')
  p.soft('#1b4d84', [0, h - .001, -.022], [w * .23, .035, .075], 'coat', .015)
}

function grayBin(p: Parts, w: number, h: number, d: number, id: string) {
  const body = '#565c5c'
  const dark = '#414747'
  const bag = '#c8c9c1'
  p.soft(dark, [0, (h - .11) / 2, 0], [w * .92, h - .11, d * .9], 'coat', .058)
  for (let row = 0; row < 15; row++) {
    const y = .07 + row * (h - .225) / 14
    for (const side of sides) {
      for (let column = 0; column < 6; column++) {
        const step = .118
        const offset = row % 2 ? .027 : -.025
        const across = (column - 2.5) * step + offset
        p.box(body, [w * across, y, side * d * .451], [w * .104, .024, .011], 'coat')
        p.box(body, [side * w * .462, y, d * across], [.011, .024, d * .104], 'coat')
      }
    }
  }
  p.soft(bag, [0, h - .088, 0], [w * .978, .064, d * .969], 'coat', .025)
  for (const side of sides) {
    p.soft('#aeb6b5', [side * w * .304, h - .124, d * .46], [w * .189, .05, .012], 'coat', .004, [0, 0, side * .34])
  }
  p.soft('#555d5e', [0, h - .037, 0], [w, .073, d], 'coat', .035)
  p.soft('#6a7373', [0, h - .012, 0], [w * .861, .024, d * .867], 'coat', .012)
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 9; column++) {
      if (row >= 3 && row <= 5 && column >= 3 && column <= 5) continue
      p.box(dark, [(column - 4) * w * .084, h + .0005, (row - 3.5) * d * .091], [.012, .001, .012])
    }
  }
  const tags = ['종이', '플라스틱', '일반']
  p.sign(tags[Number(id.at(-1)) - 1], [0, h + .002, .012], .121, .057, '#394544', '#eeeee5', -Math.PI / 2)
}

function mopBucket(p: Parts, w: number, h: number, d: number) {
  const green = '#116c5e'
  const bucket = h * .365
  p.add('pot', green, [0, bucket / 2, 0], [w, bucket, d], 'coat')
  p.add('pot', '#1a7868', [0, bucket - .021, 0], [w, .042, d], 'coat')
  p.add('cylinder', '#164b46', [0, bucket - .018, 0], [w * .9, .006, d * .9], 'matte')
  for (const side of sides) {
    p.soft('#146652', [side * w * .41, bucket - .047, 0], [.065, .045, .152], 'coat', .011)
    p.soft('#444e48', [side * w * .452, bucket - .046, 0], [.016, .02, .089], 'coat', .007)
  }

  p.rod(aluminum, [-.063, bucket - .028, .062], [.073, h - .137, -.123], .028, 'metal')
  p.rod('#303e41', [.073, h - .137, -.123], [.085, h - .034, -.14], .033, 'coat')
  p.rod('#85908c', [.077, bucket - .024, .05], [-.018, h - .231, -.119], .025, 'metal')
  p.rod('#b04549', [-.018, h - .231, -.119], [-.032, h - .122, -.136], .034, 'coat')
  p.rod('#8f9490', [-.104, bucket - .024, .086], [-.174, h - .4, -.083], .025, 'metal')
  p.rod('#cb6962', [-.174, h - .4, -.083], [-.185, h - .323, -.103], .034, 'coat')
  // 장대에 걸친 파란 걸레의 접힌 천 끝.
  for (let i = 0; i < 6; i++) {
    p.soft(['#154771', '#265d8b', '#34729e'][i % 3],
      [.082 + (i - 2.5) * .023, h - .164 - (i % 3) * .018, -.123 + (i % 2) * .017],
      [.043, .173 - (i % 2) * .016, .093], 'fabric', .014, [.24, 0, -.16 + i * .058])
  }
}

function radiator(p: Parts, w: number, h: number, d: number) {
  const cover = '#d1d1c7'
  const grille = '#414647'
  p.soft(cover, [0, h * .475, 0], [w, h * .95, d], 'coat', .018)
  p.box(grille, [0, h * .95, -.008], [w * .922, h * .085, d * .72])
  p.box(grille, [0, h * .744, d * .497], [w * .92, h * .267, .006])
  for (let i = 0; i < 54; i++) {
    const x = (i - 26.5) * w * .0169
    p.box('#666d6d', [x, h * .995, -.008], [.011, .006, d * .724], 'coat')
    p.box('#666d6d', [x, h * .744, d * .509], [.011, h * .268, .005], 'coat')
  }
  p.box('#b0b4ae', [0, h * .61, d * .505], [w * .93, .016, .008], 'coat')
  for (const side of sides) p.soft('#a7aaa4', [side * w * .407, .034, 0], [.066, .068, d * .854], 'coat')
}

export function facilities(room: Parts) {
  for (const { id, box, facing, kind } of FACILITIES) {
    // 수납장은 책상 조립과 함께 그린다.
    if (kind === 'locker-bank') continue
    const { x, z } = centerOf(box)
    const across = facing === 'east' || facing === 'west'
    const width = box.maxX - box.minX
    const depth = box.maxZ - box.minZ
    const p = room.named(id).at([x, box.minY, z], FACING_YAW[facing] + Math.PI)
    const w = across ? depth : width
    const d = across ? width : depth
    const h = box.maxY - box.minY

    switch (kind) {
      case 'supervisor-desk': entranceDesk(p, w, h, d, true); break
      case 'solo-desk': entranceDesk(p, w, h, d, false); break
      case 'supervisor-chair': supervisorChair(p, w, h, d); break
      case 'solo-chair': soloChair(p, w, h, d); break
      case 'partition': partition(p, w, h, d); break
      case 'blue-bin': roundBin(p, w, h, d); break
      case 'gray-bin': grayBin(p, w, h, d, id); break
      case 'mop-bucket': mopBucket(p, w, h, d); break
      case 'radiator': radiator(p, w, h, d); break
      case 'plant': plant(p, h, Math.min(w, d) * .43); break
    }
    p.spot([0, .008, 0], w * 1.25 + .1, d * 1.25 + .1, .55)
  }
}

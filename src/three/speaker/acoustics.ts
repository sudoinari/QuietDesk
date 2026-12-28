import * as T from 'three'
import { across, block, disc, finish, mesh, panel, plate, rim, surface, turned } from './geometry'
import type { XYZ } from './parts'

const pi = Math.PI
const graphite = 0x272e37
const steel = 0xa9b2bf

// 6개의 살 사이를 비워 뒤에서 코일과 자석이 보이게 한다.
export function driver(g: T.Group) {
  const black = finish(0x14181e, 0.1, 0.62), basket = finish(0x4b5562, 0.6, 0.45)
  const copper = finish(0xd98a48, 0.75, 0.36), alloy = finish(0xb9c3cd, 0.82, 0.4)
  disc(g, black, 12, 9, [0, 0, -24.5])
  disc(g, basket, 12.6, 1.4, [0, 0, -29.7])
  disc(g, basket, 13, 1.8, [0, 0, -19.1])
  for (let j = 0; j < 9; j++) rim(g, copper, 8, 0.37, [0, 0, -17.8 + j * 0.73])
  // 살은 울림통 구멍(반지름 22mm)보다 좁게 끝나 앞에서 끼워 넣을 수 있다.
  for (let j = 0; j < 6; j++) {
    const a = j * pi / 3
    mesh(g, surface(8, 8, (u, v) => {
      const t = a + (u - 0.5) * (0.42 - 0.16 * v), r = 11.6 + v * 9.2
      return [r * Math.cos(t), r * Math.sin(t), -18.4 + v * 17.2]
    }), basket)
  }
  // 테두리는 판 앞면에 얹히고, 안쪽 턱만 구멍 안으로 들어간다.
  mesh(g, turned([[19.6, -2.2], [21.3, -2.2], [21.3, 0], [23.7, 0], [24, 0.3], [24, 1], [23.6, 1.5], [19.6, 1.5], [19.6, -2.2]]), basket)
  rim(g, copper, 21.7, 0.61, [0, 0, 1.63])
  // 콘을 테두리에 잇는 고무 주름이다.
  mesh(g, turned(Array.from({ length: 13 }, (_, i): [number, number] =>
    [17.6 + 3.6 * i / 12, 1.05 + 1.5 * Math.sin(pi * i / 12)])), black)
  // 안으로 들어가는 금속 콘에 동심원 골을 내 빛이 번갈아 반사되게 한다.
  const profile: [number, number][] = []
  for (let j = 0; j <= 65; j++) {
    const f = j / 65
    profile.push([5 + 12.8 * f, -6 + 7.1 * f ** 1.4 + 0.16 * Math.sin(f * 13 * pi)])
  }
  mesh(g, turned(profile), alloy)
  const dome = mesh(g, new T.SphereGeometry(6.25, 48, 16, 0, pi * 2, 0, pi / 2).rotateX(pi / 2), alloy, [0, 0, -5.5])
  dome.scale.z = 0.7
  rim(g, copper, 6.18, 0.39, [0, 0, -4.9])
  for (let i = 0; i < 4; i++) {
    const a = i * pi / 2 + pi / 4
    const x = 22.95 * Math.cos(a), y = 22.95 * Math.sin(a)
    disc(g, alloy, 0.8, 0.4, [x, y, 1.6])
    disc(g, black, 0.42, 0.14, [x, y, 1.8])
  }
  // 배선을 꽂는 단자대다. 오른쪽 드라이버는 반 바퀴 돌려 단자가 기판을 보게 한다.
  block(g, black, [2.6, 7, 5], [18.9, 0, -8], 0.4)
  for (const y of [-1.8, 1.8]) block(g, copper, [1.4, 1.3, 0.4], [20.7, y, -8])
}

// 반원형 등뼈와 긴 지지대가 몸체를, 가운데 받침들이 기판·마이크·전지·단자를 받친다.
export function frame(g: T.Group, [width, height]: XYZ) {
  const alloy = finish(0x6d7885, 0.55, 0.5), dark = finish(0x2b323b, 0.2, 0.62)
  for (const x of [1 - width / 2, -32, 0, 32, width / 2 - 1]) {
    const arch = new T.TorusGeometry(height / 2 - 0.94, 0.94, 8, 72, pi)
    mesh(g, arch.rotateZ(pi / 2).rotateY(-pi / 2), alloy, [x, 0, 0])
  }
  for (const angle of [-1.54, -0.74, 0, 0.74, 1.54]) {
    const rail = block(g, alloy, [width, 3, 1.25], [0, 37.65 * Math.sin(angle), -37.65 * Math.cos(angle)], 0.5)
    rail.rotation.x = angle
  }
  for (const side of [-1, 1]) {
    // 기판 받침: 뒤쪽 등뼈에서 앞으로 뻗은 막대, 세로판, 네 모서리의 기둥
    block(g, dark, [6.4, 34, 1.6], [side * 28, 10, 5.2], 0.4)
    for (const y of [-3.6, 23.6]) {
      const back = Math.sqrt(37.4 ** 2 - y ** 2)
      block(g, dark, [1.8, 3, back + 5.5], [side * 30.7, y, (5.5 - back) / 2], 0.3)
      disc(g, alloy, 1.6, 2.4, [side * 26.6, y, 7])
    }
    // 전지 받침: 두 원통의 아랫면을 따라 파낸 안장
    const saddle = new T.Shape()
    for (let i = 0; i <= 24; i++) {
      const a = -17 + 32 * i / 24, y = -Math.sqrt(37.1 ** 2 - a * a)
      if (i === 0) saddle.moveTo(a, y)
      else saddle.lineTo(a, y)
    }
    for (let i = 48; i >= 0; i--) {
      const a = -17 + 32 * i / 48
      const cradle = [-10, 8].map(c => Math.sqrt(Math.max(0, 8.8 ** 2 - (a - c) ** 2)))
      saddle.lineTo(a, -18 - Math.max(1.6, ...cradle))
    }
    across(g, dark, saddle, side * 17, 3)
    // 마이크 기판을 위쪽 지지대에 매다는 기둥
    disc(g, alloy, 0.8, 3.4, [-26 + side * 4.4, 35.75, -0.6]).rotation.x = pi / 2
    // 충전 단자 선반을 뒤쪽 지지대에 거는 팔
    block(g, dark, [1.2, 8.6, 1.4], [19 + side * 8.7, -5.2, -36.6], 0.2)
  }
  block(g, dark, [18.6, 1.2, 8.8], [19, -8.85, -32.6], 0.3)
}

// 옆에서 보면 D자다. 둥근 벽, 평평한 앞판, 안쪽 칸막이가 한 통을 이룬다.
export function chamber(g: T.Group, [width, height]: XYZ) {
  const wall = finish(0x363f4a, 0.12, 0.66), edge = finish(0x6f7982, 0.45, 0.5), rubber = finish(0x11151a, 0, 0.8)
  const outer = height / 2, inner = outer - 1.4, inside = width / 2
  const shell = new T.Shape()
  const a = Math.acos(-18.2 / outer), b = Math.acos(-18.2 / inner)
  shell.absarc(0, 0, outer, -a, a, false)
  shell.absarc(0, 0, inner, b, -b, true)
  across(g, wall, shell, -0.7, width - 1.4)
  // 칸막이에는 드라이버 배선이 지나갈 구멍이 있다.
  const c = Math.acos(-20.6 / outer)
  const divider = new T.Shape().absarc(0, 0, outer, -c, c, false) as T.Shape
  divider.holes.push(new T.Path().absarc(-13, 4, 3.1, 0, pi * 2, true) as T.Path)
  across(g, wall, divider, inside - 0.7, 1.4)
  rim(g, rubber, 3.2, 0.45, [inside, 4, 13]).rotation.y = pi / 2
  // 드라이버와 같은 중심에 구멍을 뚫어 분해해도 통로가 보인다.
  const front = panel(width - 0.6, 62.4, 3)
  front.holes.push(new T.Path().absarc(0, 4, 22, 0, pi * 2, true) as T.Path)
  plate(g, wall, front, 2.1, [0, 0, 18.5], 0.3)
  rim(g, edge, 24.9, 0.4, [0, 4, 20.9])
  for (const x of [-20.8, 20.8]) {
    for (const y of [-16.8, 24.8]) {
      disc(g, edge, 1.42, 0.6, [x, y, 21.1])
      block(g, rubber, [1.67, 0.47, 0.2], [x, y, 21.38]).rotation.z = pi / 4
    }
  }
}

// 통 안쪽의 둥근 벽을 따라 붙인 물결 모양 흡음재다. 바깥 면은 매끈하고 안쪽 면만 울퉁불퉁하다.
export function damping(g: T.Group, [width]: XYZ) {
  const foam = finish(0x59626d, 0, 0.97)
  const geometry = new T.BoxGeometry(width, 1, 1, 50, 1, 45)
  const pos = geometry.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), along = pos.getZ(i) + 0.5
    const t = -1.95 + 1.5 * along
    const bump = 0.5 + 0.5 * Math.cos(10 * pi * x / width) * Math.cos(9 * pi * along)
    const r = pos.getY(i) < 0 ? 34.9 : 32.4 - 2.6 * bump
    pos.setXYZ(i, x, r * Math.sin(t), -r * Math.cos(t))
  }
  geometry.computeVertexNormals()
  mesh(g, geometry, foam)
}

export function microphone(g: T.Group) {
  block(g, finish(0x194341), [12, 1.4, 9], [0, -1.7, 0], 0.6)
  block(g, finish(0xcf9548, 0.7, 0.38), [7, 3.2, 5], [0, 0.6, 0], 0.5)
  disc(g, finish(graphite), 1.06, 0.32, [0, 2.18, 0]).rotation.x = pi / 2
  for (const x of [-5, 5]) disc(g, finish(steel, 0.6), 0.6, 0.3, [x, -0.95, 1.6]).rotation.x = pi / 2
}

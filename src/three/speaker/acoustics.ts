import * as T from 'three'
import { block, disc, finish, mesh, panel, plate, rim, surface, turned } from './geometry'

import type { XYZ } from './parts'

const pi = Math.PI
const graphite = 0x272e37
const steel = 0xa9b2bf

// 6개의 살 사이를 비워 뒤에서 코일과 자석이 보이게 한다.
export function driver(g: T.Group) {
  const black = finish(0x11151c, 0.22, 0.46), basket = finish(0x495361, 0.66, 0.37)
  const copper = finish(0xe1944f, 0.72, 0.29), alloy = finish(0xc4ced8, 0.81, 0.34)
  disc(g, black, 12, 9, [0, 0, -24.5])
  disc(g, basket, 12.6, 1.4, [0, 0, -29.7])
  disc(g, basket, 13, 1.8, [0, 0, -19.1])
  for (let j = 0; j < 9; j++) rim(g, copper, 8, 0.37, [0, 0, -17.8 + j * 0.73])
  for (let j = 0; j < 6; j++) {
    const a = j * pi / 3
    mesh(g, surface(8, 8, (u, v) => {
      const t = a + (u - 0.5) * (0.42 - 0.16 * v)
      const r = 11.6 + v * 10.4
      return [r * Math.cos(t), r * Math.sin(t), -18.4 + v * 18.4]
    }), basket)
  }
  mesh(g, turned([[20, -2], [23, -2], [24, -0.6], [24, 1], [23.6, 1.5], [20, 1.5], [20, -2]]), basket)
  rim(g, copper, 21.7, 0.61, [0, 0, 1.63])
  rim(g, black, 18.95, 1.98, [0, 0, 0.95])
  // 안으로 들어가는 금속 콘에 동심원 골을 내 빛이 번갈아 반사되게 한다.
  const profile: [number, number][] = []
  for (let j = 0; j <= 96; j++) {
    const f = j / 96
    profile.push([5 + 12.8 * f, -6 + 7.1 * f ** 1.4 + 0.16 * Math.sin(f * 13 * pi)])
  }
  mesh(g, turned(profile), alloy)
  const dome = mesh(g, new T.SphereGeometry(6.25, 48, 24), alloy, [0, 0, -5.5])
  dome.scale.z = 0.84
  rim(g, copper, 6.18, 0.39, [0, 0, -4.35])
  for (let i = 0; i < 4; i++) {
    const a = i * pi / 2 + pi / 4
    const x = 23 * Math.cos(a), y = 23 * Math.sin(a)
    disc(g, alloy, 0.88, 0.4, [x, y, 1.64])
    disc(g, black, 0.45, 0.18, [x, y, 1.84])
  }
}

// 반원형 등뼈와 길게 뻗은 지지대를 교차시킨다.
export function frame(g: T.Group, [width, height]: XYZ) {
  const alloy = finish(0x768392, 0.69, 0.48)
  for (const x of [1 - width / 2, -32, 0, 32, width / 2 - 1]) {
    const arch = new T.TorusGeometry(height / 2 - 0.94, 0.94, 8, 72, pi)
    mesh(g, arch.rotateZ(pi / 2).rotateY(-pi / 2), alloy, [x, 0, 0])
  }
  for (const angle of [-1.54, -0.74, 0, 0.74, 1.54]) {
    const rail = block(g, alloy, [width, 3, 1.25], [0, 37.65 * Math.sin(angle), -37.65 * Math.cos(angle)], 0.5)
    rail.rotation.x = angle
  }
}

export function chamber(g: T.Group, [width, height]: XYZ) {
  const wall = finish(0x38414d, 0.26, 0.61), edge = finish(0x6f7982, 0.45, 0.47)
  // 드라이버와 같은 중심에 구멍을 뚫어 분해해도 통로가 보인다.
  const shape = panel(width - 1.2, 49, 4)
  const hole = new T.Path()
  hole.absarc(0, 0, 21.95, 0, pi * 2, true)
  shape.holes.push(hole)
  plate(g, wall, shape, 2, [0, 4, 18.6], 0.32)
  rim(g, edge, 22.9, 0.64, [0, 4, 20.96])
  for (const x of [-20.5, 20.5]) {
    for (const y of [-16.5, 24.5]) {
      disc(g, edge, 1.42, 0.72, [x, y, 21])
      block(g, finish(0x141920), [1.67, 0.47, 0.3], [x, y, 21.3]).rotation.z = pi / 4
    }
  }
  mesh(g, surface(2, 90, (u, v) => {
    const t = -2.12 + 4.24 * v
    return [(u - 0.5) * (width - 1), (height / 2 - 0.5) * Math.sin(t), -(height / 2 - 0.5) * Math.cos(t)]
  }), wall)
  const sign = -Math.sign(g.position.x)
  disc(g, wall, 36.6, 1.4, [sign * 24, 0, 0]).rotation.y = pi / 2
  rim(g, edge, 35.8, 0.87, [sign * 24, 0, 0]).rotation.y = pi / 2
}

export function damping(g: T.Group, [width, height, depth]: XYZ) {
  const foam = finish(0x515965, 0, 0.97)
  // 입구 쪽이 조금 더 높은 물결 모양 흡음재다.
  mesh(g, surface(64, 44, (u, v) => [
    width * (u - 0.5), height * ((v - 0.5) / 2 + 0.25 * Math.cos(12 * pi * u) * Math.sin(9 * pi * v)), depth * (v - 0.5),
  ]), foam)
}

export function microphone(g: T.Group) {
  block(g, finish(0x194341), [12, 1.4, 9], [0, -1.7, 0], 0.6)
  block(g, finish(0xd99944, 0.7, 0.3), [7, 3.2, 5], [0, 0.6, 0], 0.5)
  disc(g, finish(graphite), 1.06, 0.32, [0, 2.18, 0]).rotation.x = pi / 2
  for (const x of [-5, 5]) disc(g, finish(steel, 0.6), 0.68, 0.4, [x, -0.9, 0]).rotation.x = pi / 2
}

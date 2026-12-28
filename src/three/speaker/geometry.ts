import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { XYZ } from './parts'

export function finish(color: number, metalness = 0, roughness = 0.6) {
  return new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide })
}

export type Paint = ReturnType<typeof finish>

export function mesh(group: T.Group, geometry: T.BufferGeometry, paint: Paint | Paint[], at: XYZ = [0, 0, 0]) {
  const object = new T.Mesh(geometry, paint)
  object.position.set(...at)
  group.add(object)
  return object
}

export function block(group: T.Group, paint: Paint, size: XYZ, at: XYZ, radius = 0) {
  return mesh(group, radius ? new RoundedBoxGeometry(...size, 2, radius) : new T.BoxGeometry(...size), paint, at)
}

// 원판과 테는 기본적으로 정면을 향한다. 전체 그룹을 돌리면 옆면에도 쓸 수 있다.
export function disc(group: T.Group, paint: Paint, radius: number, depth: number, at: XYZ) {
  const geometry = new T.CylinderGeometry(radius, radius, depth, radius > 5 ? 96 : 20)
  return mesh(group, geometry.rotateX(Math.PI / 2), paint, at)
}

export function rim(group: T.Group, paint: Paint, radius: number, wire: number, at: XYZ) {
  return mesh(group, new T.TorusGeometry(radius, wire, 10, radius > 5 ? 96 : 24), paint, at)
}

export function cord(group: T.Group, paint: Paint, points: XYZ[], width: number, closed = false) {
  const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), closed)
  return mesh(group, new T.TubeGeometry(path, Math.max(closed ? 84 : 24, points.length * 2), width, 8, closed), paint)
}

// 격자의 각 점을 직접 옮겨 두 삼각형씩 잇는다. u, v는 각 방향의 진행 비율이다.
export function surface(columns: number, rows: number, point: (u: number, v: number) => XYZ) {
  const coords: number[] = [], uv: number[] = [], faces: number[] = []
  for (let y = 0; y <= rows; y++) {
    for (let x = 0; x <= columns; x++) {
      const u = x / columns, v = y / rows
      coords.push(...point(u, v))
      uv.push(u, v)
      if (x === columns || y === rows) continue
      const a = y * (columns + 1) + x, b = a + columns + 1
      faces.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(faces)
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  return geo
}

// (반지름, 깊이)로 그린 단면을 한 바퀴 돌려 금속이나 고무의 굴곡을 만든다.
export function turned(profile: [number, number][]) {
  const geo = new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), 112)
  return geo.rotateX(Math.PI / 2)
}

export function panel(width: number, height: number, radius: number) {
  const s = new T.Shape(), w = width / 2, h = height / 2
  s.moveTo(-w + radius, -h)
  s.lineTo(w - radius, -h).quadraticCurveTo(w, -h, w, -h + radius)
  s.lineTo(w, h - radius).quadraticCurveTo(w, h, w - radius, h)
  s.lineTo(-w + radius, h).quadraticCurveTo(-w, h, -w, h - radius)
  s.lineTo(-w, -h + radius).quadraticCurveTo(-w, -h, -w + radius, -h)
  return s
}

export function plate(group: T.Group, paint: Paint, shape: T.Shape, depth: number, at: XYZ, bevel = 0.2) {
  return mesh(group, new T.ExtrudeGeometry(shape, {
    depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 24,
  }), paint, at)
}

import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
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
  return mesh(group, new T.TorusGeometry(radius, wire, 8, radius > 12 ? 96 : radius > 5 ? 48 : 20), paint, at)
}

export function cord(group: T.Group, paint: Paint, points: XYZ[], width: number) {
  const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
  return mesh(group, new T.TubeGeometry(path, Math.max(12, points.length * 2), width, 8), paint)
}

type SurfaceOptions = {
  // 처음과 끝이 만나는 방향이다. 이음매의 법선을 평균 내 밝기가 끊기지 않게 한다.
  loop?: 'u' | 'v' | 'uv'
  // 참을 돌려준 칸은 비워 구멍을 만든다.
  hole?: (u: number, v: number) => boolean
}

// 격자의 각 점을 직접 옮겨 두 삼각형씩 잇는다. u, v는 각 방향의 진행 비율이다.
export function surface(
  columns: number, rows: number, point: (u: number, v: number) => XYZ, { loop = undefined, hole }: SurfaceOptions = {},
) {
  const coords: number[] = [], uv: number[] = [], faces: number[] = []
  for (let y = 0; y <= rows; y++) {
    for (let x = 0; x <= columns; x++) {
      const u = x / columns, v = y / rows
      coords.push(...point(u, v))
      uv.push(u, v)
      if (x === columns || y === rows || hole?.((x + 0.5) / columns, (y + 0.5) / rows)) continue
      const a = y * (columns + 1) + x, b = a + columns + 1
      faces.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(faces)
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  const normal = geo.getAttribute('normal'), a = new T.Vector3(), b = new T.Vector3()
  const weld = (i: number, j: number) => {
    a.fromBufferAttribute(normal, i).add(b.fromBufferAttribute(normal, j)).normalize()
    normal.setXYZ(i, a.x, a.y, a.z)
    normal.setXYZ(j, a.x, a.y, a.z)
  }
  if (loop?.includes('u')) for (let y = 0; y <= rows; y++) weld(y * (columns + 1), y * (columns + 1) + columns)
  if (loop?.includes('v')) for (let x = 0; x <= columns; x++) weld(x, rows * (columns + 1) + x)
  return geo
}

// (반지름, 깊이)로 그린 단면을 한 바퀴 돌려 금속이나 고무의 굴곡을 만든다.
export function turned(profile: [number, number][]) {
  const geo = new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), 72)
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
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 24,
  }), paint, at)
}

// 옆에서 본 단면을 x 방향으로 밀어 낸다. 도형의 가로축은 뒤쪽(-z), 세로축은 위쪽(y)이다.
export function across(group: T.Group, paint: Paint, shape: T.Shape, x: number, width: number) {
  const geometry = new T.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, curveSegments: 72 })
  return mesh(group, geometry.rotateY(Math.PI / 2), paint, [x - width / 2, 0, 0])
}

// 알약 모양 덮개다. profile은 (가장자리까지의 비율, 높이)이고 마지막에 몸통 곡면까지 옆면을 내린다.
export function pill(
  group: T.Group, paint: Paint, length: number, depth: number,
  profile: [number, number][], floor: (z: number) => number, x = 0,
) {
  const radius = depth / 2, half = length / 2 - radius
  return mesh(group, surface(profile.length, 64, (u, v) => {
    // 오른쪽 반원과 왼쪽 반원을 차례로 돌면 두 긴 변은 자동으로 이어진다.
    const step = Math.round(v * 64), right = step < 32 || step === 64
    const angle = right ? (step === 64 ? -Math.PI / 2 : (step / 31 - 0.5) * Math.PI) : ((step - 32) / 31 + 0.5) * Math.PI
    const i = Math.round(u * profile.length), last = i === profile.length
    const s = last ? 1 : profile[i][0]
    const z = -radius * s * Math.sin(angle)
    return [(right ? half : -half) + radius * s * Math.cos(angle), last ? floor(z) : profile[i][1], z]
  }), paint, [x, 0, 0])
}

// xy 평면의 고리 경로를 따라 납작한 끈을 만든다. 끈의 폭은 z 방향이다.
export function band(group: T.Group, paint: Paint, path: [number, number][], width: number, thickness: number) {
  const curve = new T.CatmullRomCurve3(path.map(([x, y]) => new T.Vector3(x, y, 0)), true)
  const round = (n: number) => Math.sign(n) * Math.abs(n) ** 0.55
  return mesh(group, surface(20, 96, (u, v) => {
    const p = curve.getPointAt(v % 1), t = curve.getTangentAt(v % 1), a = u * Math.PI * 2
    const out = round(Math.cos(a)) * thickness / 2
    return [p.x + t.y * out, p.y - t.x * out, round(Math.sin(a)) * width / 2]
  }, { loop: 'uv' }), paint)
}

// 여러 재질을 쓰는 돌출 도형을 재질별 기하로 나눈다.
function split(geometry: T.BufferGeometry, materials: T.Material[]) {
  return geometry.groups.map(({ start, count, materialIndex }) => {
    const piece = new T.BufferGeometry()
    for (const [name, data] of Object.entries(geometry.attributes)) {
      const { array, itemSize } = data as T.BufferAttribute
      piece.setAttribute(name, new T.Float32BufferAttribute(array.slice(start * itemSize, (start + count) * itemSize), itemSize))
    }
    return [piece, materials[materialIndex ?? 0] as Paint] as const
  })
}

// 한 부품 안에서 재질이 같은 조각을 하나로 합쳐 그리기 호출 수를 줄인다.
export function compact(group: T.Group) {
  group.updateMatrixWorld(true)
  const inverse = group.matrixWorld.clone().invert()
  const buckets = new Map<string, { paint: Paint, pieces: T.BufferGeometry[] }>()
  group.traverse(object => {
    if (!(object instanceof T.Mesh)) return
    const geometry = object.geometry as T.BufferGeometry
    const matrix = inverse.clone().multiply(object.matrixWorld)
    const pieces = Array.isArray(object.material)
      ? split(geometry, object.material) : [[geometry, object.material as Paint] as const]
    for (const [piece, paint] of pieces) {
      piece.applyMatrix4(matrix)
      piece.clearGroups()
      if (!piece.index) piece.setIndex(Array.from({ length: piece.getAttribute('position').count }, (_, i) => i))
      // 이름이 같은 인쇄는 같은 그림이므로 한 장만 쓴다.
      const key = [paint.color.getHex(), paint.metalness, paint.roughness, paint.emissive.getHex(), paint.side,
        paint.map?.name ?? '', paint.normalMap?.uuid ?? ''].join()
      const bucket = buckets.get(key) ?? { paint, pieces: [] }
      bucket.pieces.push(piece)
      buckets.set(key, bucket)
    }
  })
  group.clear()
  for (const { paint, pieces } of buckets.values()) {
    const merged = pieces.length > 1 ? mergeGeometries(pieces) : pieces[0]
    if (!merged) throw new Error('합칠 수 없는 기하가 있습니다: ' + group.name)
    mesh(group, merged, paint)
  }
}

import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type XYZ = [number, number, number]
export const sides = [-1, 1]
export const oak = '#e2ba88'
export const ink = '#243638'
export const cream = '#f9f3e7'
export const pine = '#205e55'
export const brass = '#bf9057'

// 같은 씨앗에서 나뭇결을 그려 시점을 바꿔도 무늬가 그대로 남는다.
function texture(kind: 'wood' | 'shade' | 'felt') {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(512, 512)
  let seed = 127
  const noise = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const i = (y * 512 + x) * 4
      const grain = y + Math.sin(x / 57 + y / 28) * 1.9 + Math.sin(x / 20 + y / 40) * .45
      const v = kind === 'wood'
        ? 236 + 6 * Math.sin(grain * .38) + 7 * Math.sin(grain * 1.62) + 12 * (noise() - .5)
        : kind === 'felt' ? 220 + noise() * 35 : 255
      pixels.data.fill(v, i, i + 3)
      pixels.data[i + 3] = kind === 'shade'
        ? 255 * Math.max(0, 1 - ((x - 256) ** 2 + (y - 256) ** 2) / 65536) ** 2 : 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// 일반석 옆판은 위쪽 모서리만 큰 원호로 깎는다.
function panel() {
  const edge = new T.Shape()
  edge.moveTo(-.5, -.5)
  edge.lineTo(.5, -.5)
  edge.lineTo(.5, .33)
  edge.quadraticCurveTo(.5, .5, .22, .5)
  edge.lineTo(-.22, .5)
  edge.quadraticCurveTo(-.5, .5, -.5, .33)
  return new T.ExtrudeGeometry(edge, { bevelEnabled: false, depth: 1 }).center()
}

// 등받이 양끝이 등을 감싸도록 앞으로 휜다.
function chairBack() {
  const back = new RoundedBoxGeometry(1, 1, 1, 3, .14)
  const p = back.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - 6 * p.getX(i) ** 2)
  back.computeVertexNormals()
  return back
}

function shapes() {
  return {
    box: new T.BoxGeometry(),
    round: new RoundedBoxGeometry(1, 1, 1, 2, .12),
    panel: panel(),
    back: chairBack(),
    cylinder: new T.CylinderGeometry(.5, .5, 1, 20),
    pot: new T.CylinderGeometry(.5, .36, 1, 24),
    oval: new T.SphereGeometry(.5, 14, 10),
    plane: new T.PlaneGeometry(),
  }
}

function materials() {
  const shade = texture('shade')
  return {
    matte: new T.MeshStandardMaterial({ roughness: .82 }),
    wood: new T.MeshStandardMaterial({ map: texture('wood'), roughness: .58 }),
    fabric: new T.MeshStandardMaterial({ map: texture('felt'), roughness: 1 }),
    metal: new T.MeshStandardMaterial({ metalness: .38, roughness: .34 }),
    glass: new T.MeshStandardMaterial({ transparent: true, opacity: .15, depthWrite: false, roughness: .18 }),
    light: new T.MeshBasicMaterial(),
    shade: new T.MeshBasicMaterial({ map: shade, transparent: true, opacity: .41, depthWrite: false }),
    glow: new T.MeshBasicMaterial({ map: shade, transparent: true, opacity: .36, depthWrite: false, blending: T.AdditiveBlending }),
  }
}

type Shape = keyof ReturnType<typeof shapes>
type Finish = keyof ReturnType<typeof materials>
type Part = { shape: Shape; finish: Finish; matrix: T.Matrix4; color: string }
type Sign = { text: string; matrix: T.Matrix4; color: string; background?: string }

function transform(position: XYZ, size: XYZ, rotation: XYZ) {
  const q = new T.Quaternion().setFromEuler(new T.Euler(...rotation, 'YXZ'))
  return new T.Matrix4().compose(new T.Vector3(...position), q, new T.Vector3(...size))
}

// 한 가구의 중심과 방향을 정하면 나머지는 가구 기준의 거리만 적으면 된다.
export class Parts {
  constructor(
    readonly pieces: Part[] = [],
    readonly signs: Sign[] = [],
    private readonly basis = new T.Matrix4(),
  ) {}

  at(position: XYZ, yaw = 0) {
    const local = transform(position, [1, 1, 1], [0, yaw, 0])
    return new Parts(this.pieces, this.signs, local.premultiply(this.basis))
  }

  add(shape: Shape, color: string, position: XYZ, size: XYZ, finish: Finish = 'matte', rotation: XYZ = [0, 0, 0]) {
    this.pieces.push({ shape, color, finish, matrix: transform(position, size, rotation).premultiply(this.basis) })
  }

  box(color: string, position: XYZ, size: XYZ, finish: Finish = 'matte') {
    this.add('box', color, position, size, finish)
  }

  spot(position: XYZ, w: number, d: number, glow = false, vertical = false) {
    this.add('plane', glow ? '#ffd48d' : '#3b261b', position, [w, d, 1], glow ? 'glow' : 'shade',
      [vertical ? 0 : -Math.PI / 2, 0, 0])
  }

  sign(text: string, position: XYZ, w: number, h: number, color = ink, background?: string, pitch = 0) {
    const matrix = transform(position, [w, h, 1], [pitch, 0, 0]).premultiply(this.basis)
    this.signs.push({ text, matrix, color, background })
  }
}

// 모든 글자를 한 장에 나눠 그린 뒤 각 표지판에는 해당 칸만 보여 준다.
export function lettering(signs: Sign[]) {
  if (typeof document === 'undefined' || !signs.length) return null
  const canvas = document.createElement('canvas')
  const columns = 8
  canvas.width = columns * 256
  canvas.height = Math.ceil(signs.length / columns) * 96
  const ctx = canvas.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const faces = signs.map(({ text, matrix, color, background }, i) => {
    const x = (i % columns) * 256
    const y = Math.floor(i / columns) * 96
    if (background) {
      ctx.fillStyle = background
      ctx.beginPath()
      ctx.roundRect(x + 3, y + 3, 250, 90, 20)
      ctx.fill()
    }
    ctx.fillStyle = color
    ctx.font = 'bold 68px sans-serif'
    ctx.fillText(text, x + 128, y + 52, 225)
    const face = new T.PlaneGeometry().applyMatrix4(matrix)
    const uv = face.attributes.uv
    for (let j = 0; j < uv.count; j++) {
      uv.setXY(j, (x + uv.getX(j) * 256) / canvas.width, 1 - (y + (1 - uv.getY(j)) * 96) / canvas.height)
    }
    return face
  })
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const mesh = new T.Mesh(mergeGeometries(faces), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
  faces.forEach(face => face.dispose())
  return mesh
}

// 모양과 재질이 같으면 위치·크기·색만 다르게 한 번에 그린다.
export function buildBatches() {
  const geometry = shapes()
  const paint = materials()
  const meshes: T.InstancedMesh[] = []
  const labels: NonNullable<ReturnType<typeof lettering>>[] = []
  function assemble(parts: Parts) {
    const group = new T.Group()
    const batches = new Map<string, Part[]>()
    for (const part of parts.pieces) {
      const key = part.shape + '-' + part.finish
      if (!batches.has(key)) batches.set(key, [])
      batches.get(key)!.push(part)
    }
    for (const [name, items] of batches) {
      const { shape, finish } = items[0]
      const mesh = new T.InstancedMesh(geometry[shape], paint[finish], items.length)
      mesh.name = name
      items.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, new T.Color(color))
      })
      group.add(mesh)
      meshes.push(mesh)
    }
    const label = lettering(parts.signs)
    if (label) {
      labels.push(label)
      group.add(label)
    }
    return group
  }
  function dispose() {
    meshes.forEach(mesh => mesh.dispose())
    Object.values(geometry).forEach(item => item.dispose())
    const paints = [...Object.values(paint), ...labels.map(label => label.material)]
    new Set(paints.map(item => item.map)).forEach(map => map?.dispose())
    paints.forEach(item => item.dispose())
    labels.forEach(label => label.geometry.dispose())
  }
  return { assemble, dispose }
}

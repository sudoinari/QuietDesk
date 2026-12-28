import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type XYZ = [number, number, number]
export const sides = [-1, 1]
export const oak = '#dfbf98'
export const ink = '#2b3a3b'
export const cream = '#f6f0e4'
export const pine = '#23665c'
export const brass = '#c39a62'
export const wall = '#f3ece0'

// soft: 모서리를 미터 단위로 둥글린 상자, back: 휜 등받이, panel: 한쪽 위만 둥근 판, blade: 잎, plane: 얇은 판
export type Shape = 'box' | 'soft' | 'cushion' | 'back' | 'panel' | 'cylinder' | 'pot' | 'blade' | 'plane'
export type Finish = 'matte' | 'coat' | 'wood' | 'fabric' | 'plaster' | 'stone' | 'acoustic' | 'metal' | 'light' | 'glass' | 'shade' | 'glow' | 'leaf'

export interface Part {
  readonly shape: Shape
  readonly finish: Finish
  readonly color: string
  readonly matrix: T.Matrix4
  /** soft는 모서리 반지름(m), shade와 glow는 진하기 */
  readonly amount: number
  /** 어느 가구에 속하는지. 검사에서 가구별 크기를 잴 때 쓴다. */
  readonly owner: string
}
export interface Sign { text: string; matrix: T.Matrix4; color: string; background?: string; note?: string }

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
    private readonly owner = 'shell',
  ) {}

  at(position: XYZ, yaw = 0) {
    const local = transform(position, [1, 1, 1], [0, yaw, 0])
    return new Parts(this.pieces, this.signs, local.premultiply(this.basis), this.owner)
  }

  named(owner: string) {
    return new Parts(this.pieces, this.signs, this.basis, owner)
  }

  private push(shape: Shape, color: string, matrix: T.Matrix4, finish: Finish, amount: number) {
    this.pieces.push({ shape, color, finish, amount, owner: this.owner, matrix: matrix.premultiply(this.basis) })
  }

  add(shape: Shape, color: string, position: XYZ, size: XYZ, finish: Finish = 'matte', rotation: XYZ = [0, 0, 0], amount = .012) {
    this.push(shape, color, transform(position, size, rotation), finish, amount)
  }

  box(color: string, position: XYZ, size: XYZ, finish: Finish = 'matte') {
    this.add('box', color, position, size, finish)
  }

  /** 모서리를 둥글린 상자. 크기가 달라도 둥근 정도는 radius 미터로 같다. */
  soft(color: string, position: XYZ, size: XYZ, finish: Finish = 'matte', radius = .006, rotation: XYZ = [0, 0, 0]) {
    this.add('soft', color, position, size, finish, rotation, radius)
  }

  /** 두 점을 잇는 둥근 막대. 다리나 등받이 기둥처럼 기울어진 부품에 쓴다. */
  rod(color: string, from: XYZ, to: XYZ, thickness: number, finish: Finish = 'coat') {
    const a = new T.Vector3(...from), b = new T.Vector3(...to)
    const along = b.clone().sub(a)
    const length = along.length()
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), along.normalize())
    const matrix = new T.Matrix4().compose(a.add(b).multiplyScalar(.5), q, new T.Vector3(thickness, length, thickness))
    this.push('cylinder', color, matrix, finish, 0)
  }

  /** 물건이 바닥이나 상판에 닿은 자리의 흐린 그늘 */
  spot(position: XYZ, w: number, d: number, strength = .45, vertical = false) {
    this.add('plane', '#2b1d12', position, [w, d, 1], 'shade', [vertical ? 0 : -Math.PI / 2, 0, 0], strength)
  }

  /** 등이 비춘 자리의 옅은 빛 */
  glow(position: XYZ, w: number, d: number, strength = .2, vertical = false) {
    this.add('plane', '#ffd9a0', position, [w, d, 1], 'glow', [vertical ? 0 : -Math.PI / 2, 0, 0], strength)
  }

  sign(text: string, position: XYZ, w: number, h: number, color = ink, background?: string, pitch = 0, note?: string) {
    const matrix = transform(position, [w, h, 1], [pitch, 0, 0]).premultiply(this.basis)
    this.signs.push({ text, matrix, color, background, note })
  }
}

const cell = { width: 256, height: 96, note: 138 }

// 모든 글자를 한 장에 나눠 그린 뒤 각 표지판에는 해당 칸만 보여 준다.
export function lettering(signs: readonly Sign[], tall = false) {
  if (typeof document === 'undefined' || !signs.length) return null
  const canvas = document.createElement('canvas')
  const columns = 8
  const h = tall ? cell.note : cell.height
  canvas.width = columns * cell.width
  canvas.height = Math.ceil(signs.length / columns) * h
  const ctx = canvas.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const faces = signs.map(({ text, matrix, color, background, note }, i) => {
    const x = (i % columns) * cell.width
    const y = Math.floor(i / columns) * h
    if (background) {
      ctx.fillStyle = background
      ctx.beginPath()
      ctx.roundRect(x + 3, y + 3, cell.width - 6, h - 6, 22)
      ctx.fill()
    }
    ctx.fillStyle = color
    ctx.font = `bold ${tall ? 82 : 66}px sans-serif`
    ctx.fillText(text, x + 128, y + (note ? 50 : h / 2 + 4), 228)
    // 상태는 번호 아래 줄에 따로 적어 글자가 눌리지 않게 한다.
    if (note) {
      ctx.font = 'bold 48px sans-serif'
      ctx.fillText(note, x + 128, y + 106, 228)
    }
    const face = new T.PlaneGeometry().applyMatrix4(matrix)
    const uv = face.attributes.uv
    for (let j = 0; j < uv.count; j++) {
      uv.setXY(j, (x + uv.getX(j) * cell.width) / canvas.width, 1 - (y + (1 - uv.getY(j)) * h) / canvas.height)
    }
    return face
  })
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const mesh = new T.Mesh(mergeGeometries(faces), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }))
  faces.forEach(face => face.dispose())
  return mesh
}

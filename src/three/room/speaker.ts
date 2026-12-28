import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createSpeakerModel } from '@/three/speaker'
import { solidPaint, type Shared } from './materials'

/**
 * 완성된 스피커 모형을 좌석에 놓을 수 있게 줄인다. 조립하면 보이지 않는 내부 부품은 빼고,
 * 겉면을 천과 나머지 두 덩어리로 합쳐 그리기 호출 두 번으로 그린다. 모양과 크기는 그대로다.
 * 돌려주는 모형은 미터 단위이고 중심이 원점, 정면이 -z다.
 */
export function deskSpeaker(shared: Shared) {
  const model = createSpeakerModel()
  model.root.updateMatrixWorld(true)
  const cloth: T.BufferGeometry[] = [], rest: T.BufferGeometry[] = []
  let weave: T.MeshStandardMaterial | undefined
  for (const { part, group } of model.parts) {
    if (part.layer === 'inside') continue
    for (const mesh of group.children as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[]) {
      const { material } = mesh
      // 천 안쪽 면은 밖에서 보이지 않는다.
      if (material.side === T.BackSide) continue
      const piece = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)
      // 재질을 나누지 않으려고 색과 거칠기를 꼭짓점마다 적는다.
      const { count } = piece.attributes.position
      const lit = material.emissive.getHex() !== 0
      const { r, g, b } = material.color
      const colors = new Float32Array(count * 3), surface = new Float32Array(count * 4)
      for (let i = 0; i < count; i++) {
        colors.set([r, g, b], i * 3)
        surface.set([material.roughness, material.metalness, lit ? 4 : 0, 0], i * 4)
      }
      piece.setAttribute('surface', new T.BufferAttribute(surface, 4))
      if (material.map) {
        weave = material
        cloth.push(piece)
        continue
      }
      piece.deleteAttribute('uv')
      piece.setAttribute('color', new T.BufferAttribute(colors, 3))
      rest.push(piece)
    }
  }
  if (!weave) throw new Error('스피커 모형에서 천을 찾지 못했습니다.')
  const fabric = solidPaint(shared, { map: weave.map, normalMap: weave.normalMap })
  const paint = solidPaint(shared, { vertexColors: true, side: T.DoubleSide })
  const meshes = [new T.Mesh(mergeGeometries(cloth), fabric), new T.Mesh(mergeGeometries(rest), paint)]
  for (const piece of [...cloth, ...rest]) piece.dispose()
  model.dispose()

  const object = new T.Group()
  object.add(...meshes)
  // 원래 모형은 mm 단위이고 정면이 +z다.
  object.scale.setScalar(.001)
  object.rotation.y = Math.PI
  for (const mesh of meshes) mesh.receiveShadow = true
  return {
    object,
    dispose() {
      for (const mesh of meshes) mesh.geometry.dispose()
      fabric.map?.dispose()
      fabric.normalMap?.dispose()
      fabric.dispose()
      paint.dispose()
    },
  }
}

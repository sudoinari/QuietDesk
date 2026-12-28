import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { OPENINGS, ROOM } from '@/domain/seats'
import { CURTAIN_GATHER, WINDOW_COLUMNS, WINDOW_TRANSOM } from './architecture'
import { lettering, type Finish, type Part, type Parts, type Shape } from './parts'

// ── 1. 무늬 ─────────────────────────────────────

const table = Array.from({ length: 4096 }, (_, i) => {
  const v = Math.sin(i * 127.1 + 11.7) * 43758.5453
  return v - Math.floor(v)
})

// 가장자리가 이어지는 부드러운 난수. px, py는 한 장에 들어가는 칸 수다.
function noise(x: number, y: number, px: number, py: number, seed: number) {
  const x0 = Math.floor(x), y0 = Math.floor(y)
  const fx = x - x0, fy = y - y0
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
  const at = (i: number, j: number) => table[(((i % px) + px) % px * 57 + ((j % py) + py) % py * 131 + seed * 977) & 4095]
  const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx
  const low = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx
  return top + (low - top) * sy
}

// 표면 무늬는 원목 결, 짠 천, 회벽, 천장 흡음판을 한 장에 쌓는다.
// 빨강·초록·파랑은 색에 곱하고 네 번째 값은 표면 높이다.
function grain(n: number) {
  const layers = 4
  const data = new Uint8Array(n * n * 4 * layers)
  const put = (layer: number, x: number, y: number, r: number, g: number, b: number, height: number) => {
    data.set([r, g, b, height].map(v => 255 * Math.min(1, Math.max(0, v))), ((layer * n + y) * n + x) * 4)
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = x / n, v = y / n
      // 나이테는 결 방향(u)으로 길게 늘어지고 조금씩 휜다.
      const bend = 2.6 * noise(u * 2, v * 3, 2, 3, 1) + .8 * noise(u * 5, v * 8, 5, 8, 2)
      const ring = (v * 11 + bend) % 1
      const late = Math.min(1, Math.max(0, (ring - .35) / .55)) ** 2 * Math.min(1, (1 - ring) / .1)
      const fiber = noise(u * 14, v * 170, 14, 170, 3)
      const pore = noise(u * 36, v * 128, 36, 128, 4) > .86 ? 1 : 0
      const dark = .4 * late * (.4 + .6 * noise(u * 3, v * 6, 3, 6, 5)) + .3 * fiber + .2 * pore
      put(0, x, y, 1 - .2 * dark, 1 - .28 * dark, 1 - .38 * dark, .6 - .3 * fiber - .35 * pore)
      // 가로실과 세로실이 번갈아 위로 올라온다.
      const a = u * 24, b = v * 24, over = (Math.floor(a) + Math.floor(b)) % 2 === 0
      const across = Math.sin(Math.PI * (a % 1)), down = Math.sin(Math.PI * (b % 1))
      const h = over ? across ** .5 * (.6 + .4 * down) : down ** .5 * (.6 + .4 * across)
      const yarn = noise(over ? a : a * 4, over ? b * 4 : b, over ? 24 : 96, over ? 96 : 24, 6)
      const cloth = (.66 + .26 * h) * (.88 + .2 * yarn)
      put(1, x, y, cloth, cloth, cloth, h)
      const cloud = noise(u * 5, v * 5, 5, 5, 7) * .6 + noise(u * 60, v * 60, 60, 60, 8) * .4
      const lime = .95 + .05 * cloud
      put(2, x, y, lime, lime, lime, cloud)
      // 흡음판에는 얇은 구멍이 불규칙한 방향으로 나 있다.
      const tileX = u * 32, tileY = v * 32
      const seed = (Math.floor(tileX) * 227 + Math.floor(tileY) * 85) & 1023
      const wx = tileX % 1 - (.26 + table[seed] * .48)
      const wy = tileY % 1 - (.26 + table[seed + 1024] * .48)
      const skew = table[seed + 2048] * 2.2 - 1.1
      const hole = table[seed + 3072] > .38
        ? Math.max(0, 1 - Math.hypot(wx * 4, (wy + wx * skew) * 10))
        : 0
      const mineral = .98 - hole * .77 + .02 * cloud
      put(3, x, y, mineral, mineral, mineral, .52 - hole * .24)
    }
  }
  const map = new T.DataArrayTexture(data, n, n, layers)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = true
  map.anisotropy = 2
  map.needsUpdate = true
  return map
}

// 작은 잎이 모인 그림. 여러 장을 겹쳐 나무와 덤불을 만든다.
function foliage() {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  for (let i = 0; i < 210; i++) {
    const r = 108 * Math.sqrt(table[i]), a = table[i + 300] * Math.PI * 2
    const light = 150 + 105 * table[i + 600]
    ctx.fillStyle = `rgb(${light},${light},${light})`
    ctx.beginPath()
    ctx.ellipse(128 + r * Math.cos(a), 128 + r * Math.sin(a), 15, 7, table[i + 900] * Math.PI, 0, Math.PI * 2)
    ctx.fill()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

// ── 2. 모양 ─────────────────────────────────────

// 모든 꼭짓점을 상자 모서리에 두고, 둥글어질 방향만 edge에 적는다.
// 셰이더가 반지름을 미터로 계산하므로 얇은 상판과 두꺼운 방석이 같은 모양을 나눠 쓴다.
function softBox(segments: number) {
  const box = new RoundedBoxGeometry(1, 1, 1, segments, .25)
  const p = box.attributes.position
  box.setAttribute('edge', box.attributes.normal.clone())
  for (let i = 0; i < p.count; i++) p.setXYZ(i, Math.sign(p.getX(i)) / 2, Math.sign(p.getY(i)) / 2, Math.sign(p.getZ(i)) / 2)
  return box
}

// 독서실 책상 옆판은 앉은 사람 쪽(-x) 위 모서리만 큰 원호로 깎는다.
function sidePanel() {
  const edge = new T.Shape()
  edge.moveTo(-.5, -.5)
  edge.lineTo(.5, -.5)
  edge.lineTo(.5, .5)
  edge.lineTo(-.14, .5)
  edge.quadraticCurveTo(-.5, .5, -.5, .31)
  return new T.ExtrudeGeometry(edge, { bevelEnabled: false, depth: 1, curveSegments: 10 }).center()
}

// 등받이 양끝이 등을 감싸도록 앞으로 휜다.
function chairBack() {
  const back = new RoundedBoxGeometry(1, 1, 1, 2, .16)
  const p = back.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - 6 * p.getX(i) ** 2)
  back.computeVertexNormals()
  return back
}

// 아래(원점)에서 위로 자라며 +z 쪽으로 휘는 잎. 앞뒤 면을 모두 만든다.
function blade() {
  const steps = 5
  const points: number[] = [], faces: number[] = []
  for (const side of [0, 1]) {
    const base = points.length / 3
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const half = .5 * Math.sin(Math.PI * Math.min(1, .1 + t * .9)) ** .7
      const y = t * (1.1 - .1 * t), z = t * t
      points.push(-half, y, z + .02, 0, y, z, half, y, z + .02)
      if (i === steps) break
      for (const k of [0, 1]) {
        const a = base + i * 3 + k, b = a + 3
        faces.push(...(side ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b]))
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return geometry
}

function shapes(): Record<Shape, T.BufferGeometry> {
  const all = {
    box: new T.BoxGeometry(), soft: softBox(1), cushion: softBox(2), back: chairBack(), panel: sidePanel(),
    cylinder: new T.CylinderGeometry(.5, .5, 1, 10), pot: new T.CylinderGeometry(.5, .36, 1, 20),
    blade: blade(), plane: new T.PlaneGeometry(),
  }
  for (const geometry of Object.values(all)) {
    const { count } = geometry.attributes.position
    if (!geometry.attributes.edge) geometry.setAttribute('edge', new T.Float32BufferAttribute(new Float32Array(count * 3), 3))
  }
  return all
}

// ── 3. 재질 ─────────────────────────────────────

// [거칠기, 금속성, 무늬]. 무늬 0은 민무늬, 1 원목, 2 천, 3 회벽, 4 스스로 빛남, 5 흡음판이다.
const surfaces: Record<Finish, readonly [number, number, number]> = {
  matte: [.78, 0, 0], coat: [.42, .1, 0], wood: [.5, 0, 1], fabric: [.96, 0, 2], plaster: [.92, 0, 3], stone: [.3, 0, 3],
  acoustic: [.94, 0, 5], metal: [.3, .85, 0], light: [1, 0, 4], glass: [.06, 0, 0], shade: [0, 0, 0], glow: [1, 0, 0], leaf: [1, 0, 0],
}

// 광택 있는 면에 비칠 바닥, 벽, 천장 등과 오른쪽 창을 짧은 식으로 나타낸다.
const reflection = `
  vec3 roomReflection(vec3 r, float rough) {
    vec3 color = mix(vec3(0.34, 0.25, 0.17), vec3(0.62, 0.57, 0.5), smoothstep(-0.5 - rough, 0.1 + rough, r.y));
    color += vec3(0.95, 1.0, 1.05) * 1.3 * smoothstep(0.62 - rough * 0.8, 0.86 + rough * 0.4, r.x) * (1.0 - 0.6 * rough);
    float strip = smoothstep(0.8, 0.97, cos(r.x / max(r.y, 0.05) * 5.0) * cos(r.z / max(r.y, 0.05) * 3.0)) * smoothstep(0.25, 0.45, r.y);
    return color + vec3(1.0, 0.93, 0.82) * 1.6 * strip * (1.0 - smoothstep(0.1, 0.5, rough));
  }`

// 해를 향한 선이 동쪽 벽을 지나는 지점에서 커튼과 두 단 창틀의 그림자를 구한다.
const windowBounds = OPENINGS.filter(item => item.kind === 'window').map(({ box }) =>
  `vec4(${[box.minZ, box.maxZ, box.minY, box.maxY].map(n => n.toFixed(3)).join(', ')})`)
const daylight = `
  float windowLight(vec2 hit, float blur, vec4 hole) {
    vec2 low = hole.xz + vec2(${CURTAIN_GATHER.toFixed(3)}, .075);
    vec2 high = hole.yw - vec2(${CURTAIN_GATHER.toFixed(3)}, .065);
    vec2 a = smoothstep(low - blur, low + blur, hit);
    vec2 b = 1.0 - smoothstep(high - blur, high + blur, hit);
    float columnWidth = (hole.y - hole.x - .062) / ${WINDOW_COLUMNS.toFixed(1)};
    float pane = abs(fract((hit.x - (hole.x + .031)) / columnWidth + .5) - .5) * columnWidth;
    float rail = abs(hit.y - mix(hole.z, hole.w, ${WINDOW_TRANSOM.toFixed(3)}));
    return a.x * a.y * b.x * b.y * smoothstep(.025, .048 + blur, pane) * smoothstep(.045, .06 + blur, rail);
  }
  float sunThrough(vec3 p) {
    if (sun.w <= 0.0 || sun.x <= 0.0) return 0.0;
    if (p.x >= ${ROOM.width.toFixed(3)}) return 1.0;
    float t = (${ROOM.width.toFixed(3)} - p.x) / sun.x;
    vec2 hit = p.zy + sun.zy * t;
    if (hit.y >= ${ROOM.height.toFixed(3)}) return 0.0;
    float blur = .012 + .026 * t;
    return ${windowBounds.map(bounds => `windowLight(hit, blur, ${bounds})`).join(' + ') || '0.0'};
  }`

/** 방의 모든 단단한 면이 함께 쓰는 값. sun은 해의 방향과 세기다. */
export interface Shared { readonly grain: { value: T.DataArrayTexture }; readonly sun: { value: T.Vector4 } }

// 원목, 천, 금속, 등을 재질 하나로 그린다. 부품마다 다른 값은 surface에 실어 보내 그리기 횟수를 줄인다.
export function solidPaint(shared: Shared, options: T.MeshStandardMaterialParameters = {}) {
  const paint = new T.MeshStandardMaterial(options)
  paint.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 surface;
        attribute vec3 edge;
        varying vec4 vSurface;
        varying vec3 vLocal, vFace, vPlace;`)
      .replace('#include <beginnormal_vertex>', `
        vec3 objectNormal = normal, extent = vec3(1.0);
        #ifdef USE_INSTANCING
          extent = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          bool rounded = dot(edge, edge) > 0.25;
          if (rounded) objectNormal = edge * extent;
        #endif`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = position;
        vSurface = surface;
        #ifdef USE_INSTANCING
          float thin = min(min(extent.x, extent.y), extent.z);
          if (rounded) transformed += (edge - sign(position)) * min(surface.w, 0.49 * thin) / extent;
          // 가장 긴 변을 결 방향(x)으로 삼아 미터 좌표를 만든다. 부품마다 시작점을 달리해 같은 무늬가 반복되지 않게 한다.
          vLocal = transformed * extent;
          vFace = objectNormal / extent;
          if (extent.y > extent.x && extent.y >= extent.z) { vLocal = vLocal.yxz; vFace = vFace.yxz; }
          else if (extent.z > extent.x) { vLocal = vLocal.zyx; vFace = vFace.zyx; }
          vLocal += fract(instanceMatrix[3].xyz * vec3(7.31, 3.17, 5.77)) * 3.0;
          vPlace = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2DArray grain;
        uniform vec4 sun;
        varying vec4 vSurface;
        varying vec3 vLocal, vFace, vPlace;
        ${reflection}
        ${daylight}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float pattern = floor(vSurface.z + 0.5);
        vec4 fine = vec4(1.0, 1.0, 1.0, 0.5);
        // 면이 향한 쪽에 따라 좌표 두 개를 고른다. 그래야 옆면에서도 무늬가 늘어나지 않는다.
        vec3 f = abs(vFace);
        vec2 at = f.y > max(f.x, f.z) ? vLocal.xz : f.z > f.x ? vLocal.xy : vLocal.zy;
        // 픽셀 하나에 천의 실이 몇 가닥 들어가는지. 실이 픽셀만큼 가늘어지면 물결무늬가 생기므로 고른 색으로 바꾼다.
        vec2 step2 = fwidth(at) * 192.0;
        float threads = pattern == 2.0 ? max(step2.x, step2.y) : 0.0;
        if (pattern > 0.5 && pattern < 3.5) {
          vec2 rate = pattern < 1.5 ? vec2(0.62, 2.4) : pattern < 2.5 ? vec2(8.0) : vec2(0.9);
          fine = texture(grain, vec3(at * rate, pattern - 1.0));
          fine = mix(fine, vec4(0.84, 0.84, 0.84, 0.5), smoothstep(0.12, 0.45, threads));
        } else if (pattern == 5.0) {
          fine = texture(grain, vec3(at * 2.1, 3.0));
        }
        diffuseColor.rgb *= fine.rgb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vSurface.x + (0.5 - fine.a) * 0.24, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurface.y;')
      .replace('#include <normal_fragment_maps>', `
        #ifdef USE_NORMALMAP
        #include <normal_fragment_maps>
        #else
        // 옆 픽셀과의 높이 차로 법선을 기울여 실과 나뭇결의 요철을 만든다.
        vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
        vec3 r1 = cross(py, normal), r2 = cross(normal, px);
        float area = dot(px, r1), rise = fine.a * (pattern == 2.0 ? 0.0009 * (1.0 - smoothstep(0.05, 0.16, threads)) : 0.00016);
        vec3 slope = sign(area) * (dFdx(rise) * r1 + dFdy(rise) * r2);
        if (abs(area) > 1e-12) normal = normalize(abs(area) * normal - slope);
        #endif`)
      .replace('#include <emissivemap_fragment>', 'if (pattern == 4.0) totalEmissiveRadiance += diffuseColor.rgb * 1.25;')
      .replace('#include <lights_fragment_end>', `
        vec3 facing = inverseTransformDirection(geometryNormal, viewMatrix);
        vec3 bounce = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix);
        radiance += roomReflection(bounce, material.roughness) * 0.8;
        irradiance += vec3(1.0, 0.9, 0.72) * sun.w * max(0.0, dot(facing, sun.xyz)) * sunThrough(vPlace);
        #include <lights_fragment_end>`)
  }
  return paint
}

// 비스듬히 볼수록 방이 많이 비치는 유리
function glassPaint() {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec3 vFace, vPlace, vTint;
      void main() {
        vec4 place = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 extent = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vFace = mat3(instanceMatrix) * (normal / (extent * extent));
        vPlace = place.xyz;
        vTint = instanceColor;
        gl_Position = projectionMatrix * viewMatrix * place;
      }`,
    fragmentShader: `
      varying vec3 vFace, vPlace, vTint;
      ${reflection}
      void main() {
        vec3 away = normalize(vPlace - cameraPosition), n = normalize(vFace);
        float edge = pow(1.0 - abs(dot(away, n)), 3.0);
        vec3 color = mix(vTint * 0.8, roomReflection(reflect(away, n), 0.05), 0.35 + 0.65 * edge);
        gl_FragColor = vec4(color, mix(0.09, 0.6, edge));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

// 접촉 그늘과 등빛을 한 번에 그린다. 그늘은 뒤를 어둡게 하고 빛은 더한다.
function hazePaint() {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: `
      attribute vec4 surface;
      varying vec2 vAt; varying vec4 vPaint;
      void main() {
        vAt = uv * 2.0 - 1.0;
        vPaint = vec4(instanceColor * surface.x, surface.w);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vAt; varying vec4 vPaint;
      void main() {
        vec2 fall = 1.0 - smoothstep(0.25, 1.0, abs(vAt));
        float k = vPaint.a * fall.x * fall.y;
        gl_FragColor = vec4(vPaint.rgb * k, any(greaterThan(vPaint.rgb, vec3(0.0))) ? 0.0 : k);
      }`,
  })
}

type Pass = 'solid' | 'glass' | 'haze' | 'leaf'
const passOf = (finish: Finish): Pass =>
  finish === 'glass' || finish === 'leaf' ? finish : finish === 'shade' || finish === 'glow' ? 'haze' : 'solid'

// ── 4. 묶어 그리기 ──────────────────────────────────

/**
 * 모양이 같은 부품을 한 번에 그린다. 바깥에서 볼 때 가릴 부품(천장, 남쪽 벽, 창밖)은 묶음의 뒤쪽에 두고
 * 그릴 개수만 줄여 숨긴다. 그래서 안과 밖의 부품이 그리기 호출을 따로 쓰지 않는다.
 */
export function assemble(open: Parts, closed: Parts, fineness: 256 | 512) {
  const geometry = shapes()
  const map = grain(fineness)
  const shared: Shared = { grain: { value: map }, sun: { value: new T.Vector4(0, 1, 0, 0) } }
  const paint: Record<Pass, T.Material> = {
    solid: solidPaint(shared), glass: glassPaint(), haze: hazePaint(),
    // 앞뒤가 모두 보이는 잎 그림. 빛 계산 없이 미리 정한 색을 쓴다.
    leaf: new T.MeshBasicMaterial({ map: foliage(), alphaTest: .5, side: T.DoubleSide }),
  }
  const group = new T.Group()
  const batches = new Map<string, { shape: Shape; pass: Pass; items: Part[]; outside: number }>()
  for (const [parts, isOpen] of [[open, true], [closed, false]] as const) {
    for (const part of parts.pieces) {
      const pass = passOf(part.finish)
      const key = part.shape + '-' + pass
      if (!batches.has(key)) batches.set(key, { shape: part.shape, pass, items: [], outside: 0 })
      const batch = batches.get(key)!
      batch.items.push(part)
      if (isOpen) batch.outside++
    }
  }
  const color = new T.Color()
  const meshes = [...batches].map(([name, { shape, pass, items, outside }]) => {
    const values = new Float32Array(items.length * 4)
    // 모양은 함께 쓰되 부품별 값은 묶음마다 다르므로 기하의 껍데기만 새로 만든다.
    const own = new T.BufferGeometry()
    own.index = geometry[shape].index
    Object.assign(own.attributes, geometry[shape].attributes)
    own.setAttribute('surface', new T.InstancedBufferAttribute(values, 4))
    const mesh = new T.InstancedMesh(own, paint[pass], items.length)
    items.forEach((part, i) => {
      mesh.setMatrixAt(i, part.matrix)
      mesh.setColorAt(i, color.set(part.color))
      values.set([...surfaces[part.finish], part.amount], i * 4)
    })
    mesh.name = name
    mesh.computeBoundingSphere()
    mesh.castShadow = mesh.receiveShadow = pass === 'solid'
    // 큰 벽과 바닥이 많은 상자는 나중에 그려 가려진 픽셀을 다시 칠하지 않는다.
    mesh.renderOrder = pass === 'leaf' ? 2 : pass === 'solid' && shape === 'box' ? 1 : 0
    group.add(mesh)
    return { mesh, outside, total: items.length }
  })
  const label = lettering([...open.signs, ...closed.signs])
  if (label) group.add(label)

  let inside = true
  function setInside(next: boolean) {
    inside = next
    for (const { mesh, outside, total } of meshes) {
      mesh.count = inside ? total : outside
      mesh.visible = mesh.count > 0
    }
    label?.geometry.setDrawRange(0, inside ? Infinity : open.signs.length * 6)
  }
  // 천장 조명의 그림자를 만들 때는 천장과 등 자신을 뺀다.
  function skipCeiling(light: T.Camera) {
    for (const { mesh, outside, total } of meshes) {
      mesh.onBeforeShadow = (_renderer, _object, _camera, from) => { if (from === light) mesh.count = outside }
      mesh.onAfterShadow = () => { mesh.count = inside ? total : outside }
    }
  }
  function dispose() {
    for (const { mesh } of meshes) {
      mesh.dispose()
      mesh.geometry.dispose()
    }
    for (const item of Object.values(geometry)) item.dispose()
    for (const item of Object.values(paint)) item.dispose()
    ;(paint.leaf as T.MeshBasicMaterial).map?.dispose()
    map.dispose()
    label?.geometry.dispose()
    label?.material.map?.dispose()
    label?.material.dispose()
  }
  return { group, shared, setInside, skipCeiling, dispose }
}

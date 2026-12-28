import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createSpeakerModel } from './model'
import { speakerLabel, speakerParts } from './parts'
import type { SpeakerPart, SpeakerPartId, SpeakerView } from './parts'

export type SpeakerPose = 'front' | 'side' | 'angle'
export type SpeakerOptions = {
  view?: SpeakerView
  pose?: SpeakerPose
  onSelect?: (part: SpeakerPart | null) => void
}

// 같은 모형을 직접 찍은 정적 화면이다. 참고용 이미지 파일은 배포하지 않는다.
const stills = {
  front: new URL('./renders/front.jpg', import.meta.url).href,
  side: new URL('./renders/side.jpg', import.meta.url).href,
  section: new URL('./renders/section.jpg', import.meta.url).href,
  exploded: new URL('./renders/exploded.jpg', import.meta.url).href,
}
const names = { front: '정면', side: '측면', section: '단면', exploded: '분해' }

function studio(renderer: T.WebGLRenderer, scene: T.Scene) {
  const room = new RoomEnvironment()
  const generator = new T.PMREMGenerator(renderer)
  const lightMap = generator.fromScene(room, 0.04)
  scene.environment = lightMap.texture
  scene.environmentIntensity = 0.54
  generator.dispose()
  room.dispose()
  const key = new T.DirectionalLight(0xfff6eb, 1.85)
  key.position.set(-170, 270, 220)
  // 표식과 버튼의 두께가 보이도록 비스듬히 그림자를 만든다.
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  key.castShadow = true
  key.shadow.mapSize.set(1536, 1536)
  Object.assign(key.shadow.camera, { left: -210, right: 210, top: 210, bottom: -210, far: 750 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = 0.28
  key.shadow.bias = -0.00014
  const edge = new T.DirectionalLight(0xcee4ff, 2.3)
  edge.position.set(140, 150, -130)
  const fill = new T.DirectionalLight(0xcfe9ff, 0.6)
  fill.position.set(140, 5, 240)
  scene.add(key, edge, fill)
  return () => {
    key.shadow.dispose()
    lightMap.dispose()
  }
}

// 빈 컨테이너에 붙이고, 화면을 닫을 때 반환된 dispose를 호출한다.
export function mountSpeaker(host: HTMLElement, options: SpeakerOptions = {}) {
  const panel = document.createElement('figure')
  Object.assign(panel.style, {
    position: 'relative', width: '100%', height: '100%', margin: '0', overflow: 'hidden',
    background: 'radial-gradient(ellipse at 50% 46%, #343b42 0%, #1f242a 48%, #121417 100%)',
    color: '#edf2f5',
  })
  const caption = document.createElement('figcaption')
  Object.assign(caption.style, {
    position: 'absolute', bottom: '6px', left: '0', width: '100%', textAlign: 'center',
    font: '12px/18px system-ui, sans-serif', pointerEvents: 'none',
  })
  caption.textContent = speakerLabel
  panel.append(caption)
  host.append(panel)
  const canvas = document.createElement('canvas')
  const image = document.createElement('img')
  let view = options.view ?? 'exterior', pose = options.pose ?? 'angle'
  let yaw = 0, pitch = 0
  let selected: SpeakerPartId | null = null
  let disposed = false, visible = false, pending = 0
  const events = new AbortController()
  const listener = { signal: events.signal }
  let renderer: T.WebGLRenderer | undefined
  try {
    const context = canvas.getContext('webgl2', { antialias: true, alpha: true })
    if (context) renderer = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: true })
  } catch {
    // 그래픽 메모리 등이 부족하면 정적 화면을 쓴다.
  }
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 1800)
  const model = renderer ? createSpeakerModel() : undefined
  const disposeLighting = renderer && studio(renderer, scene)
  if (model) scene.add(model.root)
  // 부품 경계의 여덟 꼭짓점을 화면에 투영해 좁은 화면에서도 여백을 남긴다.
  const corners = model?.parts.map(({ group }) => {
    const box = new T.Box3().setFromObject(group, true)
    return Array.from({ length: 8 }, (_, i) => new T.Vector3(
      i & 1 ? box.min.x : box.max.x, i & 2 ? box.min.y : box.max.y, i & 4 ? box.min.z : box.max.z,
    ).sub(group.position))
  })
  function render() {
    pending = 0
    if (!renderer || !model || !corners || disposed || !visible || document.hidden) return
    const w = panel.clientWidth, h = panel.clientHeight - 30
    if (w < 1 || h < 1) return
    const ratio = Math.min(devicePixelRatio, 2)
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) {
      renderer.setDrawingBufferSize(w, h, ratio)
    }
    camera.position.setFromSphericalCoords(800, Math.PI / 2 - pitch, yaw)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    const bounds = new T.Box3()
    const point = new T.Vector3()
    model.parts.forEach(({ group }, i) => {
      if (group.visible) for (const p of corners[i]) {
        bounds.expandByPoint(point.copy(p).add(group.position).applyMatrix4(camera.matrixWorldInverse))
      }
    })
    const center = bounds.getCenter(new T.Vector3()), size = bounds.getSize(new T.Vector3())
    const half = Math.max(size.y, size.x * h / w) * 0.56
    camera.left = center.x - half * w / h
    camera.right = center.x + half * w / h
    camera.top = center.y + half
    camera.bottom = center.y - half
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }

  // 화면에 들어오고 상태가 바뀐 경우에만 한 프레임을 그린다.
  function requestDraw() {
    if (visible && !pending && renderer && !disposed && !document.hidden) pending = requestAnimationFrame(render)
  }
  function stop() {
    cancelAnimationFrame(pending)
    pending = 0
  }
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) requestDraw()
    else stop()
  })
  const sizeObserver = new ResizeObserver(requestDraw)

  function showStill() {
    const key = view === 'exterior' ? (pose === 'side' ? 'side' : 'front') : view
    image.src = stills[key]
    image.alt = 'QuietDesk 스피커 ' + names[key] + ' 정적 화면'
    Object.assign(image.style, { width: '100%', height: 'calc(100% - 30px)', objectFit: 'contain' })
    panel.replaceChildren(image, caption)
    caption.textContent = speakerLabel + ' · 정적 화면'
  }
  function setPose(next: SpeakerPose) {
    pose = next
    yaw = pose === 'side' ? -1.16 : pose === 'front' ? 0 : view === 'exploded' ? 0.42 : 0.36
    pitch = pose === 'side' ? 0.26 : pose === 'front' ? 0 : view === 'exploded' ? 0.31 : 0.21
    if (renderer) requestDraw()
    else showStill()
  }
  function rotate(dx: number, dy: number) {
    yaw += dx
    pitch = T.MathUtils.clamp(pitch + dy, -1.55, 1.55)
    requestDraw()
  }
  function select(id: SpeakerPartId | null) {
    selected = id
    const part = speakerParts.find(p => p.id === id) ?? null
    model?.select(id)
    if (renderer) caption.textContent = part ? part.name + ' · 치수는 예시 값' : speakerLabel
    requestDraw()
    options.onSelect?.(part)
    return part
  }
  function setView(next: SpeakerView, fraction = 1) {
    view = next
    model?.setView(view, fraction)
    if (view === 'section' && speakerParts.some(p => p.id === selected && p.peel)) select(null)
    if (renderer) requestDraw()
    else showStill()
  }
  function highlight(id: SpeakerPartId | null) {
    model?.highlight(id)
    requestDraw()
  }

  function release() {
    stop()
    events.abort()
    intersection.disconnect()
    sizeObserver.disconnect()
    model?.dispose()
    disposeLighting?.()
    renderer?.dispose()
    renderer = undefined
  }
  if (renderer) {
    canvas.tabIndex = 0
    canvas.setAttribute('aria-label', '스피커 모형. 방향키로 회전, Home으로 초기화, Enter로 중앙 부품 선택')
    caption.setAttribute('aria-live', 'polite')
    Object.assign(canvas.style, {
      width: '100%', height: 'calc(100% - 30px)', display: 'block', touchAction: 'pan-y pinch-zoom',
      cursor: 'grab', outlineOffset: '-3px',
    })
    panel.prepend(canvas)
    intersection.observe(panel)
    sizeObserver.observe(panel)
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : requestDraw(), listener)
    canvas.addEventListener('webglcontextlost', () => {
      release()
      showStill()
    }, listener)
    const pick = (x: number, y: number) => {
      const ray = new T.Raycaster()
      ray.setFromCamera(new T.Vector2(x, y), camera)
      select(model?.pick(ray) ?? null)
    }
    // 손가락을 가로로 밀면 회전하고 세로로 밀면 페이지를 스크롤한다.
    let drag: { id: number, x: number, y: number, distance: number } | undefined
    canvas.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0 }
    }, listener)
    canvas.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y
      drag.distance += Math.hypot(dx, dy)
      if (drag.distance > 4) rotate(-dx * 0.009, dy * 0.009)
      drag.x = e.clientX
      drag.y = e.clientY
    }, listener)
    canvas.addEventListener('lostpointercapture', () => { drag = undefined }, listener)
    canvas.addEventListener('pointerup', e => {
      if (!drag || e.pointerId !== drag.id) return
      if (drag.distance <= 4) {
        const rect = canvas.getBoundingClientRect()
        pick(2 * (e.clientX - rect.left) / rect.width - 1, 1 - 2 * (e.clientY - rect.top) / rect.height)
      }
      drag = undefined
    }, listener)
    canvas.addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      switch (e.key) {
        case 'ArrowLeft': rotate(0.14, 0); break
        case 'ArrowRight': rotate(-0.14, 0); break
        case 'ArrowUp': rotate(0, 0.14); break
        case 'ArrowDown': rotate(0, -0.14); break
        case 'Home': setPose('angle'); break
        case 'Enter': pick(0, 0); break
        case 'Escape': select(null); break
        default: return
      }
      e.preventDefault()
    }, listener)
  }
  model?.setView(view)
  setPose(pose)
  return {
    setView, setPose, rotate, select, highlight,
    get selected() { return selected },
    get isStatic() { return !renderer },
    dispose() {
      if (disposed) return
      disposed = true
      release()
      panel.remove()
    },
  }
}

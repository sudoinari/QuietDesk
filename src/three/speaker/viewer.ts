import * as T from 'three'
import { ease, fov, frameShot, maxPitch, mixShot } from './camera'
import type { Shot } from './camera'
import { createSpeakerModel } from './model'
import { speakerLabel, speakerParts } from './parts'
import type { SpeakerPart, SpeakerPartId, SpeakerView } from './parts'
import { createStudio } from './studio'

export type SpeakerPose = 'front' | 'side' | 'top' | 'angle'
export type SpeakerOptions = {
  view?: SpeakerView
  pose?: SpeakerPose
  // 화면 아래의 회전·확대·초기화 버튼. 기본은 보인다.
  controls?: boolean
  onSelect?: (part: SpeakerPart | null) => void
  // 가려진 부품을 골라 뷰어가 스스로 분해 화면을 열었을 때도 알려 준다.
  onView?: (view: SpeakerView) => void
}

// 같은 모형을 직접 찍은 정적 화면이다. 참고용 이미지 파일은 배포하지 않는다.
const stills = {
  front: new URL('./renders/front.jpg', import.meta.url).href,
  side: new URL('./renders/side.jpg', import.meta.url).href,
  section: new URL('./renders/section.jpg', import.meta.url).href,
  exploded: new URL('./renders/exploded.jpg', import.meta.url).href,
}
const names = { front: '정면', side: '측면', section: '단면', exploded: '분해' }

const angles: Record<SpeakerPose, [number, number]> = { front: [0, 0.04], side: [-1.16, 0.26], top: [0, 1.42], angle: [0.56, 0.26] }
const travel = 750

// 버튼 그림. 24×24 칸에 선으로 그린다.
const icons = {
  left: 'M4 5v5h5M4.6 10A8 8 0 1 1 4 14', right: 'M20 5v5h-5M19.4 10A8 8 0 1 0 20 14',
  out: 'M5 12h14', in: 'M5 12h14M12 5v14',
}

// 빈 컨테이너에 붙이고, 화면을 닫을 때 반환된 dispose를 호출한다.
export function mountSpeaker(host: HTMLElement, options: SpeakerOptions = {}) {
  const panel = document.createElement('figure'), stage = document.createElement('div'), foot = document.createElement('div')
  Object.assign(panel.style, {
    position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', height: '100%', margin: '0',
    overflow: 'hidden', color: '#edf2f5',
    background: 'radial-gradient(ellipse at 50% 46%, #363e45 0%, #20262b 52%, #131619 100%)',
  })
  Object.assign(stage.style, { position: 'relative', flex: '1 1 0', minHeight: '0' })
  Object.assign(foot.style, {
    display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '4px 12px', padding: '6px 12px 8px',
  })
  const caption = document.createElement('figcaption')
  Object.assign(caption.style, { flex: '1 1 200px', font: '13px/18px system-ui, sans-serif', wordBreak: 'keep-all' })
  caption.textContent = speakerLabel
  foot.append(caption)
  panel.append(stage, foot)
  host.append(panel)

  const canvas = document.createElement('canvas'), image = document.createElement('img')
  let view = options.view ?? 'exterior', pose = options.pose ?? 'angle'
  let selected: SpeakerPartId | null = null
  let disposed = false, visible = false, pending = 0, frames = 0
  const events = new AbortController()
  const listener = { signal: events.signal }
  let renderer: T.WebGLRenderer | undefined
  try {
    const context = canvas.getContext('webgl2', { antialias: true, alpha: true })
    if (context) renderer = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: true })
  } catch {
    // 그래픽 메모리 등이 부족하면 정적 화면을 쓴다.
  }
  const info = renderer?.info
  // 손가락으로 쓰거나 좁은 화면이면 픽셀 수와 그림자 크기를 줄인다.
  const small = matchMedia('(pointer: coarse)').matches || host.clientWidth < 600
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(fov, 1, 10, 6000)
  const model = renderer ? createSpeakerModel() : undefined
  const studio = renderer && createStudio(renderer, scene, small)
  if (model) scene.add(model.root)
  // 부품마다 자기 위치를 기준으로 한 경계 상자의 여덟 꼭짓점을 미리 구해 둔다.
  const corners = new Map(model?.parts.map(({ part, group }) => {
    const box = new T.Box3().setFromObject(group, true)
    return [part.id, Array.from({ length: 8 }, (_, i) => new T.Vector3(
      i & 1 ? box.min.x : box.max.x, i & 2 ? box.min.y : box.max.y, i & 4 ? box.min.z : box.max.z,
    ).sub(group.position))] as const
  }))

  // now는 지금 보이는 구도, fit은 알맞은 거리다. 확대 한계는 fit을 기준으로 정한다.
  let now: Shot = { target: new T.Vector3(), yaw: 0, pitch: 0, distance: 600 }
  let fit = 600
  let move: { from: Shot, to: Shot, spent: number, time: number } | null = null
  // opened는 지금의 분해율, spread는 목표 분해율이다.
  let opened = 0, spread = 0
  let opening: { from: number, spent: number } | null = null

  // 고른 부품이 있으면 그 부품만, 없으면 보이는 부품 전체를 화면에 맞춘다. 분해가 끝난 위치를 기준으로 한다.
  function goal(yaw: number, pitch: number) {
    const points: T.Vector3[] = [], shift = new T.Vector3()
    for (const part of speakerParts) {
      if (selected ? part.id !== selected : view === 'section' && part.layer === 'cover') continue
      shift.set(...part.assembled).lerp(new T.Vector3(...part.exploded), spread)
      for (const p of corners.get(part.id) ?? []) points.push(p.clone().add(shift))
    }
    const aspect = Math.max(0.2, stage.clientWidth / Math.max(1, stage.clientHeight))
    const shot = frameShot(points, yaw, pitch, aspect, selected ? 1.3 : 1.08, selected ? 11 : 0)
    fit = shot.distance
    return shot
  }
  function go(to: Shot, time = travel) {
    if (calm.matches || !visible) {
      move = null
      now = to
    } else {
      move = { from: now, to, spent: 0, time }
    }
    requestDraw()
  }
  // 지금 상황에 맞는 구도로 이동한다.
  function reframe() {
    const part = speakerParts.find(p => p.id === selected)
    const [yaw, pitch] = part ? (view === 'exploded' ? part.openLook : part.look) : view === 'exterior' || pose !== 'angle' ? angles[pose] : [0.42, 0.3]
    go(goal(yaw, pitch))
  }

  // 화면이 느리면 움직이는 동안만 픽셀 수를 낮추고, 멈추면 한 번 선명하게 다시 그린다.
  let quality = 1, slow = 16, last = 0
  function resize() {
    if (!renderer) return
    const w = stage.clientWidth, h = stage.clientHeight
    const ratio = Math.min(devicePixelRatio, small ? 1.5 : 2) * quality
    if (canvas.width === Math.floor(w * ratio) && canvas.height === Math.floor(h * ratio)) return
    renderer.setDrawingBufferSize(w, h, ratio)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }

  function step(time: number) {
    // 한 프레임이 오래 걸려도 0.1초어치만 움직여, 느린 기기에서 훌쩍 건너뛰지 않게 한다.
    const passed = last ? Math.min(100, time - last) : 0
    if (move) {
      move.spent += passed
      const t = Math.min(1, move.spent / move.time)
      now = mixShot(move.from, move.to, ease(t))
      if (t === 1) move = null
    }
    if (opening) {
      opening.spent += passed
      const t = Math.min(1, opening.spent / travel)
      place(t === 1 ? spread : T.MathUtils.lerp(opening.from, spread, ease(t)))
      if (t === 1) opening = null
    }
  }
  function place(t: number) {
    opened = t
    model?.place(t)
    studio?.adapt(t)
  }

  function render(time: number) {
    pending = 0
    if (!renderer || disposed || !visible || document.hidden) return
    if (stage.clientWidth < 1 || stage.clientHeight < 1) return
    step(time)
    if (last) {
      slow = slow * 0.7 + Math.min(200, time - last) * 0.3
      if (slow > 40 && quality > 0.55) {
        quality -= 0.2
        slow = 16
      }
    }
    resize()
    camera.position.setFromSphericalCoords(now.distance, Math.PI / 2 - now.pitch, now.yaw).add(now.target)
    camera.lookAt(now.target)
    // 완전히 조립된 상태에서만 가려진 부품을 뺀다. 빠진 부품이 바뀌면 그림자도 다시 계산한다.
    if (model?.conceal(opened === 0 ? camera.position.x : null)) renderer.shadowMap.needsUpdate = true
    renderer.render(scene, camera)
    frames++
    const moving = move !== null || opening !== null
    last = moving || drag ? time : 0
    if (moving) requestDraw()
    else if (!drag && quality < 1) {
      quality = 1
      requestDraw()
    }
  }

  // 화면에 들어오고 상태가 바뀐 경우에만 한 프레임을 그린다. 가만히 두면 그리지 않는다.
  function requestDraw() {
    if (visible && !pending && renderer && !disposed && !document.hidden) pending = requestAnimationFrame(render)
  }
  function stop() {
    cancelAnimationFrame(pending)
    pending = last = 0
  }
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) requestDraw()
    else stop()
  })
  // 크기가 바뀌면 확대 비율은 그대로 두고 거리만 새 화면에 맞춘다.
  const sizeObserver = new ResizeObserver(() => {
    const to = move?.to ?? now, zoom = to.distance / fit
    const shot = goal(to.yaw, to.pitch)
    to.distance = shot.distance * zoom
    if (renderer) requestDraw()
  })

  function showStill() {
    const key = view === 'exterior' ? (pose === 'side' ? 'side' : 'front') : view
    image.src = stills[key]
    image.alt = 'QuietDesk 스피커 ' + names[key] + ' 정적 화면'
    Object.assign(image.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'contain' })
    stage.replaceChildren(image)
    foot.replaceChildren(caption)
    describe()
  }
  function describe() {
    const part = speakerParts.find(p => p.id === selected)
    caption.textContent = (part ? part.name + ' · ' + part.role : speakerLabel) + (renderer ? '' : ' · 정적 화면')
  }

  function setPose(next: SpeakerPose) {
    pose = next
    if (selected) choose(null)
    if (renderer) reframe()
    else showStill()
  }
  function rotate(dx: number, dy: number) {
    // 사용자가 잡으면 자동 이동을 멈추고 그 자리에서 이어받는다.
    move = null
    now = { ...now, yaw: now.yaw + dx, pitch: T.MathUtils.clamp(now.pitch + dy, -maxPitch, maxPitch) }
    requestDraw()
  }
  // factor가 1보다 작으면 다가간다.
  function zoom(factor: number, smooth = false) {
    const from = move?.to ?? now
    const distance = T.MathUtils.clamp(from.distance * factor, Math.max(45, fit * 0.3), fit * 1.8)
    if (smooth) return go({ ...from, distance }, 220)
    // 이동하는 중이면 도착 거리만 바꿔 화면이 튀지 않게 한다.
    if (move) move.to = { ...from, distance }
    else now = { ...from, distance }
    requestDraw()
  }
  function reset() {
    setPose('angle')
  }

  function choose(id: SpeakerPartId | null) {
    if (id === selected) return
    selected = id
    model?.select(id)
    describe()
    options.onSelect?.(speakerParts.find(p => p.id === id) ?? null)
  }
  // 부품을 고르면 카메라가 그 부품 앞으로 간다. 분해한 상태는 바꾸지 않는다.
  function select(id: SpeakerPartId | null) {
    const part = speakerParts.find(p => p.id === id) ?? null
    const covered = part && (view === 'exterior' ? part.layer === 'inside' : view === 'section' && part.layer === 'cover')
    if (covered) {
      apply('exploded', 1)
      options.onView?.(view)
    }
    choose(id)
    if (renderer) reframe()
    else showStill()
    return part
  }

  function apply(next: SpeakerView, fraction: number) {
    view = next
    spread = view === 'exploded' ? T.MathUtils.clamp(fraction, 0, 1) : 0
    if (!model) return
    model.setView(view, opened)
    // 스크롤처럼 조금씩 바뀌면 바로 따라가고, 크게 바뀌면 부드럽게 펼친다.
    if (calm.matches || !visible || (!opening && Math.abs(spread - opened) < 0.2)) {
      opening = null
      place(spread)
    } else {
      place(opened)
      opening = { from: opened, spent: 0 }
    }
  }
  function setView(next: SpeakerView, fraction = 1) {
    const same = view === next
    apply(next, fraction)
    const part = speakerParts.find(p => p.id === selected)
    if (part && (view === 'section' ? part.layer === 'cover' : view === 'exterior' && part.layer === 'inside')) choose(null)
    if (!renderer) showStill()
    else if (same && !move) {
      // 분해율만 바뀌면 사용자가 돌려 둔 방향을 지킨다.
      const ratio = now.distance / fit, shot = goal(now.yaw, now.pitch)
      now = { ...shot, distance: shot.distance * ratio }
      requestDraw()
    } else reframe()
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
    studio?.dispose()
    renderer?.dispose()
    // 브라우저가 WebGL 화면 수를 제한하므로 닫을 때 바로 돌려준다.
    renderer?.forceContextLoss()
    renderer = undefined
  }

  let drag: { id: number, x: number, y: number, distance: number } | undefined
  if (renderer) {
    canvas.tabIndex = 0
    canvas.setAttribute('role', 'application')
    canvas.setAttribute('aria-label', '스피커 모형. 방향키로 회전, 더하기와 빼기로 확대와 축소, Home으로 초기화, Enter로 가운데 부품 선택, Escape로 선택 해제')
    caption.setAttribute('aria-live', 'polite')
    Object.assign(canvas.style, {
      position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y',
      cursor: 'grab', outlineOffset: '-3px',
      // 확대했을 때 부품이 아래쪽 설명 줄에서 칼로 자른 듯 끊기지 않게 한다.
      maskImage: 'linear-gradient(#000 calc(100% - 28px), transparent)',
    })
    stage.append(canvas)
    if (options.controls ?? true) {
      const bar = document.createElement('div')
      // 320px 화면에서도 버튼 다섯 개가 한 줄에 들어가게 간격을 좁힌다. 글자가 더 크면 줄을 바꾼다.
      Object.assign(bar.style, { display: 'flex', flexWrap: 'wrap', gap: '2px' })
      const button = (label: string, content: string, action: () => void) => {
        const b = document.createElement('button')
        b.type = 'button'
        b.setAttribute('aria-label', label)
        b.innerHTML = content
        Object.assign(b.style, {
          minWidth: '44px', height: '44px', padding: '0 6px', display: 'grid', placeItems: 'center', cursor: 'pointer',
          border: '1px solid #66727c', borderRadius: '22px', background: '#1b2025', color: '#edf2f5',
          font: '600 14px/1 system-ui, sans-serif',
        })
        b.addEventListener('click', action, listener)
        bar.append(b)
      }
      const icon = (path: string) => '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
        'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg>'
      const spin = (angle: number) => {
        const from = move?.to ?? now
        go({ ...from, yaw: from.yaw + angle }, 300)
      }
      button('왼쪽으로 돌리기', icon(icons.left), () => spin(0.5))
      button('오른쪽으로 돌리기', icon(icons.right), () => spin(-0.5))
      button('축소', icon(icons.out), () => zoom(1.25, true))
      button('확대', icon(icons.in), () => zoom(0.8, true))
      button('처음 위치로', '처음으로', reset)
      foot.append(bar)
    }
    intersection.observe(panel)
    sizeObserver.observe(stage)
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
    // 손가락 하나로 가로로 밀면 회전하고 세로로 밀면 페이지를 스크롤한다. 두 손가락은 확대에 쓴다.
    const fingers = new Map<number, { x: number, y: number }>()
    const gap = () => {
      const [a, b] = [...fingers.values()]
      return Math.hypot(a.x - b.x, a.y - b.y)
    }
    let pinch = 0
    canvas.addEventListener('pointerdown', e => {
      if (e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (fingers.size === 2) {
        drag = undefined
        pinch = gap()
      } else if (fingers.size === 1) {
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0 }
      }
    }, listener)
    canvas.addEventListener('pointermove', e => {
      const finger = fingers.get(e.pointerId)
      if (!finger) return
      finger.x = e.clientX
      finger.y = e.clientY
      if (fingers.size === 2) {
        const next = gap()
        if (pinch > 0 && next > 0) zoom(pinch / next)
        pinch = next
      } else if (drag?.id === e.pointerId) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y
        drag.distance += Math.hypot(dx, dy)
        if (drag.distance > (e.pointerType === 'mouse' ? 4 : 9)) rotate(-dx * 0.008, dy * 0.008)
        drag.x = e.clientX
        drag.y = e.clientY
      }
    }, listener)
    canvas.addEventListener('pointerup', e => {
      if (drag?.id === e.pointerId && drag.distance <= (e.pointerType === 'mouse' ? 4 : 9)) {
        const rect = canvas.getBoundingClientRect()
        pick(2 * (e.clientX - rect.left) / rect.width - 1, 1 - 2 * (e.clientY - rect.top) / rect.height)
      }
    }, listener)
    canvas.addEventListener('lostpointercapture', e => {
      fingers.delete(e.pointerId)
      drag = undefined
      pinch = 0
      // 움직이는 동안 화질을 낮췄다면 선명하게 다시 그린다.
      if (quality < 1) requestDraw()
    }, listener)
    // 두 손가락일 때와 Ctrl+휠일 때만 브라우저 동작을 막는다. 보통 휠과 한 손가락 스크롤은 페이지에 맡긴다.
    canvas.addEventListener('touchmove', e => {
      if (e.touches.length > 1 && e.cancelable) e.preventDefault()
    }, { ...listener, passive: false })
    canvas.addEventListener('wheel', e => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const lines = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      zoom(Math.exp(T.MathUtils.clamp(lines, -60, 60) * 0.004))
    }, { ...listener, passive: false })
    canvas.addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      switch (e.key) {
        // 화살표 방향으로 모형을 민 것처럼 돈다. 끌어서 돌릴 때와 방향이 같다.
        case 'ArrowLeft': rotate(0.14, 0); break
        case 'ArrowRight': rotate(-0.14, 0); break
        case 'ArrowUp': rotate(0, 0.14); break
        case 'ArrowDown': rotate(0, -0.14); break
        case '+': case '=': zoom(0.85, true); break
        case '-': case '_': zoom(1.18, true); break
        case 'Home': reset(); break
        case 'Enter': pick(0, 0); break
        case 'Escape': select(null); break
        default: return
      }
      e.preventDefault()
    }, listener)
  }
  apply(view, 1)
  setPose(pose)
  return {
    setView, setPose, rotate, zoom, reset, select, highlight,
    get selected() { return selected },
    get view() { return view },
    get isStatic() { return !renderer },
    // 성능 확인용 값이다. 가만히 있으면 frames가 늘지 않아야 한다.
    get stats() {
      return {
        frames, idle: frames > 0 && !pending, geometries: info?.memory.geometries ?? 0, textures: info?.memory.textures ?? 0,
        calls: info?.render.calls ?? 0, triangles: info?.render.triangles ?? 0,
        distance: now.distance, opened, pixels: canvas.width,
      }
    },
    dispose() {
      if (disposed) return
      disposed = true
      release()
      panel.remove()
    },
  }
}

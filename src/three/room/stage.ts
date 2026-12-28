import * as T from 'three'
import { createRoom } from './room'

/**
 * 빈 요소에 캔버스를 붙이고 방을 그린다. WebGL을 쓸 수 없으면 null을 돌려준다.
 * 화면이 바뀐 때만 그리고, 가만히 두면 그리지 않는다.
 */
export function mountStage(host: HTMLElement, onLost: () => void) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })
  if (!context) return null
  const renderer = new T.WebGLRenderer({ canvas, context })
  // 그림자를 만들 때 한 번 흐려 두고, 그릴 때는 한 번만 읽는 방식이다. 넓은 조명의 부드러운 그늘에 맞고 가볍다.
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.VSMShadowMap
  renderer.toneMapping = T.NeutralToneMapping
  // 손가락으로 쓰거나 좁은 화면이면 그림자, 무늬, 픽셀 수를 줄인다.
  const small = matchMedia('(pointer: coarse)').matches || host.clientWidth < 600
  const room = createRoom({ small })
  host.append(canvas)

  let frame = 0, last = 0, slow = 16, quality = 1
  let sharpen: ReturnType<typeof setTimeout> | undefined

  function fit() {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return false
    const ratio = Math.min(window.devicePixelRatio, small ? 1.5 : 1.6) * quality
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) renderer.setDrawingBufferSize(w, h, ratio)
    return true
  }
  // 연달아 온 요청은 한 프레임으로 합친다.
  function draw() {
    if (!frame) frame = requestAnimationFrame(render)
  }
  function render(time: number) {
    frame = 0
    // 돌려 보는 동안 느리면 픽셀 수를 낮추고, 손을 멈추면 한 번 선명하게 다시 그린다.
    const gap = time - last
    if (gap < 250) {
      slow = slow * .7 + gap * .3
      if (slow > 42 && quality > .6) {
        quality -= .2
        slow = 16
      }
    }
    last = time
    if (!fit()) return
    renderer.render(room.scene, room.camera)
    clearTimeout(sharpen)
    if (quality < 1) {
      sharpen = setTimeout(() => {
        quality = 1
        last = 0
        draw()
      }, 260)
    }
  }
  const observer = new ResizeObserver(() => {
    room.resize(host.clientWidth, host.clientHeight)
    draw()
  })
  observer.observe(host)
  room.resize(host.clientWidth, host.clientHeight)

  let closed = false
  function dispose() {
    if (closed) return
    closed = true
    observer.disconnect()
    cancelAnimationFrame(frame)
    clearTimeout(sharpen)
    canvas.removeEventListener('webglcontextlost', lost)
    room.dispose()
    renderer.dispose()
    // 브라우저가 WebGL 화면 수를 제한하므로 닫을 때 바로 돌려준다.
    renderer.forceContextLoss()
    canvas.remove()
  }
  function lost() {
    dispose()
    onLost()
  }
  canvas.addEventListener('webglcontextlost', lost)
  draw()
  return { room, draw, dispose }
}

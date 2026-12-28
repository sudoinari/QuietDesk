// 테스트에서만 쓰는 도우미다. 앱 코드에서 가져오지 않는다.
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'
import { createServer } from 'vite'
import type { ViteDevServer } from 'vite'
import type { RoomViewerProps } from './RoomViewer'

/** 화면 한 장을 그리는 데 든 양. ms는 그리기 명령을 내린 때부터 그림이 끝날 때까지다. */
export interface Frame { calls: number; triangles: number; ms: number; pixels: number }

declare global {
  interface Window {
    showRoom: (props: RoomViewerProps | null) => void
    drawn: Frame[]
  }
}

// 브라우저를 설치하지 않은 컴퓨터에서는 이 검사를 건너뛴다.
export const hasBrowser = existsSync(chromium.executablePath())

// 예약 화면이 아직 없으므로 검사할 때만 빈 페이지에 뷰어를 붙인다.
const entry = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { RoomViewer } from '/src/three/room/index.ts'
let root
window.showRoom = props => {
  if (!props) { root?.unmount(); root = undefined; return }
  root ??= createRoot(document.getElementById('host'))
  root.render(createElement(RoomViewer, props))
}`
const page = `<!doctype html><html lang="ko"><meta name="viewport" content="width=device-width">
<body style="margin:0;background:#fdfcf8"><div id="host"></div><script type="module" src="/room-entry.js"></script></body></html>`

let server: ViteDevServer | undefined, browser: Browser | undefined, url = ''

export async function start() {
  server = await createServer({
    configFile: false, logLevel: 'error', appType: 'custom',
    // 검사 파일마다 따로 두어 동시에 돌아도 서로의 준비 파일을 지우지 않는다.
    cacheDir: 'test-results/.vite-room-' + process.pid,
    resolve: { alias: { '@': fileURLToPath(new URL('../..', import.meta.url)) } },
    optimizeDeps: { noDiscovery: true, include: ['react', 'react-dom/client', 'react/jsx-dev-runtime'] },
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
    plugins: [{
      name: 'room-page',
      resolveId: id => id === '/room-entry.js' ? id : undefined,
      load: id => id === '/room-entry.js' ? entry : undefined,
      configureServer: vite => {
        vite.middlewares.use('/room-check', (_request, response) => {
          response.setHeader('content-type', 'text/html; charset=utf-8')
          response.end(page)
        })
      },
    }],
  })
  await server.listen()
  const address = server.httpServer!.address()
  if (!address || typeof address === 'string') throw new Error('검사용 서버 주소를 알 수 없습니다.')
  url = 'http://127.0.0.1:' + address.port + '/room-check'
  // 그래픽 카드가 없어도 같은 그림이 나오도록 소프트웨어 WebGL을 쓴다.
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
}

export async function stop() {
  await browser?.close()
  await server?.close()
}

// 그리기 명령을 가로채 프레임마다 호출 수, 삼각형 수, 걸린 시간을 센다.
// 마지막에 픽셀 하나를 읽으면 그림이 끝날 때까지 기다리게 된다.
function countFrames() {
  let calls = 0, triangles = 0
  let gl: WebGL2RenderingContext | null = null
  const proto = WebGL2RenderingContext.prototype
  const { drawArrays, drawElements, drawArraysInstanced, drawElementsInstanced } = proto
  const add = (context: WebGL2RenderingContext, count: number, copies = 1) => {
    gl = context
    calls++
    triangles += count / 3 * copies
  }
  proto.drawArrays = function (mode, first, count) { add(this, count); drawArrays.call(this, mode, first, count) }
  proto.drawElements = function (mode, count, type, offset) { add(this, count); drawElements.call(this, mode, count, type, offset) }
  proto.drawArraysInstanced = function (mode, first, count, copies) {
    add(this, count, copies)
    drawArraysInstanced.call(this, mode, first, count, copies)
  }
  proto.drawElementsInstanced = function (mode, count, type, offset, copies) {
    add(this, count, copies)
    drawElementsInstanced.call(this, mode, count, type, offset, copies)
  }
  window.drawn = []
  const next = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = callback => next(time => {
    calls = triangles = 0
    const from = performance.now()
    callback(time)
    if (!calls || !gl) return
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    window.drawn.push({
      calls, triangles: Math.round(triangles), ms: performance.now() - from, pixels: gl.drawingBufferWidth * gl.drawingBufferHeight,
    })
  })
}

type Setup = { width: number; height: number; touch?: boolean; webgl?: boolean; scale?: number; props?: RoomViewerProps }

export async function open({ width, height, touch = false, webgl = true, scale = 1, props = {} }: Setup) {
  const context = await browser!.newContext({
    viewport: { width, height }, deviceScaleFactor: scale, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce',
  })
  // 고장이 나면 오래 기다리지 않고 바로 알린다.
  context.setDefaultTimeout(15_000)
  const tab = await context.newPage()
  const errors: string[] = []
  tab.on('console', message => {
    // 시간을 재려고 픽셀을 읽을 때 나오는 안내는 뷰어의 오류가 아니다.
    if (['error', 'warning'].includes(message.type()) && !message.text().includes('due to ReadPixels')) errors.push(message.text())
  })
  tab.on('pageerror', error => errors.push(error.message))
  if (!webgl) await tab.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
  await tab.addInitScript(countFrames)
  await tab.goto(url)
  await tab.waitForFunction(() => 'showRoom' in window)
    .catch(() => { throw new Error('검사 화면을 열지 못했습니다. ' + errors.join(' ')) })
  await render(tab, props)
  return { tab, errors, close: () => context.close() }
}

export async function render(tab: Page, props: RoomViewerProps | null) {
  await tab.evaluate(given => window.showRoom(given), props)
  await settle(tab)
}

// 새로 그린 화면이 없는 상태가 여섯 번 이어지면 멈춘 것으로 본다.
export async function settle(tab: Page) {
  await tab.evaluate(async () => {
    for (let calm = 0, seen = -1; calm < 6;) {
      calm = seen === window.drawn.length ? calm + 1 : 0
      seen = window.drawn.length
      // 화면 갱신을 한 번 거쳐야 크기 변화 알림이 전달된다. 시간만 기다리면 바쁠 때 놓친다.
      await new Promise(done => requestAnimationFrame(() => setTimeout(done, 20)))
    }
  })
}

/** 같은 화면을 여러 번 다시 그리게 하고, 다른 검사의 방해가 가장 적은 최솟값을 고른다. */
export async function measure(tab: Page, redraw: (turn: number) => Promise<void>, turns = 7): Promise<Frame> {
  await tab.evaluate(() => { window.drawn = [] })
  for (let i = 0; i < turns; i++) {
    await redraw(i)
    await tab.waitForFunction(n => window.drawn.length > n, i)
  }
  // 느릴 때 화질을 낮춰 그린 프레임은 빼고 본래 크기로 그린 것끼리 견준다.
  const all = await tab.evaluate(() => window.drawn)
  const full = Math.max(...all.map(frame => frame.pixels))
  const frames = all.filter(frame => frame.pixels === full)
  const best = frames.reduce((a, b) => a.ms <= b.ms ? a : b)
  return { ...best, ms: Math.round(best.ms) }
}

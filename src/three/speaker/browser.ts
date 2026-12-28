// 테스트에서만 쓰는 도우미다. 앱 코드에서 가져오지 않는다.
import { existsSync } from 'node:fs'
import { chromium } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'
import { createServer } from 'vite'
import type { ViteDevServer } from 'vite'
import type { mountSpeaker, SpeakerOptions } from './viewer'

declare global {
  interface Window {
    mountSpeaker: typeof mountSpeaker
    speaker: ReturnType<typeof mountSpeaker>
  }
}

// 브라우저를 설치하지 않은 컴퓨터에서는 이 검사를 건너뛴다.
export const hasBrowser = existsSync(chromium.executablePath())

// 아직 스피커를 붙인 화면이 없으므로 검사할 때만 빈 페이지를 띄운다. 아래 빈 칸은 스크롤 확인용이다.
const page = `<!doctype html><html lang="ko"><meta name="viewport" content="width=device-width"><body style="margin:0">
<div id="host" style="height:100vh"></div><div style="height:900px"></div>
<script type="module">import { mountSpeaker } from '/src/three/speaker/index.ts'; window.mountSpeaker = mountSpeaker</script></body></html>`

let server: ViteDevServer | undefined, browser: Browser | undefined, url = ''

export async function start() {
  server = await createServer({
    configFile: false, logLevel: 'error', appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] },
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
    plugins: [{
      name: 'speaker-page',
      configureServer: vite => {
        vite.middlewares.use('/speaker-check', (_request, response) => {
          response.setHeader('content-type', 'text/html; charset=utf-8')
          response.end(page)
        })
      },
    }],
  })
  await server.listen()
  const address = server.httpServer!.address()
  if (!address || typeof address === 'string') throw new Error('검사용 서버 주소를 알 수 없습니다.')
  url = 'http://127.0.0.1:' + address.port + '/speaker-check'
  // 그래픽 카드가 없어도 같은 그림이 나오도록 소프트웨어 WebGL을 쓴다.
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
}

export async function stop() {
  await browser?.close()
  await server?.close()
}

// 예약된 프레임이 없는 상태가 두 프레임 이어지면 멈춘 것으로 본다.
export async function settle(tab: Page) {
  await tab.evaluate(async () => {
    for (let calm = 0; calm < 2; calm = window.speaker.stats.idle ? calm + 1 : 0) await new Promise(requestAnimationFrame)
  })
}

type Setup = { width: number, height: number, motion?: boolean, touch?: boolean, webgl?: boolean, options?: SpeakerOptions }

export async function open({ width, height, motion = false, touch = false, webgl = true, options = {} }: Setup) {
  const context = await browser!.newContext({
    viewport: { width, height }, reducedMotion: motion ? 'no-preference' : 'reduce', hasTouch: touch, isMobile: touch,
  })
  const tab = await context.newPage()
  const errors: string[] = []
  tab.on('console', message => { if (['error', 'warning'].includes(message.type())) errors.push(message.text()) })
  tab.on('pageerror', error => errors.push(error.message))
  if (!webgl) await tab.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
  await tab.goto(url)
  await tab.waitForFunction(() => 'mountSpeaker' in window)
  await tab.evaluate(given => { window.speaker = window.mountSpeaker(document.getElementById('host')!, given) }, options)
  if (webgl) await settle(tab)
  return { tab, errors, close: () => context.close() }
}

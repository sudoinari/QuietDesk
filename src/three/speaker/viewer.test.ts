import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { hasBrowser, open, settle, start, stop } from './browser'

const shots = join(process.cwd(), 'test-results', 'speaker')

describe.skipIf(!hasBrowser)('스피커 뷰어 조작', () => {
  beforeAll(async () => {
    mkdirSync(shots, { recursive: true })
    await start()
  }, 60_000)
  afterAll(stop)

  it('320px 터치 화면에서 버튼이 44px 이상이고 가로로 넘치지 않는다', async () => {
    const { tab, errors, close } = await open({ width: 320, height: 480, touch: true })
    await tab.screenshot({ path: join(shots, 'mobile.png') })
    await tab.evaluate(() => window.speaker.setView('exploded'))
    await settle(tab)
    await tab.screenshot({ path: join(shots, 'mobile-exploded.png') })
    const layout = await tab.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      smallest: Math.min(...[...document.querySelectorAll('button')].flatMap(b => [b.offsetWidth, b.offsetHeight])),
    }))
    expect(layout.overflow).toBeLessThanOrEqual(0)
    expect(layout.smallest).toBeGreaterThanOrEqual(44)
    expect(errors).toEqual([])
    await close()
  }, 60_000)

  it('부품을 고르면 분해 상태를 지키며 부드럽게 다가가고 두 손가락으로 더 확대한다', async () => {
    const { tab, close } = await open({ width: 260, height: 220, motion: true, touch: true, options: { view: 'exploded' } })
    const path = await tab.evaluate(async () => {
      const settled = async (watch?: () => void) => {
        for (let calm = 0; calm < 2; calm = window.speaker.stats.idle ? calm + 1 : 0) {
          await new Promise(requestAnimationFrame)
          watch?.()
        }
      }
      const far = window.speaker.stats.distance, seen = new Set<number>()
      window.speaker.select('battery')
      await settled(() => seen.add(Math.round(window.speaker.stats.distance)))
      const { distance, opened } = window.speaker.stats
      return { far, steps: seen.size, near: distance, opened, view: window.speaker.view }
    })
    // 시작과 끝 사이의 중간 거리를 거쳤으면 순간 이동이 아니다.
    expect(path.steps).toBeGreaterThan(3)
    expect(path.near).toBeLessThan(path.far * 0.6)
    expect([path.opened, path.view]).toEqual([1, 'exploded'])
    const touch = await tab.context().newCDPSession(tab)
    const points = (half: number) => [{ x: 130 - half, y: 60, id: 1 }, { x: 130 + half, y: 60, id: 2 }]
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(30) })
    for (const half of [40, 55, 70]) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(half) })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await tab.waitForFunction(from => window.speaker.stats.distance < from * 0.8, path.near)
    await close()
  }, 60_000)
})

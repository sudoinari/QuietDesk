import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { hasBrowser, open, start, stop } from './browser'

describe.skipIf(!hasBrowser)('스피커 뷰어의 자원과 확대', () => {
  beforeAll(start, 60_000)
  afterAll(stop)

  it('여러 번 열고 닫아도 기하와 질감 수가 늘지 않고 가만히 두면 그리지 않는다', async () => {
    const { tab, errors, close } = await open({ width: 260, height: 220 })
    const result = await tab.evaluate(async () => {
      const settled = async () => {
        for (let calm = 0; calm < 2; calm = window.speaker.stats.idle ? calm + 1 : 0) await new Promise(requestAnimationFrame)
      }
      // 분해, 단면, 외형을 한 번씩 연 뒤 남아 있는 기하와 질감 수
      const cycle = async () => {
        for (const view of ['exploded', 'section', 'exterior'] as const) {
          window.speaker.setView(view)
          await settled()
        }
        return [window.speaker.stats.geometries, window.speaker.stats.textures]
      }
      const first = await cycle(), later = [await cycle(), await cycle()]
      const idle = window.speaker.stats.frames
      await new Promise(done => setTimeout(done, 500))
      const still = window.speaker.stats.frames - idle
      // 뷰어를 통째로 닫았다가 다시 여는 경우다.
      const reopened: number[][] = [], left: number[][] = []
      for (let i = 0; i < 2; i++) {
        const old = window.speaker
        old.dispose()
        left.push([old.stats.geometries, old.stats.textures])
        window.speaker = window.mountSpeaker(document.getElementById('host')!)
        await settled()
        // 외형과 분해를 한 번씩 그리면 모든 부품이 그래픽 메모리에 올라간다.
        window.speaker.setView('exploded')
        await settled()
        reopened.push([window.speaker.stats.geometries, window.speaker.stats.textures])
      }
      return { first, later, still, reopened, left, canvases: document.querySelectorAll('canvas').length }
    })
    console.info('기하·질감 수', JSON.stringify(result))
    expect(result.later).toEqual([result.first, result.first])
    expect(result.reopened).toEqual([result.first, result.first])
    expect(result.left).toEqual([[0, 0], [0, 0]])
    expect(result.still).toBe(0)
    expect(result.canvases).toBe(1)
    expect(errors).toEqual([])
    await close()
  }, 60_000)

  it('Ctrl+휠, 버튼, 키보드로 확대하고 보통 휠은 페이지를 스크롤한다', async () => {
    const { tab, close } = await open({ width: 260, height: 260 })
    const distance = () => tab.evaluate(() => window.speaker.stats.distance)
    const first = await distance()
    await tab.mouse.move(130, 60)
    await tab.mouse.wheel(0, 120)
    await tab.waitForFunction(() => scrollY > 0)
    expect(await distance()).toBe(first)
    await tab.evaluate(() => scrollTo(0, 0))
    await tab.keyboard.down('Control')
    await tab.mouse.wheel(0, -60)
    await tab.keyboard.up('Control')
    await tab.waitForFunction(from => window.speaker.stats.distance < from, first)
    expect(await tab.evaluate(() => scrollY)).toBe(0)
    const wheel = await distance()
    await tab.getByRole('button', { name: '확대' }).click()
    const button = await distance()
    expect(button).toBeLessThan(wheel)
    await tab.locator('canvas').press('-')
    expect(await distance()).toBeGreaterThan(button)
    await tab.getByRole('button', { name: '처음 위치로' }).click()
    expect(await distance()).toBeCloseTo(first, 3)
    await close()
  }, 60_000)

  it('WebGL을 쓸 수 없으면 정적 그림과 설명으로 바꾼다', async () => {
    const { tab, close } = await open({ width: 360, height: 300, webgl: false, options: { view: 'exploded' } })
    const result = await tab.evaluate(async () => {
      const image = document.querySelector('img')!
      await image.decode()
      window.speaker.select('battery')
      return { isStatic: window.speaker.isStatic, alt: image.alt, width: image.naturalWidth, text: document.querySelector('figcaption')!.textContent }
    })
    expect(result.isStatic).toBe(true)
    expect(result.alt).toContain('분해')
    expect(result.width).toBeGreaterThan(300)
    expect(result.text).toContain('배터리 팩')
    await close()
  }, 60_000)
})

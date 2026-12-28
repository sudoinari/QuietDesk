import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { SeatId } from '@/contracts'
import { hasBrowser, measure, open, render, settle, start, stop, type Frame } from './browser'

// 브라우저로 하는 검사를 한 파일에 모았다. 나누면 브라우저가 동시에 여러 개 떠서 다른 검사까지 느려진다.
// 사람이 눈으로 볼 화면과 측정값을 test-results/room에 남긴다.
const shots = join(process.cwd(), 'test-results', 'room')
const measured: SeatId[] = ['A02', 'F06', 'L08', 'W03']
const extra: SeatId[] = ['C04', 'F01', 'L05', 'W06']
const frames = (tab: Page) => tab.evaluate(() => window.drawn.length)
const seat = { selectedSeat: 'A02', speakerSeat: 'A02' } as const

// 가로로 넘치거나, 화면 밖으로 잘리거나, 손가락으로 누르기에 작은 버튼을 찾는다.
const layoutFaults = (tab: Page) => tab.evaluate(() => {
  const wide = document.documentElement.clientWidth
  const faults: string[] = []
  if (document.documentElement.scrollWidth > wide) faults.push('가로 스크롤')
  const boxes = [...document.querySelectorAll('button, select')].map(item => ({
    name: item.getAttribute('aria-label') ?? item.textContent, box: item.getBoundingClientRect(),
  }))
  boxes.forEach(({ name, box }, i) => {
    if (box.left < 0 || box.right > wide + .5) faults.push(name + ' 잘림')
    if (box.width < 43.5 || box.height < 43.5) faults.push(name + ' 작음')
    for (const other of boxes.slice(i + 1)) {
      const across = Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left)
      const down = Math.min(box.bottom, other.box.bottom) - Math.max(box.top, other.box.top)
      if (across > .5 && down > .5) faults.push(name + '와 ' + other.name + ' 겹침')
    }
  })
  return faults
})

describe.skipIf(!hasBrowser)('공간 뷰어 조작', () => {
  beforeAll(async () => {
    mkdirSync(shots, { recursive: true })
    await start()
  }, 60_000)
  afterAll(stop)

  it('전체, 입구, 안내판과 네 좌석 종류를 오류 없이 그린다', async () => {
    const { tab, errors, close } = await open({ width: 1200, height: 840 })
    const table: Record<string, Frame> = {}
    const press = (name: string) => tab.getByRole('button', { name }).click()
    // 중간에 멈춰도 어디까지 쟀는지 알 수 있게 화면마다 바로 적는다.
    const note = (name: string, frame: Frame) => {
      table[name] = frame
      writeFileSync(join(shots, 'frames.json'), JSON.stringify(table, null, 1))
    }
    for (const [file, name] of [['overview', '전체 보기'], ['entrance', '입구'], ['lounge', '안내판']]) {
      await press(name)
      await settle(tab)
      await tab.screenshot({ path: join(shots, file + '.png') })
      note(file, await measure(tab, () => press(name)))
    }
    for (const id of measured) {
      await render(tab, { selectedSeat: id, speakerSeat: id })
      await tab.screenshot({ path: join(shots, id + '.png') })
      note(id, await measure(tab, turn => tab.getByRole('application').press(turn % 2 ? 'ArrowLeft' : 'ArrowRight')))
    }
    for (const id of extra) {
      await render(tab, { selectedSeat: id, speakerSeat: id })
      await tab.screenshot({ path: join(shots, id + '.png') })
    }
    // 초안은 20~34번이었다. 가구를 고치다 묶음이 흩어지면 여기서 알 수 있다.
    for (const frame of Object.values(table)) expect(frame.calls).toBeLessThan(20)
    expect(errors).toEqual([])
    await close()
  }, 90_000)

  it('다섯 가지 화면 폭과 가로로 돌린 휴대전화에서 넘치거나 겹치지 않는다', async () => {
    const { tab, errors, close } = await open({ width: 320, height: 640, touch: true, props: seat })
    for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1024, 768], [1440, 900], [844, 390]]) {
      await tab.setViewportSize({ width, height })
      await settle(tab)
      expect(await layoutFaults(tab), width + 'px').toEqual([])
      // 화면을 돌려도 캔버스가 자리에 꼭 맞고, 세로 화면을 다 차지하지 않아 페이지를 넘길 수 있다.
      const fit = await tab.evaluate(() => {
        const canvas = document.querySelector('canvas')!, box = canvas.getBoundingClientRect()
        return { stretch: canvas.width / canvas.height / (box.width / box.height), tall: box.height / innerHeight }
      })
      expect(fit.stretch).toBeCloseTo(1, 1)
      expect(fit.tall).toBeLessThan(.9)
      await tab.screenshot({ path: join(shots, 'viewer-' + width + '.png') })
    }
    expect(errors).toEqual([])
    await close()
  }, 60_000)

  it('키보드, 한 손가락, 두 손가락으로 움직이고 가만히 두면 그리지 않는다', async () => {
    const { tab, errors, close } = await open({ width: 390, height: 844, touch: true, props: seat })
    const stage = tab.getByRole('application')
    const redraws = async (act: () => Promise<unknown>) => {
      const before = await frames(tab)
      await act()
      await tab.waitForFunction(n => window.drawn.length > n, before)
      await settle(tab)
    }
    await redraws(() => stage.press('ArrowLeft'))
    const still = await frames(tab)
    await tab.waitForTimeout(600)
    expect(await frames(tab)).toBe(still)

    // 브라우저에 손가락 위치를 직접 알려 실제 터치와 같은 길로 입력한다.
    const box = (await stage.boundingBox())!
    const x = box.x + box.width / 2, y = box.y + box.height / 2
    const phone = await tab.context().newCDPSession(tab)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: number[][]) =>
      phone.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([px, py], id) => ({ x: px, y: py, id })) })
    await redraws(async () => {
      await touch('touchStart', [x, y])
      for (const step of [20, 45, 70]) await touch('touchMove', [x + step, y])
      await touch('touchEnd')
    })
    expect(await stage.getAttribute('data-zoomed')).toBe('false')
    await redraws(async () => {
      await touch('touchStart', [x - 30, y], [x + 30, y])
      for (const step of [45, 60, 80]) await touch('touchMove', [x - step, y], [x + step, y])
      await touch('touchEnd')
    })
    expect(await stage.getAttribute('data-zoomed')).toBe('true')
    await redraws(() => stage.press('Home'))
    expect(await stage.getAttribute('data-zoomed')).toBe('false')
    await redraws(() => stage.press('Escape'))
    expect(await stage.getAttribute('data-overview')).toBe('true')
    await tab.screenshot({ path: join(shots, 'viewer-overview-390.png') })
    expect(errors).toEqual([])
    await close()
  }, 60_000)

  it('여러 번 열고 닫아도 캔버스와 그래픽 자원이 남지 않는다', async () => {
    const { tab, errors, close } = await open({ width: 390, height: 844 })
    for (let turn = 0; turn < 3; turn++) {
      await render(tab, seat)
      const canvas = await tab.evaluateHandle(() => document.querySelector('canvas')!)
      expect(await canvas.evaluate(item => item.getContext('webgl2')!.isContextLost())).toBe(false)
      await render(tab, null)
      expect(await tab.locator('canvas').count()).toBe(0)
      await tab.waitForFunction(item => item.getContext('webgl2')!.isContextLost(), canvas)
      await canvas.dispose()
    }
    expect(errors).toEqual([])
    await close()
  }, 60_000)

  it('3D가 끊기면 안내하고 같은 좌석으로 다시 연다', async () => {
    const { tab, close } = await open({ width: 390, height: 844, props: seat })
    await tab.evaluate(() => document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext())
    await tab.getByRole('button', { name: '3D 다시 열기' }).click()
    await tab.locator('canvas').waitFor()
    await settle(tab)
    expect(await tab.getByRole('application').getAttribute('aria-label')).toContain('A02 좌석')
    await close()
  }, 60_000)

  it('WebGL이 없으면 2D 지도로 안내한다', async () => {
    const { tab, errors, close } = await open({ width: 390, height: 844, webgl: false, props: seat })
    await tab.getByText('2D 좌석 지도를 이용해 주세요').waitFor()
    expect(await tab.locator('canvas').count()).toBe(0)
    expect(errors).toEqual([])
    await close()
  }, 30_000)
})

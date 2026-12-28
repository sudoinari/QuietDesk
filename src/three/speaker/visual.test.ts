import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { hasBrowser, open, settle, start, stop } from './browser'

// 사람이 눈으로 볼 화면을 test-results/speaker에 남긴다.
const shots = join(process.cwd(), 'test-results', 'speaker')

describe.skipIf(!hasBrowser)('스피커 모형 촬영', () => {
  beforeAll(async () => {
    mkdirSync(shots, { recursive: true })
    await start()
  }, 60_000)
  afterAll(stop)

  it('정면, 측면, 위, 단면, 분해와 확대 화면을 오류 없이 그린다', async () => {
    const { tab, errors, close } = await open({ width: 1200, height: 700 })
    const scenes: [string, () => void][] = [
      ['angle', () => {}],
      ['front', () => window.speaker.setPose('front')],
      ['side', () => window.speaker.setPose('side')],
      ['top', () => window.speaker.setPose('top')],
      ['section', () => { window.speaker.setView('section'); window.speaker.reset() }],
      ['exploded', () => window.speaker.setView('exploded')],
      ['zoom-driver', () => window.speaker.select('driverL')],
      ['zoom-board', () => window.speaker.select('board')],
      ['zoom-battery', () => window.speaker.select('battery')],
      ['zoom-radiator', () => window.speaker.select('radiatorR')],
    ]
    const times: string[] = []
    for (const [name, act] of scenes) {
      const from = performance.now()
      await tab.evaluate(act)
      await settle(tab)
      await tab.screenshot({ path: join(shots, name + '.png') })
      const { calls, triangles } = await tab.evaluate(() => window.speaker.stats)
      times.push(name + ' ' + Math.round(performance.now() - from) + 'ms ' + calls + '회 ' + triangles + '개')
    }
    console.info(times.join(', '), await tab.evaluate(() => window.speaker.stats))
    expect(errors).toEqual([])
    await close()
  }, 90_000)
})

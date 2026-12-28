import { expect, test, type Page } from '@playwright/test'
import { PATHS } from '../src/app/routes'

// 배포용 빌드에서 권한 차단, WebGL 없는 예약, 3D의 내려받기·그리기·해제를 확인하고 잰다.
// 그리기 시간은 컴퓨터마다 달라서 재지 않고, 어디서나 같은 횟수와 크기만 잰다.

interface Probe {
  /** 화면을 새로 그릴 때마다 그 한 번에 쓴 그리기 호출 수 */
  frames: number[]
  contexts: WebGL2RenderingContext[]
  micRequests: number
}

declare global {
  interface Window {
    probe: Probe
  }
}

/** 앱보다 먼저 실행해 그리기 명령, WebGL 화면, 마이크 요청을 센다. */
function installProbe() {
  const probe: Probe = { frames: [], contexts: [], micRequests: 0 }
  window.probe = probe

  let calls = 0
  const proto = WebGL2RenderingContext.prototype
  const { drawArrays, drawElements, drawArraysInstanced, drawElementsInstanced } = proto
  proto.drawArrays = function (...args) { calls++; drawArrays.apply(this, args) }
  proto.drawElements = function (...args) { calls++; drawElements.apply(this, args) }
  proto.drawArraysInstanced = function (...args) { calls++; drawArraysInstanced.apply(this, args) }
  proto.drawElementsInstanced = function (...args) { calls++; drawElementsInstanced.apply(this, args) }

  const nextFrame = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (callback) => nextFrame((time) => {
    calls = 0
    callback(time)
    if (calls > 0) probe.frames.push(calls)
  })

  const getContext = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, ...args: unknown[]) => unknown
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
    const context = getContext.apply(this, args)
    if (context instanceof WebGL2RenderingContext && !probe.contexts.includes(context)) probe.contexts.push(context)
    return context
  } as typeof HTMLCanvasElement.prototype.getContext

  const devices = navigator.mediaDevices
  const getUserMedia = devices.getUserMedia.bind(devices)
  devices.getUserMedia = (constraints) => {
    probe.micRequests++
    return getUserMedia(constraints)
  }
}

/** 받은 자바스크립트의 크기를 더한다. 압축을 푼 크기다. */
function countScripts(page: Page) {
  const sizes: Promise<number>[] = []
  page.on('response', (response) => {
    if (response.request().resourceType() === 'script') sizes.push(response.body().then((body) => body.length))
  })
  return async () => (await Promise.all(sizes)).reduce((sum, size) => sum + size, 0)
}

const frameCount = (page: Page) => page.evaluate(() => window.probe.frames.length)

/** 한 번 이상 그린 뒤 1초 동안 새로 그리지 않을 때까지 기다린다. 계속 그리는 화면이면 실패한다. */
async function expectIdle(page: Page) {
  await expect(async () => {
    const before = await frameCount(page)
    expect(before).toBeGreaterThan(0)
    await page.waitForTimeout(1_000)
    expect(await frameCount(page)).toBe(before)
  }).toPass({ timeout: 30_000 })
}

async function signIn(page: Page, next: string) {
  await page.goto(`${PATHS.auth}?next=${next}`)
  await page.getByRole('main').getByRole('button', { name: /하늘/ }).click()
  await expect(page).toHaveURL(new RegExp(`${next}$`))
}

test('스피커를 빌려 입실하기 전에는 주소를 바꿔도 마이크, 이어 듣기, 관리 화면이 열리지 않는다', async ({ page }) => {
  await page.addInitScript(installProbe)
  const main = page.getByRole('main')
  const closed = async () => {
    await expect(main.getByRole('button', { name: '마이크 연결' })).toHaveCount(0)
    await expect(main.getByRole('heading', { name: '집중 사운드' })).toHaveCount(0)
    await expect(main.getByRole('button', { name: '10초 미리듣기' })).toBeEnabled()
    expect(await page.evaluate(() => window.probe.micRequests)).toBe(0)
  }

  // 로그인하지 않음
  await page.goto(`${PATHS.experience}?permission=granted&speaker=1#measure`)
  await expect(main.getByRole('link', { name: '계정 열기' })).toBeVisible()
  await closed()
  await page.goto(PATHS.admin)
  await expect(main.getByText('관리자 계정으로 로그인하면 좌석 현황을 볼 수 있어요.')).toBeVisible()
  await expect(main.getByRole('heading', { name: '좌석 현황' })).toHaveCount(0)

  // 로그인했지만 입실하지 않음
  await signIn(page, PATHS.experience)
  await expect(main.getByText(/지금 이용 중인 좌석이 없어요/)).toBeVisible()
  await closed()
  await page.goto(PATHS.admin)
  await expect(main.getByText('관리자만 볼 수 있어요.')).toBeVisible()
  await expect(main.getByRole('heading', { name: '좌석 현황' })).toHaveCount(0)

  // 입실했지만 스피커를 빌리지 않음
  await page.goto(PATHS.booking)
  await main.getByRole('button', { name: /^A01 .*빈자리$/ }).click()
  await main.getByRole('button', { name: '예약 확인' }).click()
  await page.getByRole('button', { name: '모의 결제하고 예약' }).click()
  await main.getByRole('link', { name: '내 좌석 열기' }).click()
  await main.getByRole('button', { name: 'A01 입실하기' }).click()
  await expect(main.getByRole('heading', { name: 'A01 · 일반석' })).toBeVisible()
  await page.goto(PATHS.experience)
  await expect(main.getByRole('link', { name: '스피커 추가 신청' })).toBeVisible()
  await closed()
})

test('320px에서 WebGL이 없어도 3D 코드를 받지 않고 2D 지도로 예약한다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'WebGL2RenderingContext')
    HTMLCanvasElement.prototype.getContext = () => null
  })
  const scriptBytes = countScripts(page)
  const main = page.getByRole('main')
  await signIn(page, PATHS.booking)
  await main.getByRole('button', { name: /^A01 .*빈자리$/ }).click()
  await expect(main.getByText(/3D를 표시할 수 없습니다/)).toBeVisible()
  await main.getByRole('button', { name: '예약 확인' }).click()
  await page.getByRole('button', { name: '모의 결제하고 예약' }).click()
  await expect(main.getByRole('heading', { name: 'A01 자리를 예약했어요' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  // 3D 묶음 하나가 500kB를 넘으므로, 받았다면 이 한도를 넘는다.
  expect(await scriptBytes()).toBeLessThan(500_000)
})

test('홈은 3D 코드 없이 열리고, 스피커 3D는 누를 때 받아 가만히 두면 그리지 않는다', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript(installProbe)
  const scriptBytes = countScripts(page)
  await page.goto(PATHS.home)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.waitForLoadState('networkidle')
  const first = await scriptBytes()
  expect(first).toBeLessThan(400_000)
  expect(await page.evaluate(() => window.probe.contexts.length)).toBe(0)

  await page.getByRole('button', { name: '스피커 3D 보기' }).click()
  await expect(page.locator('#home-viewer canvas')).toBeVisible({ timeout: 20_000 })
  await expectIdle(page)
  const added = (await scriptBytes()) - first
  expect(added).toBeGreaterThan(500_000)
  const calls = await page.evaluate(() => Math.max(...window.probe.frames))
  // 단위 검사에서 가장 많이 그리는 분해 화면이 95번이다.
  expect(calls).toBeLessThanOrEqual(100)
  console.info(`[측정] 홈 JS ${first}바이트, 스피커 3D 추가 ${added}바이트, 프레임당 그리기 최대 ${calls}번, 정지 1초 동안 0번`)
})

test('예약의 공간 3D를 여러 번 드나들어도 WebGL 화면이 쌓이지 않는다', async ({ page }) => {
  test.setTimeout(90_000)
  await page.addInitScript(installProbe)
  const banner = page.getByRole('banner')
  const main = page.getByRole('main')
  const alive = () => page.evaluate(() => window.probe.contexts.filter((context) => !context.isContextLost()).length)

  await page.goto(PATHS.booking)
  await main.getByRole('button', { name: /^A01 .*빈자리$/ }).click()
  for (let turn = 0; turn < 3; turn++) {
    // 고른 자리는 저장되므로 돌아오면 착석 시점이 다시 열린다.
    await expect(main.locator('canvas')).toBeVisible({ timeout: 20_000 })
    if (turn === 0) await expectIdle(page)
    expect(await alive()).toBe(1)
    await banner.getByRole('link', { name: '이용권', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: '이용권' })).toBeVisible()
    await expect.poll(alive).toBe(0)
    await banner.getByRole('link', { name: '좌석 예약', exact: true }).click()
  }
  const { opened, calls } = await page.evaluate(() => ({ opened: window.probe.contexts.length, calls: Math.max(...window.probe.frames) }))
  expect(opened).toBeGreaterThanOrEqual(3)
  expect(calls).toBeLessThan(40)
  console.info(`[측정] 공간 3D 프레임당 그리기 최대 ${calls}번, 연 화면 ${opened}개, 떠난 뒤 남은 화면 0개`)
})

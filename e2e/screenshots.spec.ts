import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { PATHS } from '../src/app/routes'

// 제출 문서(README)에 넣을 실제 화면을 docs/screenshots/에 찍는다. 로컬 데모 모드의 합성 자료다.
const DIR = 'docs/screenshots'

test.use({ viewport: { width: 1280, height: 860 }, reducedMotion: 'reduce' })
test.beforeAll(() => mkdirSync(DIR, { recursive: true }))

/** 화면 전체(기본) 또는 한 영역을 찍는다. 이미 있는 그림은 두므로 다시 찍으려면 파일을 지운다. */
async function shot(target: Page | Locator, name: string) {
  const path = `${DIR}/${name}.png`
  if (!existsSync(path)) await target.screenshot({ path })
}

/** 3D 화면이 뜨고 첫 그림이 그려질 때까지 기다린다. */
async function waitFor3d(area: Locator) {
  await expect(area.locator('canvas').first()).toBeVisible({ timeout: 30_000 })
  await area.page().waitForTimeout(2_000)
}

test('홈, 소음 지도, 이용권', async ({ page }) => {
  await page.goto(PATHS.home)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await shot(page, '01-home')
  await page.goto(PATHS.passes)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await shot(page, '05-passes')
  await page.goto(PATHS.noiseMap)
  await page.getByRole('button', { name: '합성 예시' }).click()
  await shot(page, '12-noise-map-example')
})

test('예약, 내 좌석, 좌석 이동, 외출', async ({ page }) => {
  test.setTimeout(120_000)
  const main = page.getByRole('main')
  await page.goto(`${PATHS.auth}?next=${PATHS.booking}`)
  await main.getByRole('button', { name: /하늘/ }).click()
  await main.getByRole('button', { name: /^A01 .*빈자리$/ }).click()
  await main.getByRole('checkbox', { name: /스피커 빌리기/ }).check()
  const seated = main.getByRole('region', { name: '착석 시점' })
  await waitFor3d(seated)
  await page.evaluate(() => window.scrollTo(0, 0))
  await shot(page, '02-booking-2d')
  await shot(seated, '04-seat-view')
  await main.getByRole('button', { name: '3D 공간' }).click()
  const map = main.getByRole('region', { name: '좌석 지도' })
  await waitFor3d(map)
  await shot(map, '03-booking-3d')

  await main.getByRole('button', { name: '예약 확인' }).click()
  await page.getByRole('button', { name: '모의 결제하고 예약' }).click()
  await main.getByRole('link', { name: '내 좌석 열기' }).click()
  await main.getByRole('button', { name: 'A01 입실하기' }).click()
  await expect(main.getByRole('heading', { name: 'A01 · 일반석' })).toBeVisible()
  await shot(page, '06-my-seat')

  await main.getByRole('link', { name: '좌석 이동' }).click()
  await main.getByRole('button', { name: /^A03 .*빈자리$/ }).click()
  await waitFor3d(main.getByRole('region', { name: '착석 시점' }))
  await page.evaluate(() => window.scrollTo(0, 0))
  await shot(page, '08-seat-move')

  await page.goto(PATHS.mySeat)
  await main.getByRole('button', { name: '외출' }).click()
  await expect(main.getByRole('button', { name: '복귀' })).toBeVisible()
  await shot(page, '07-outing')
})

test('이용 내역', async ({ page }) => {
  const main = page.getByRole('main')
  await page.goto(`${PATHS.auth}?next=${PATHS.history}`)
  await main.getByRole('button', { name: /바다/ }).click()
  await expect(main.getByText(/^오늘 순착석/)).toBeVisible()
  await shot(page, '13-history')
})

test('스피커 외형, 단면, 분해와 체험', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto(PATHS.experience)
  const views = page.getByRole('group', { name: '보는 방식' })
  await expect(views).toBeVisible({ timeout: 30_000 })
  const viewer = page.locator('.exp-viewer')
  await waitFor3d(viewer)
  await shot(page, '11-experience')
  for (const [label, name] of [['외형', '09-speaker-exterior'], ['단면', '10-speaker-section'], ['분해', '10-speaker-exploded']]) {
    await views.getByRole('button', { name: label }).click()
    await page.waitForTimeout(1_500)
    await shot(viewer, name)
  }
})

test('50석 음원의 파장, 이동 방향, 변화 지도와 결과 수치', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto(PATHS.researchSpace)
  const area = page.getByRole('region', { name: '공간 지도' })
  await expect(area).toBeVisible({ timeout: 30_000 })
  const busy = page.locator('.sp-work [aria-busy="true"]')
  const text = async () => (await page.locator('.sp-results, .sp-tables, .sp-stats, .sp-note').allInnerTexts()).join('\n\n')

  await expect(busy).toHaveCount(0)
  const representative = await text()

  await page.getByRole('button', { name: '50석 전체', exact: true }).click()
  await expect(area.getByText('음원 50개')).toBeVisible({ timeout: 60_000 })
  await expect(busy).toHaveCount(0)
  for (const [label, name] of [['파장의 모습', '14-wave-50'], ['이동 방향', '15-direction-50'], ['변화 지도', '16-change-50']]) {
    await area.getByRole('button', { name: label }).click()
    await page.waitForTimeout(500)
    await shot(area, name)
  }
  // 문서의 연구 결과 표는 이 파일의 값만 옮겨 적는다.
  const report = `[대표 음원 3개 · 기본 조건]\n${representative}\n\n[50석 전체]\n${await text()}\n`
  if (!existsSync(`${DIR}/research-results.txt`)) writeFileSync(`${DIR}/research-results.txt`, report)
})

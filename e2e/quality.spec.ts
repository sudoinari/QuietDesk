import { expect, test, type Page } from '@playwright/test'
import { PATHS } from '../src/app/routes'

// 로그인한 뒤의 화면과 가로로 돌린 휴대전화 화면을 찍고, 넘침과 이름 없는 조작부를 찾는다.
const SIZES = [
  { width: 320, height: 700 },
  { width: 844, height: 390 },
  { width: 1440, height: 900 },
]

/** 화면을 찍고, 가로로 넘치거나 화면 읽기 프로그램이 읽을 이름이 없는 조작부가 있으면 실패한다. */
async function inspect(page: Page, name: string) {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const { width } = page.viewportSize()!
  await page.screenshot({ path: `test-results/quality/${name}-${width}.png`, fullPage: true })
  const found = await page.evaluate(() => {
    const unnamed = [...document.querySelectorAll<HTMLElement>('button, a[href], input, select')]
      .filter((element) => element.checkVisibility())
      .filter((element) => {
        const labels = 'labels' in element ? [...((element as HTMLInputElement).labels ?? [])] : []
        const text = [element.getAttribute('aria-label'), element.textContent, ...labels.map((label) => label.textContent)]
        return !text.some((part) => part?.trim())
      })
      .map((element) => element.outerHTML.slice(0, 120))
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, unnamed }
  })
  expect(found.overflow, `${name} 가로 넘침`).toBeLessThanOrEqual(0)
  expect(found.unnamed, `${name} 이름 없는 조작부`).toEqual([])
}

for (const size of SIZES) {
  test(`${size.width}×${size.height} 로그인하지 않은 화면`, async ({ page }) => {
    await page.setViewportSize(size)
    for (const [name, path] of Object.entries(PATHS)) {
      await page.goto(path)
      if (path === PATHS.researchSpace) await expect(page.getByRole('region', { name: '공간 지도' })).toBeVisible({ timeout: 20_000 })
      await inspect(page, `out-${name}`)
    }
    await page.goto(PATHS.noiseMap)
    await page.getByRole('button', { name: '합성 예시' }).click()
    await inspect(page, 'out-noiseMap-example')
    await page.goto(PATHS.passes)
    await page.getByRole('button', { name: '기간권' }).click()
    await inspect(page, 'out-passes-period')
  })

  test(`${size.width}×${size.height} 예약부터 외출까지`, async ({ page }) => {
    await page.setViewportSize(size)
    const main = page.getByRole('main')
    await page.goto(`${PATHS.auth}?next=${PATHS.booking}`)
    await main.getByRole('button', { name: /하늘/ }).click()
    // 이용 내역과 내 좌석이 비어 있을 때의 모습
    for (const name of ['mySeat', 'history', 'extras'] as const) {
      await page.goto(PATHS[name])
      await inspect(page, `empty-${name}`)
    }
    await page.goto(PATHS.booking)
    await main.getByRole('button', { name: /^A01 .*빈자리$/ }).click()
    await main.getByRole('checkbox', { name: /스피커 빌리기/ }).check()
    await inspect(page, 'in-booking')
    await main.getByRole('button', { name: '예약 확인' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.screenshot({ path: `test-results/quality/in-dialog-${size.width}.png` })
    await page.getByRole('button', { name: '모의 결제하고 예약' }).click()
    await inspect(page, 'in-booked')
    await main.getByRole('link', { name: '내 좌석 열기' }).click()
    await main.getByRole('button', { name: 'A01 입실하기' }).click()
    await expect(main.getByRole('heading', { name: 'A01 · 일반석' })).toBeVisible()
    await main.getByRole('button', { name: '시간 연장' }).click()
    await inspect(page, 'in-mySeat')
    for (const name of ['experience', 'noiseMap', 'extras', 'auth'] as const) {
      await page.goto(PATHS[name])
      if (name === 'experience') await expect(main.getByRole('button', { name: '마이크 연결' })).toBeVisible()
      await inspect(page, `in-${name}`)
    }
    await page.goto(`${PATHS.booking}?mode=move`)
    await expect(main.getByRole('region', { name: '이동 요약' })).toBeVisible()
    await inspect(page, 'in-move')
    await page.goto(PATHS.mySeat)
    await main.getByRole('button', { name: '외출' }).click()
    await expect(main.getByRole('button', { name: '복귀' })).toBeVisible()
    await inspect(page, 'away-mySeat')
  })

  test(`${size.width}×${size.height} 기록이 있는 회원과 관리자`, async ({ page }) => {
    await page.setViewportSize(size)
    const main = page.getByRole('main')
    await page.goto(`${PATHS.auth}?next=${PATHS.passes}`)
    await main.getByRole('button', { name: /바다/ }).click()
    await main.getByRole('button', { name: '보관함' }).click()
    await expect(main.getByText('✓ 사용 가능')).toBeVisible()
    await inspect(page, 'sea-wallet')
    for (const view of ['', '?view=all', '?view=stats']) {
      await page.goto(PATHS.history + view)
      await expect(main.getByText(/^오늘 순착석/)).toBeVisible()
      await inspect(page, `sea-history${view.replace('?view=', '-')}`)
    }
    await page.goto(PATHS.auth)
    await main.getByRole('button', { name: '로그아웃' }).click()
    await main.getByRole('button', { name: /관리자/ }).click()
    await page.goto(PATHS.admin)
    await expect(main.getByRole('heading', { name: '좌석 현황' })).toBeVisible()
    await inspect(page, 'admin')
  })
}

test('움직임 줄이기를 켜면 스크롤 분해와 파동 재생이 멈춘 채로 열린다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(PATHS.researchSpace)
  await expect(page.getByRole('button', { name: '▶ 파동 재생' })).toBeVisible({ timeout: 20_000 })
  await page.goto(PATHS.experience)
  await expect(page.getByRole('button', { name: '분해' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/스크롤하면 모형이 분해돼요/)).toBeHidden()
})

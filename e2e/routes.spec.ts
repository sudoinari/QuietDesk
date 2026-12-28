import { expect, test } from '@playwright/test'
import { PATHS } from '../src/app/routes'

for (const path of Object.values(PATHS)) {
  test(`${path} 주소를 직접 열고 새로고침해도 화면이 나온다`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    // 체험 화면에는 계산 결과를 알리는 상태 문구가 더 있어서 데모 안내만 골라 본다.
    await expect(page.getByRole('status').filter({ hasText: '데모 모드' })).toBeVisible()
  })
}

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`${width}px에서 가로 스크롤이 생기지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const path of [PATHS.home, PATHS.auth, PATHS.researchSpace]) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(0)
    }
  })
}

test('좁은 화면에서 메뉴를 열어 다른 화면으로 간다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/')
  await page.getByRole('button', { name: '메뉴' }).click()
  await page.getByRole('navigation', { name: '모바일 메뉴' }).getByRole('link', { name: '이용권' }).click()
  await expect(page).toHaveURL(/\/passes$/)
  await expect(page.getByRole('navigation', { name: '모바일 메뉴' })).toBeHidden()
})

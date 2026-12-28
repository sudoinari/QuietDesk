import { expect, test } from '@playwright/test'
import { PATHS } from '../src/app/routes'

// 진짜 브라우저의 탭 두 개로 확인한다. 마이크는 브라우저가 만드는 가짜 장치이며 실제 소리를 녹음하지 않는다.
test.use({
  permissions: ['microphone'],
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
})

test('체험 화면에서 로그인하고 예약해 입실하면, 한 탭의 외출이 다른 탭의 마이크를 끈다', async ({ page, context }) => {
  const main = page.getByRole('main')
  await page.goto(PATHS.experience)
  await main.getByRole('link', { name: '계정 열기' }).click()
  await main.getByRole('button', { name: /하늘/ }).click()
  await expect(page).toHaveURL(/\/experience$/)

  await main.getByRole('link', { name: '좌석 예약하기' }).click()
  await main.getByRole('button', { name: /^A01 .*빈자리$/ }).click()
  await main.getByRole('checkbox', { name: /스피커 빌리기/ }).check()
  await main.getByRole('button', { name: '예약 확인' }).click()
  await page.getByRole('button', { name: '모의 결제하고 예약' }).click()
  await main.getByRole('link', { name: '내 좌석 열기' }).click()
  await main.getByRole('button', { name: 'A01 입실하기' }).click()
  await expect(main.getByRole('heading', { name: 'A01 · 일반석' })).toBeVisible()

  // 둘째 탭은 로그인하지 않아도 같은 회원과 좌석을 본다.
  const second = await context.newPage()
  await second.goto(PATHS.experience)
  await second.getByRole('button', { name: '마이크 연결' }).click()
  await expect(second.getByRole('button', { name: '측정 중지' })).toBeVisible()

  await main.getByRole('button', { name: '외출' }).click()
  await expect(second.getByRole('link', { name: '내 좌석에서 복귀하기' })).toBeVisible()
  await expect(second.getByRole('button', { name: '측정 중지' })).toBeHidden()

  // 복귀해도 마이크는 저절로 켜지지 않는다. 첫 탭에서 로그아웃하면 둘째 탭도 로그아웃된다.
  await main.getByRole('button', { name: '복귀' }).click()
  await expect(second.getByRole('button', { name: '마이크 연결' })).toBeVisible()
  await page.getByRole('banner').getByRole('link', { name: '하늘' }).click()
  await main.getByRole('button', { name: '로그아웃' }).click()
  await expect(second.getByRole('main').getByRole('link', { name: '계정 열기' })).toBeVisible()
})

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`${width}px 홈에서 스피커와 공간 3D를 열어도 가로로 넘치지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto(PATHS.home)
    for (const name of ['스피커', '공간']) {
      await page.getByRole('button', { name: `${name} 3D 보기` }).click()
      await expect(page.locator('#home-viewer canvas, #home-viewer img').first()).toBeVisible({ timeout: 20_000 })
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(0)
      // 뷰어가 넘친 부분을 가리므로, 버튼이 뷰어 안에 다 들어오는지 따로 잰다.
      const cut = await page.locator('#home-viewer').evaluate((viewer) => {
        const right = viewer.getBoundingClientRect().right
        return [...viewer.querySelectorAll('button')].filter((button) => button.getBoundingClientRect().right > right + 0.5).map((button) => button.textContent)
      })
      expect(cut).toEqual([])
      await page.locator('#home-viewer').screenshot({ path: `test-results/home-3d/${name}-${width}.png` })
    }
  })
}

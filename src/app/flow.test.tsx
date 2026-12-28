import { act, render, screen, within, type RenderResult } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { createFakeMic } from '@/audio/mic/fakeMic'
import { createFakeAudio } from '@/audio/sound/fakeAudio'
import { MS_PER_MINUTE, createManualClock, type AppServices, type Result } from '@/contracts'
import { createDemoServices } from '@/data/createServices'
import { sine } from '@/domain/signal/testSignals'
import AuthPage from '@/pages/auth'
import BookingPage from '@/pages/booking'
import ExperiencePage from '@/pages/experience'
import MySeatPage from '@/pages/my-seat'
import PassesPage from '@/pages/passes'
import { createSharedStorage } from '@/test/sharedStorage'
import { CurrentUseProvider } from './currentUse'
import { Layout } from './Layout'
import { PATHS } from './routes'
import { ServicesProvider } from './services'

// 여러 화면을 실제로 눌러 옮겨 다니며 예약부터 재방문까지 이어지는지 확인한다.
// 3D와 마이크 장치만 가짜이고 화면, 권한, 데모 저장소는 앱과 같다.

vi.mock('@/three/speaker', () => ({
  mountSpeaker: () => ({ setView: vi.fn(), select: vi.fn(), dispose: vi.fn() }),
}))

const START = Date.UTC(2026, 11, 28, 1, 0) // 한국 시간 오전 10시
const END = START + 120 * MS_PER_MINUTE

function must<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error.message)
  return result.value
}

function openApp(services: AppServices, path: string) {
  const mic = createFakeMic()
  const audio = createFakeAudio()
  const view = render(
    <ServicesProvider services={services}>
      <CurrentUseProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route element={<Layout />}>
              <Route path={PATHS.auth} element={<AuthPage />} />
              <Route path={PATHS.booking} element={<BookingPage />} />
              <Route path={PATHS.mySeat} element={<MySeatPage />} />
              <Route path={PATHS.passes} element={<PassesPage />} />
              <Route
                path={PATHS.experience}
                element={<ExperiencePage micEnvironment={mic.environment} createContext={audio.create} />}
              />
            </Route>
          </Routes>
        </MemoryRouter>
      </CurrentUseProvider>
    </ServicesProvider>,
    // 탭 두 개를 함께 그릴 때 서로의 화면을 찾지 않게 한다.
    { container: document.body.appendChild(document.createElement('div')) },
  )
  return { view, mic, audio, main: mainOf(view) }
}

const mainOf = (view: RenderResult) => within(within(view.container).getByRole('main'))
const seat = (id: string) => screen.findByRole('button', { name: new RegExp(`^${id} \\S+.* 빈자리$`) })

describe('처음부터 끝까지', { timeout: 60_000 }, () => {
  it('로그인, 예약, 모의 결제, 입실, 스피커 추가, 분석, 외출, 복귀, 이동, 연장, 퇴실이 이어진다', async () => {
    const user = userEvent.setup()
    const clock = createManualClock(START)
    const services = createDemoServices({ clock })
    const { mic, main } = openApp(services, PATHS.experience)
    const click = async (role: 'button' | 'link', name: string | RegExp) => user.click(await main.findByRole(role, { name }))

    // 체험 화면에서 로그인하면 체험 화면으로 돌아온다.
    await click('link', '계정 열기')
    await click('button', /하늘/)
    expect(await main.findByRole('region', { name: '입실 회원 기능' })).toBeInTheDocument()
    expect(main.queryByRole('button', { name: '마이크 연결' })).not.toBeInTheDocument()

    // 예약과 모의 결제
    await click('link', '좌석 예약하기')
    await user.click(await seat('A01'))
    await click('button', '예약 확인')
    await click('button', '모의 결제하고 예약')
    await main.findByRole('heading', { name: 'A01 자리를 예약했어요' })

    // 입실
    await click('link', '내 좌석 열기')
    await click('button', 'A01 입실하기')
    await main.findByRole('heading', { name: 'A01 · 일반석' })

    // 체험 화면에서 스피커를 신청하면 창이 바로 열리고, 결제한 뒤 체험 화면으로 돌아온다.
    await click('link', '소음 제어 체험')
    await click('link', '스피커 추가 신청')
    expect(await main.findByRole('region', { name: '스피커 추가' })).toBeInTheDocument()
    await click('button', '모의 결제하고 추가')

    // 분석. 가짜 마이크에 500Hz 소리를 1초 넣는다.
    await click('button', '마이크 연결')
    await main.findByRole('button', { name: '측정 중지' })
    act(() => mic.emit(sine({ hz: 500, amplitude: 0.5, seconds: 1, rate: 8000 })))
    expect(await main.findByRole('img', { name: '입력 파형' })).toBeVisible()
    expect(mic.liveTracks()).toBe(1)

    // 화면을 옮기면 마이크가 꺼진다.
    await user.click(within(screen.getByRole('navigation', { name: '주 메뉴' })).getByRole('link', { name: '이용권' }))
    expect(mic.liveTracks()).toBe(0)
    await user.click(screen.getByRole('link', { name: '하늘' }))
    await click('link', '내 좌석')

    // 외출: 체험 화면의 회원 기능이 닫히고, 50분이 지나면 그 화면에서도 알려 준다.
    await click('button', '외출')
    await main.findByRole('button', { name: '복귀' })
    await click('link', '소음 제어 체험')
    expect(await main.findByRole('link', { name: '내 좌석에서 복귀하기' })).toBeInTheDocument()
    expect(main.queryByRole('button', { name: '마이크 연결' })).not.toBeInTheDocument()
    clock.advance(50 * MS_PER_MINUTE)
    await act(async () => {
      window.dispatchEvent(new Event('focus'))
    })
    expect(await screen.findByText(/외출한 지 50분이 지났어요. 11:00까지/)).toBeInTheDocument()

    // 복귀해도 마이크는 저절로 켜지지 않는다.
    await click('link', '내 좌석에서 복귀하기')
    await click('button', '복귀')
    await main.findByRole('button', { name: '외출' })
    expect(mic.requests).toHaveLength(1)
    expect(mic.liveTracks()).toBe(0)

    // 이동: 예약 화면의 지도에서 고르고 내 좌석으로 돌아온다.
    await click('link', '좌석 이동')
    await user.click(await seat('F01'))
    await click('button', '이동 확인')
    await click('button', '이동 확정')
    await click('link', '내 좌석 열기')
    await main.findByRole('heading', { name: 'F01 · 집중석' })

    // 연장과 퇴실
    await click('button', '시간 연장')
    await click('button', '모의 결제하고 연장')
    await main.findByText('12:30까지 연장했어요.')
    expect(main.getByText('대여 중 · 12:30까지')).toBeVisible()
    await click('button', '퇴실')
    await click('button', '퇴실 확정')
    await main.findByText('퇴실했어요. 순착석 0분.')

    const payments = must(await services.payments.listMine())
    expect(payments.map((item) => [item.purpose, item.amountWon, item.isMock]).sort()).toEqual([
      ['extension', 880, true],
      ['seat', 3_500, true],
      ['speaker', 1_000, true],
    ])
    expect(must(await services.sessions.listMine())[0]).toMatchObject({
      seatId: 'F01', endReason: 'checkout', settlement: { netSeatedMinutes: 0, chargedMinutes: 50 },
    })
    expect(must(await services.speakers.listMine())).toMatchObject([{ status: 'ended' }])
  })

  it('이용권을 가진 회원은 결제 없이 예약하고, 다시 와도 남은 시간으로 이어서 쓴다', async () => {
    const user = userEvent.setup()
    const clock = createManualClock(START)
    const services = createDemoServices({ clock })
    const { view, main } = openApp(services, PATHS.passes)
    const click = async (role: 'button' | 'link', name: string | RegExp) => user.click(await main.findByRole(role, { name }))

    // 보관함에서 로그인하면 이용권 화면으로 돌아온다.
    await click('button', '보관함')
    await click('link', '로그인')
    await click('button', /바다/)

    // 첫 방문은 30분 앉고, 두 번째 방문은 60분 앉는다. 남은 시간은 45시간에서 시작한다.
    for (const [minutes, left] of [[30, '44시간 30분'], [60, '43시간 30분']] as const) {
      await click('button', '보관함')
      await click('link', '이 이용권으로 예약')
      await user.click(await seat('A01'))
      await click('button', '예약 확인')
      await click('button', '이용권 사용하고 예약')
      await click('link', '내 좌석 열기')
      await click('button', 'A01 입실하기')
      await main.findByRole('heading', { name: 'A01 · 일반석' })
      clock.advance(minutes * MS_PER_MINUTE)
      await click('button', '퇴실')
      await click('button', '퇴실 확정')
      await main.findByText(/^퇴실했어요/)

      await user.click(within(within(view.container).getByRole('navigation', { name: '주 메뉴' })).getByRole('link', { name: '이용권' }))
      await click('button', '보관함')
      expect(await main.findByText(`남은 시간 ${left}`)).toBeInTheDocument()
    }
    expect(must(await services.payments.listMine())).toHaveLength(0)
  })
})

describe('다른 탭의 마이크와 소리', { timeout: 30_000 }, () => {
  /** 두 탭 모두 체험 화면을 열어 둔다. */
  async function twoTabs() {
    const clock = createManualClock(START)
    const storage = createSharedStorage()
    const first = createDemoServices({ clock, storage: storage.openTab() })
    must(await first.auth.signIn({ kind: 'demo', accountId: 'demo-sky' }))
    const booked = must(
      await first.reservations.confirm({
        requestId: 'book', seatId: 'A01', range: { startAt: START, endAt: END }, funding: { kind: 'mock-payment' },
        withSpeaker: true, expectedTotalWon: 4_500, payment: 'approve',
      }),
    )
    must(await first.sessions.checkIn({ requestId: 'in', reservationId: booked.id }))
    const second = createDemoServices({ clock, storage: storage.openTab() })
    return { clock, first, tab: openApp(second, PATHS.experience) }
  }

  const causes: [string, (first: AppServices) => Promise<unknown>, number?][] = [
    ['외출', (first) => first.sessions.startOuting({ requestId: 'x' })],
    ['이동', (first) => first.sessions.move({ requestId: 'x', toSeatId: 'F01' })],
    ['퇴실', (first) => first.sessions.checkOut({ requestId: 'x' })],
    ['로그아웃', (first) => first.auth.signOut()],
    ['만료', (first) => first.sessions.getCurrent(), END],
  ]

  it.each(causes)('첫 탭에서 일어난 일(%s)이 둘째 탭의 마이크를 끈다', async (_name, cause, at) => {
    const { clock, first, tab } = await twoTabs()
    await userEvent.click(await tab.main.findByRole('button', { name: '마이크 연결' }))
    await tab.main.findByRole('button', { name: '측정 중지' })
    expect(tab.mic.liveTracks()).toBe(1)
    await act(async () => {
      if (at) clock.set(at)
      await cause(first)
    })
    expect(tab.mic.liveTracks()).toBe(0)
    expect(tab.main.queryByRole('button', { name: '측정 중지' })).not.toBeInTheDocument()
  })

  it.each(causes)('첫 탭에서 일어난 일(%s)이 둘째 탭의 이어 듣기를 끈다', async (_name, cause, at) => {
    const { clock, first, tab } = await twoTabs()
    await userEvent.click(await tab.main.findByRole('button', { name: '재생' }))
    expect(tab.audio.activeGraphs()).toBe(1)
    await act(async () => {
      if (at) clock.set(at)
      await cause(first)
    })
    expect(tab.audio.activeGraphs()).toBe(0)
  })
})

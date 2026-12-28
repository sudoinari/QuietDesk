import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import { AppRoutes } from '@/app/App'
import { CurrentUseProvider } from '@/app/currentUse'
import { PATHS } from '@/app/routes'
import { ServicesProvider } from '@/app/services'
import { createDemoServices } from '@/data/createServices'

// jsdom에는 WebGL이 없어 3D 뷰어를 가짜로 바꾸고, 언제 만들고 해제하는지만 확인한다.
const viewer = vi.hoisted(() => ({ mount: vi.fn(), dispose: vi.fn() }))
vi.mock('@/three/speaker', () => ({
  mountSpeaker: (host: HTMLElement) => {
    viewer.mount(host)
    return { dispose: viewer.dispose }
  },
}))

// 실제 헤더와 같은 공급자를 사용해 화면 이동 전후의 이용 상태를 비교한다.
function openHome() {
  const services = createDemoServices()
  render(
    <ServicesProvider services={services}>
      <CurrentUseProvider>
        <MemoryRouter>
          <AppRoutes />
        </MemoryRouter>
      </CurrentUseProvider>
    </ServicesProvider>,
  )
  return services
}

it('입실 전에는 예약으로 이동하고, 정적 미리보기에서 좌석 종류를 펼친다', async () => {
  const user = userEvent.setup()
  openHome()
  expect(await screen.findByRole('link', { name: '좌석 예약하기' })).toHaveAttribute('href', PATHS.booking)
  expect(screen.getByRole('link', { name: '스피커 소개' })).toHaveAttribute('href', PATHS.experience)
  expect(screen.queryByText(/준비 중/)).not.toBeInTheDocument()
  const counts = screen.getByLabelText('좌석 구성')
  expect(counts).toHaveTextContent('전체 좌석50석')
  await user.click(screen.getByText('좌석 유형 보기'))
  const details = screen.getByText('좌석 유형 보기').closest('details')!
  for (const count of [18, 16, 10, 6]) expect(within(details).getByText(`${count}석`)).toBeVisible()
})

it('스피커 3D는 누를 때만 만들고, 공간으로 바꾸거나 닫으면 해제한다', async () => {
  vi.stubGlobal('ResizeObserver', class {})
  const user = userEvent.setup()
  openHome()
  const speaker = await screen.findByRole('button', { name: '스피커 3D 보기' })
  expect(viewer.mount).not.toHaveBeenCalled()
  await user.click(speaker)
  await waitFor(() => expect(viewer.mount).toHaveBeenCalledTimes(1))
  expect(screen.getByRole('button', { name: '스피커 3D 닫기' })).toHaveAttribute('aria-expanded', 'true')

  // jsdom에는 WebGL이 없어 공간은 2D 지도 안내로 바뀐다.
  await user.click(screen.getByRole('button', { name: '공간 3D 보기' }))
  expect(viewer.dispose).toHaveBeenCalledTimes(1)
  expect(screen.getByText(/2D 지도에서 자리를 볼 수 있어요/)).toBeVisible()
  await user.click(screen.getByRole('button', { name: '공간 3D 닫기' }))
  expect(screen.queryByText(/2D 지도에서 자리를 볼 수 있어요/)).not.toBeInTheDocument()
  vi.unstubAllGlobals()
})

it('입실과 외출 뒤 헤더 로고로 돌아와도 같은 회원의 내 좌석을 연다', async () => {
  const user = userEvent.setup()
  const services = openHome()
  await screen.findByRole('link', { name: '좌석 예약하기' })
  await act(async () => {
    await services.auth.signIn({ kind: 'demo', accountId: 'demo-sky' })
    const startAt = services.clock.now()
    const booking = await services.reservations.confirm({
      requestId: 'home-book',
      seatId: 'A01',
      range: { startAt, endAt: startAt + 60 * 60_000 },
      funding: { kind: 'mock-payment' },
      withSpeaker: false,
      expectedTotalWon: 2000,
      payment: 'approve',
    })
    if (!booking.ok) throw new Error(booking.error.message)
    await services.sessions.checkIn({ requestId: 'home-in', reservationId: booking.value.id })
  })

  const main = within(screen.getByRole('main'))
  const mySeat = await main.findByRole('link', { name: '내 좌석' })
  expect(mySeat).toHaveAttribute('href', PATHS.mySeat)
  await user.click(mySeat)
  await main.findByRole('heading', { name: '내 좌석' })
  await act(async () => {
    await services.sessions.startOuting({ requestId: 'home-out' })
  })
  await user.click(screen.getByRole('link', { name: 'JUNGSAN STUDY 홈' }))
  expect(await main.findByRole('heading', { name: /외출/ })).toBeVisible()
  expect(main.getByText(/A01/)).toBeVisible()
  expect(main.getByRole('link', { name: '내 좌석' })).toHaveAttribute('href', PATHS.mySeat)
  expect(screen.getByRole('link', { name: '하늘' })).toBeVisible()
})

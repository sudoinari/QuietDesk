import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { AppServices } from '@/contracts'
import { createDemoServices } from '@/data/createServices'
import { AppRoutes } from './App'
import { CurrentUseProvider, useCurrentUse, usePermission } from './currentUse'
import { ErrorBoundary } from './ErrorBoundary'
import { PATHS } from './routes'
import { ServicesProvider } from './services'

function renderAt(path: string, services: AppServices = createDemoServices()) {
  render(
    <ServicesProvider services={services}>
      <CurrentUseProvider>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </CurrentUseProvider>
    </ServicesProvider>,
  )
  return services
}

describe('라우터와 공통 틀', () => {
  // 화면이 "준비 중"에서 실제 화면으로 바뀌어도 통과하도록 제목과 데모 안내만 확인한다.
  it.each(Object.values(PATHS))('%s 주소를 바로 열면 화면이 나온다', async (path) => {
    renderAt(path)
    expect((await screen.findAllByRole('heading', { level: 1 })).length).toBeGreaterThan(0)
    expect(screen.queryByText(/데모 모드/)).not.toBeInTheDocument()
  })

  it('없는 주소는 홈으로 가는 안내를 보여 준다', async () => {
    renderAt('/nothing-here')
    expect(await screen.findByRole('heading', { name: '없는 화면이에요' })).toBeInTheDocument()
  })

  it('메뉴는 다섯 개이고 연구 화면은 없다', async () => {
    renderAt('/')
    const menu = screen.getByRole('navigation', { name: '주 메뉴' })
    const names = within(menu)
      .getAllByRole('link')
      .map((link) => link.textContent)
    expect(names).toEqual(['홈', '좌석 예약', '이용권', '소음 제어 체험', '내 이용 내역'])
    await screen.findAllByRole('heading', { level: 1 })
  })

  it('다른 화면으로 옮기면 켜 둔 소리가 멈춘다', async () => {
    const services = renderAt('/experience')
    await screen.findAllByRole('heading', { level: 1 })
    const onStop = vi.fn()
    services.audio.acquire('playback', onStop)

    const menu = screen.getByRole('navigation', { name: '주 메뉴' })
    await userEvent.click(within(menu).getByRole('link', { name: '이용권' }))
    expect(await screen.findByRole('heading', { name: '이용권' })).toBeInTheDocument()
    expect(onStop).toHaveBeenCalledWith('page-left')
    expect(services.audio.current()).toBeNull()
  })

  it('합성 계정을 고르면 헤더에 별명이 나오고 로그아웃할 수 있다', async () => {
    renderAt('/auth')
    await userEvent.click(await screen.findByRole('button', { name: /바다/ }))
    const banner = screen.getByRole('banner')
    expect(within(banner).getByRole('link', { name: '바다' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '로그아웃' }))
    expect(within(banner).getByRole('link', { name: '로그인' })).toBeInTheDocument()
  })
})

it('한 화면에서 오류가 나면 안내를 보여 준다', () => {
  const silent = vi.spyOn(console, 'error').mockImplementation(() => {})
  function Broken(): never {
    throw new Error('테스트용 오류')
  }
  render(
    <ErrorBoundary>
      <Broken />
    </ErrorBoundary>,
  )
  expect(screen.getByRole('alert')).toHaveTextContent('화면을 열지 못했어요')
  silent.mockRestore()
})

it('입실, 외출에 따라 마이크 권한이 바뀌고 켜 둔 마이크가 멈춘다', async () => {
  const services = createDemoServices()
  function Probe() {
    const permission = usePermission('mic-analysis')
    const { current } = useCurrentUse()
    return (
      <p data-testid="probe">
        {permission.allowed ? '허용' : permission.reason} {current?.session.seatId}
      </p>
    )
  }
  render(
    <ServicesProvider services={services}>
      <CurrentUseProvider>
        <Probe />
      </CurrentUseProvider>
    </ServicesProvider>,
  )
  const probe = screen.getByTestId('probe')
  expect(probe).toHaveTextContent('signed-out')

  await act(async () => {
    await services.auth.signIn({ kind: 'demo', accountId: 'demo-sky' })
    const startAt = services.clock.now()
    const booked = await services.reservations.confirm({
      requestId: 'book',
      seatId: 'A01',
      range: { startAt, endAt: startAt + 60 * 60_000 },
      funding: { kind: 'mock-payment' },
      withSpeaker: true,
      expectedTotalWon: 2_500,
      payment: 'approve',
    })
    if (!booked.ok) throw new Error(booked.error.message)
    await services.sessions.checkIn({ requestId: 'in', reservationId: booked.value.id })
  })
  await waitFor(() => expect(probe).toHaveTextContent('허용 A01'))

  const onStop = vi.fn()
  services.audio.acquire('microphone', onStop)
  await act(async () => {
    await services.sessions.startOuting({ requestId: 'out' })
  })
  await waitFor(() => expect(probe).toHaveTextContent('away'))
  expect(onStop).toHaveBeenCalledWith('outing')
})

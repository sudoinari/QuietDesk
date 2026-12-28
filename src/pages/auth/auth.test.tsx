import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { AppRoutes } from '@/app/App'
import { CurrentUseProvider } from '@/app/currentUse'
import { ServicesProvider } from '@/app/services'
import { createManualClock, fail, type AppServices, type Result } from '@/contracts'
import { createDemoServices } from '@/data/createServices'
import { IDLE_SECONDS, writeKiosk } from './kiosk'

const START = Date.UTC(2026, 11, 28, 1, 0)

afterEach(() => {
  window.localStorage.clear()
  vi.useRealTimers()
})

function valueOf<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error.message)
  return result.value
}

const demo = () => createDemoServices({ clock: createManualClock(START) })

function open(services: AppServices, path = '/auth') {
  render(
    <ServicesProvider services={services}>
      <CurrentUseProvider>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </CurrentUseProvider>
    </ServicesProvider>,
  )
}

async function signInAndCheckIn(services: AppServices) {
  valueOf(await services.auth.signIn({ kind: 'demo', accountId: 'demo-sky' }))
  const booked = valueOf(
    await services.reservations.confirm({
      requestId: 'book',
      seatId: 'A01',
      range: { startAt: START, endAt: START + 60 * 60_000 },
      funding: { kind: 'mock-payment' },
      withSpeaker: false,
      expectedTotalWon: 2_000,
      payment: 'approve',
    }),
  )
  valueOf(await services.sessions.checkIn({ requestId: 'in', reservationId: booked.id }))
}

it('로그아웃은 퇴실이 아니라서 좌석 이용이 남는다', async () => {
  const user = userEvent.setup()
  const services = demo()
  await signInAndCheckIn(services)
  open(services)

  expect(await screen.findByText('지금 A01 자리를 이용 중이에요.')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '로그아웃' }))
  expect(services.auth.getState().status).toBe('signed-out')

  await user.click(screen.getByRole('button', { name: /하늘/ }))
  expect(valueOf(await services.sessions.getCurrent())?.session.seatId).toBe('A01')
})

it('로그인 뒤에는 앱 안의 정해진 화면으로만 돌아간다', async () => {
  const user = userEvent.setup()
  open(demo(), '/auth?next=https://example.com')
  await user.click(await screen.findByRole('button', { name: /하늘/ }))
  expect(await screen.findByRole('button', { name: '로그아웃' })).toBeInTheDocument()
})

it('공용 키오스크에서 예약을 끝내고 잠그면 계정만 닫힌다', async () => {
  const user = userEvent.setup()
  const services = demo()
  valueOf(await services.auth.signIn({ kind: 'demo', accountId: 'demo-sky' }))
  writeKiosk(true)
  open(services, '/booking')

  await user.click(await screen.findByRole('button', { name: /^A01 .* 빈자리$/ }))
  await user.click(screen.getByRole('button', { name: '예약 확인' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '모의 결제하고 예약' }))
  await user.click(await screen.findByRole('button', { name: '지금 잠그기' }))

  expect(await screen.findByText('계정 화면을 잠갔어요. 좌석 이용은 그대로예요.')).toBeInTheDocument()
  expect(services.auth.getState().status).toBe('signed-out')
  const seats = valueOf(await services.reservations.listOccupancy({ startAt: START, endAt: START + 1 }))
  expect(seats.some((item) => item.seatId === 'A01')).toBe(true)
})

it('공용 키오스크에서 한동안 손을 대지 않으면 잠긴다', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const services = demo()
  await signInAndCheckIn(services)
  writeKiosk(true)
  open(services)
  await screen.findByRole('button', { name: '로그아웃' })

  await act(async () => {
    await vi.advanceTimersByTimeAsync(IDLE_SECONDS * 1000)
  })
  expect(await screen.findByText('계정 화면을 잠갔어요. 좌석 이용은 그대로예요.')).toBeInTheDocument()
  expect(services.auth.getState().status).toBe('signed-out')
})

it('서버 모드는 이메일, 비밀번호, 별명만 받고 확인 메일 안내를 보여 준다', async () => {
  const user = userEvent.setup()
  const base = demo()
  const signUp = vi.fn(async () => fail('not-signed-in', '확인 메일을 보냈어요.'))
  open({ ...base, mode: 'server', auth: { ...base.auth, demoAccounts: [], signUp } })

  await user.click(await screen.findByRole('button', { name: '새로 가입' }))
  await user.type(screen.getByLabelText('이메일'), 'a@example.com')
  await user.type(screen.getByLabelText('비밀번호'), 'secret-1')
  await user.type(screen.getByLabelText('별명 (12자까지)'), '별')
  expect(screen.queryByLabelText(/실명|학번|전화/)).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '가입하기' }))

  expect(signUp).toHaveBeenCalledWith({ email: 'a@example.com', password: 'secret-1', nickname: '별' })
  expect(await screen.findByRole('alert')).toHaveTextContent('확인 메일을 보냈어요')
})

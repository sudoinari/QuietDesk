import { act, configure, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { CurrentUseProvider } from '@/app/currentUse'
import { PATHS } from '@/app/routes'
import { ServicesProvider } from '@/app/services'
import { createManualClock, fail, type AppServices, type ManualClock, type SeatFunding } from '@/contracts'
import { createDemoServices } from '@/data/createServices'
import MySeatPage from './index'

// 여러 테스트가 함께 돌 때도 화면이 바뀔 때까지 기다린다.
configure({ asyncUtilTimeout: 5_000 })

const MINUTE = 60_000
const START = Date.parse('2026-12-28T10:00:00+09:00')

interface BookOptions {
  readonly account?: 'demo-sky' | 'demo-sea'
  readonly funding?: SeatFunding
  readonly expectedTotalWon?: number
}

/** 로그인하고 A01을 지금부터 2시간 예약해 둔다. */
async function prepare(
  services: AppServices,
  { account = 'demo-sky', funding = { kind: 'mock-payment' }, expectedTotalWon = 3_500 }: BookOptions = {},
) {
  await services.auth.signIn({ kind: 'demo', accountId: account })
  const booked = await services.reservations.confirm({
    requestId: 'test-book',
    seatId: 'A01',
    range: { startAt: START, endAt: START + 120 * MINUTE },
    funding,
    withSpeaker: false,
    expectedTotalWon,
    payment: 'approve',
  })
  if (!booked.ok) throw new Error(booked.error.message)
}

function open(services: AppServices) {
  return render(
    <ServicesProvider services={services}>
      <CurrentUseProvider>
        <MemoryRouter initialEntries={[PATHS.mySeat]}>
          <MySeatPage />
        </MemoryRouter>
      </CurrentUseProvider>
    </ServicesProvider>,
  )
}

async function setup(options?: BookOptions) {
  const clock = createManualClock(START)
  const services = createDemoServices({ clock })
  await prepare(services, options)
  open(services)
  return { clock, services, user: userEvent.setup() }
}

/** 시간을 흘려보내고, 창으로 돌아온 것처럼 다시 읽게 한다. */
async function passTime(clock: ManualClock, minutes: number) {
  clock.advance(minutes * MINUTE)
  await act(async () => {
    window.dispatchEvent(new Event('focus'))
  })
}

async function checkIn(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'A01 입실하기' }))
  await screen.findByRole('heading', { name: 'A01 · 일반석' })
}

async function currentUse(services: AppServices) {
  const result = await services.sessions.getCurrent()
  if (!result.ok) throw new Error(result.error.message)
  return result.value
}

const timer = () => screen.getByRole('timer', { name: '남은 시간' })
const region = (name: string) => within(screen.getByRole('region', { name }))

describe('내 좌석', { timeout: 30_000 }, () => {
  it('입실, 외출, 복귀, 연장, 스피커 추가, 이동, 퇴실이 화면 조작으로 이어진다', async () => {
    const { clock, services, user } = await setup()
    await checkIn(user)
    expect(timer()).toHaveTextContent('02:00:00')

    await user.click(screen.getByRole('button', { name: '외출' }))
    expect(await screen.findByText('자리는 유지되고 이용 시간은 계속 차감돼요')).toBeVisible()
    expect(screen.getByText(/복귀 마감/)).toHaveTextContent('11:00')
    expect(screen.queryByRole('button', { name: '시간 연장' })).not.toBeInTheDocument()

    await passTime(clock, 50)
    expect(await screen.findByText(/외출한 지 50분이 지났어요/)).toBeVisible()
    expect(screen.getByRole('timer', { name: '복귀까지 남은 시간' })).toHaveTextContent('00:10:00')
    expect(timer()).toHaveTextContent('01:10:00')

    await user.click(screen.getByRole('button', { name: '복귀' }))
    expect(await screen.findByRole('button', { name: '외출' })).toBeVisible()

    // 연장: 확정 전에 새 종료 시각과 추가 요금이 보인다.
    await user.click(screen.getByRole('button', { name: '시간 연장' }))
    expect(await region('시간 연장').findByText(/12:30/)).toBeVisible()
    await user.click(region('시간 연장').getByRole('button', { name: '30분 늘리기' }))
    expect(await region('시간 연장').findByText(/13:00/)).toBeVisible()
    expect(region('시간 연장').getByText('1,250원')).toBeVisible()
    await user.click(region('시간 연장').getByRole('button', { name: '모의 결제하고 연장' }))
    expect(await screen.findByText('13:00까지 연장했어요.')).toBeVisible()

    // 남은 130분은 150분으로 올려 1,250원이다.
    await user.click(screen.getByRole('button', { name: '스피커 추가' }))
    expect(await region('스피커 추가').findByText('2시간 30분')).toBeVisible()
    expect(region('스피커 추가').getByText('1,250원')).toBeVisible()
    await user.click(region('스피커 추가').getByRole('button', { name: '모의 결제하고 추가' }))
    expect(await screen.findByText('대여 중 · 13:00까지')).toBeVisible()

    // 이동은 예약 화면의 지도에서 한다. 옮긴 결과가 이 화면에 그대로 이어진다.
    expect(screen.getByRole('link', { name: '좌석 이동' })).toHaveAttribute('href', '/booking?mode=move')
    await act(async () => {
      await services.sessions.move({ requestId: 'move', toSeatId: 'F01' })
    })
    expect(await screen.findByRole('heading', { name: 'F01 · 집중석' })).toBeVisible()
    expect(screen.getByText('대여 중 · 13:00까지')).toBeVisible()

    await passTime(clock, 10)
    await user.click(screen.getByRole('button', { name: '퇴실' }))
    const preview = region('퇴실하기 전에 확인')
    expect(preview.getByText('지금 11:00')).toBeVisible()
    expect(preview.getByText('10분')).toBeVisible()
    expect(preview.getByText('퇴실과 함께 바로 끝남')).toBeVisible()
    await user.click(preview.getByRole('button', { name: '퇴실 확정' }))

    expect(await screen.findByText('퇴실했어요. 순착석 10분.')).toBeVisible()
    expect(await screen.findByText(/최근 이용: F01 · 직접 퇴실/)).toBeVisible()
    expect(await currentUse(services)).toBeNull()
  })

  it('모의 결제에 실패하면 종료 시각이 그대로다', async () => {
    const { services, user } = await setup()
    await checkIn(user)
    await user.click(screen.getByRole('button', { name: '시간 연장' }))
    await user.click(await screen.findByRole('radio', { name: '실패' }))
    await user.click(screen.getByRole('button', { name: '모의 결제하고 연장' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('모의 결제가 완료되지 않았어요.')
    expect((await currentUse(services))?.session.endsAt).toBe(START + 120 * MINUTE)
  })

  it('연장 응답을 받지 못해 다시 눌러도 한 번만 연장하고 결제한다', async () => {
    const clock = createManualClock(START)
    const real = createDemoServices({ clock })
    let lost = true
    const services: AppServices = {
      ...real,
      sessions: {
        ...real.sessions,
        async extend(command) {
          const result = await real.sessions.extend(command)
          if (!lost) return result
          lost = false
          return fail('offline', '연결이 끊겼어요.')
        },
      },
    }
    await prepare(services)
    open(services)
    const user = userEvent.setup()
    await checkIn(user)

    await user.click(screen.getByRole('button', { name: '시간 연장' }))
    await user.click(await screen.findByRole('button', { name: '모의 결제하고 연장' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('연결이 끊겼어요.')
    await user.click(await screen.findByRole('button', { name: '모의 결제하고 연장' }))

    expect(await screen.findByText('12:30까지 연장했어요.')).toBeVisible()
    expect((await currentUse(services))?.session.endsAt).toBe(START + 150 * MINUTE)
    const payments = await services.payments.listMine()
    expect(payments.ok && payments.value).toHaveLength(2)
  })

  it('충전권으로 앉으면 연장과 퇴실 전에 남는 시간을 보여 준다', async () => {
    const { clock, user } = await setup({
      account: 'demo-sea',
      funding: { kind: 'pass', passId: 'seed-pass-demo-sea' },
      expectedTotalWon: 0,
    })
    await checkIn(user)
    expect(await screen.findByText('50시간 충전권')).toBeVisible()

    // 남은 45시간에서 끝까지(2시간 30분) 이용하면 42시간 30분이 남는다.
    await user.click(screen.getByRole('button', { name: '시간 연장' }))
    expect(await region('시간 연장').findByText('끝까지 이용하면 42시간 30분')).toBeVisible()
    expect(region('시간 연장').queryByRole('radio')).not.toBeInTheDocument()
    expect(region('시간 연장').getByRole('button', { name: '연장하기' })).toBeEnabled()

    await passTime(clock, 30)
    await user.click(screen.getByRole('button', { name: '퇴실' }))
    expect(region('퇴실하기 전에 확인').getByText('44시간 30분')).toBeVisible()
  })

  it('이용 시간이 끝나면 저절로 퇴실 처리되고 이유를 알려 준다', async () => {
    const { clock, user } = await setup()
    await checkIn(user)
    await passTime(clock, 120)

    expect(await screen.findByText('지금 이용 중인 좌석이 없어요.')).toBeVisible()
    expect(await screen.findByText(/최근 이용: A01 · 이용 시간 종료/)).toBeVisible()
  })

  it('복귀 마감을 넘기면 자동으로 퇴실된다', async () => {
    const { clock, user } = await setup()
    await checkIn(user)
    await user.click(screen.getByRole('button', { name: '외출' }))
    await screen.findByRole('button', { name: '복귀' })
    await passTime(clock, 60)

    expect(await screen.findByText(/최근 이용: A01 · 복귀 마감 초과로 자동 퇴실/)).toBeVisible()
  })

  it('다른 곳에서 바뀐 상태를 반영한다', async () => {
    const { services, user } = await setup()
    await checkIn(user)
    await act(async () => {
      await services.sessions.startOuting({ requestId: 'other-device' })
    })

    expect(await screen.findByRole('button', { name: '복귀' })).toBeVisible()
  })

  it('새로고침해도 저장된 종료 시각으로 남은 시간을 이어 보여 준다', async () => {
    const clock = createManualClock(START)
    const first = createDemoServices({ clock, storage: window.sessionStorage })
    await prepare(first)
    const page = open(first)
    await checkIn(userEvent.setup())
    page.unmount()

    clock.advance(30 * MINUTE)
    open(createDemoServices({ clock, storage: window.sessionStorage }))
    expect(await screen.findByRole('timer', { name: '남은 시간' })).toHaveTextContent('01:30:00')
  })

  it('로그인하지 않으면 계정 화면으로 안내한다', async () => {
    open(createDemoServices())
    // 로그인하면 이 화면으로 돌아온다.
    expect(await screen.findByRole('link', { name: '계정 열기' })).toHaveAttribute('href', '/auth?next=/my-seat')
  })
})

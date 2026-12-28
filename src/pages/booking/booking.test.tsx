import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '@/app/App'
import { CurrentUseProvider } from '@/app/currentUse'
import { ServicesProvider } from '@/app/services'
import { createManualClock, fail, type AppServices, type ConnectionState, type Result } from '@/contracts'
import { createDemoServices } from '@/data/createServices'
import { parseHours, readSuggestion, stepHours } from './availability'

const START = Date.UTC(2026, 11, 28, 1, 0) // 한국 시간 오전 10시

function valueOf<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error.message)
  return result.value
}

async function setup(accountId: string | null = 'demo-sky') {
  const services = createDemoServices({ clock: createManualClock(START) })
  if (accountId) valueOf(await services.auth.signIn({ kind: 'demo', accountId }))
  return services
}

function open(services: AppServices, path = '/booking') {
  return render(
    <ServicesProvider services={services}>
      <CurrentUseProvider>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </CurrentUseProvider>
    </ServicesProvider>,
  )
}

const seat = (id: string, state = '(빈자리|선택)') => screen.findByRole('button', { name: new RegExp(`^${id} \\S+.* ${state}$`) })
const summary = () => screen.getByRole('region', { name: '예약 요약' })
const reservationsOf = async (services: AppServices) => valueOf(await services.reservations.listMine())
const paymentsOf = async (services: AppServices) => valueOf(await services.payments.listMine())

/** A01을 고르고 마지막 확인 창까지 연다. */
async function openReview(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await seat('A01'))
  await user.click(screen.getByRole('button', { name: '예약 확인' }))
  return screen.findByRole('dialog')
}

describe('좌석 예약', () => {
  it('WebGL이 없어도 2D 지도로 고르고, 저장소가 확정한 뒤에 성공을 보여 준다', async () => {
    const user = userEvent.setup()
    const services = await setup()
    open(services)

    await user.click(await seat('A01'))
    expect(await screen.findByText(/3D를 표시할 수 없습니다/)).toBeInTheDocument()
    expect(summary()).toHaveTextContent('A01 · 일반석')
    expect(summary()).toHaveTextContent('10:00–12:00 · 2시간')
    expect(summary()).toHaveTextContent('3,500원')

    await user.click(screen.getByRole('button', { name: '예약 확인' }))
    const dialog = await screen.findByRole('dialog', { name: '모의 결제 확인' })
    expect(dialog).toHaveTextContent('모의 결제')
    expect(dialog).toHaveTextContent('A01 · 일반석')
    expect(await reservationsOf(services)).toHaveLength(0)

    await user.click(within(dialog).getByRole('button', { name: '모의 결제하고 예약' }))
    expect(await screen.findByRole('heading', { name: 'A01 자리를 예약했어요' })).toHaveFocus()
    expect(await reservationsOf(services)).toHaveLength(1)
    expect(await paymentsOf(services)).toMatchObject([{ amountWon: 3_500, isMock: true }])
  })

  it('확정 버튼을 연달아 눌러도 예약과 결제는 한 건이다', async () => {
    const user = userEvent.setup()
    const services = await setup()
    open(services)
    const dialog = await openReview(user)

    const confirm = within(dialog).getByRole('button', { name: '모의 결제하고 예약' })
    act(() => {
      fireEvent.click(confirm)
      fireEvent.click(confirm)
    })

    await screen.findByRole('heading', { name: 'A01 자리를 예약했어요' })
    expect(await reservationsOf(services)).toHaveLength(1)
    expect(await paymentsOf(services)).toHaveLength(1)
  })

  it('모의 결제 실패와 취소는 좌석과 결제를 바꾸지 않는다', async () => {
    const user = userEvent.setup()
    const services = await setup()
    open(services)
    const dialog = await openReview(user)

    await user.click(within(dialog).getByRole('radio', { name: '실패' }))
    await user.click(within(dialog).getByRole('button', { name: '모의 결제하고 예약' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('좌석과 잔액은 바뀌지 않았어요')
    await user.click(within(dialog).getByRole('button', { name: '취소' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await reservationsOf(services)).toHaveLength(0)
    expect(await paymentsOf(services)).toHaveLength(0)
    expect(await seat('A01', '선택')).toHaveAttribute('aria-pressed', 'true')
  })

  it('응답을 잃고 다시 눌러도 한 번만 예약하고 결제한다', async () => {
    const user = userEvent.setup()
    const services = await setup()
    const confirm = services.reservations.confirm
    let lost = true
    services.reservations.confirm = async (command) => {
      const result = await confirm(command)
      if (!lost) return result
      lost = false
      return fail('offline', '서버에 연결되지 않았어요.')
    }
    open(services)
    const dialog = await openReview(user)
    const button = within(dialog).getByRole('button', { name: '모의 결제하고 예약' })

    await user.click(button)
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('다시 눌러도 한 번만 예약돼요')
    expect(screen.queryByRole('heading', { name: /예약했어요/ })).not.toBeInTheDocument()
    await user.click(button)

    await screen.findByRole('heading', { name: 'A01 자리를 예약했어요' })
    expect(await reservationsOf(services)).toHaveLength(1)
    expect(await paymentsOf(services)).toHaveLength(1)
  })

  it('확인하기 직전에 다른 이용이 잡히면 확인 창을 열지 않고 다시 고르게 한다', async () => {
    const user = userEvent.setup()
    const services = await setup()
    open(services)
    await user.click(await seat('A01'))

    services.reservations.listOccupancy = async (range) => ({
      ok: true,
      value: [{ seatId: 'A01', ...range, state: 'reserved' }],
    })
    await user.click(screen.getByRole('button', { name: '예약 확인' }))

    expect(await screen.findByText(/A01 자리에 방금 다른 이용이 잡혔어요/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(summary()).toHaveTextContent('고른 자리 없음')
  })

  it('승인하는 순간 다른 사람이 먼저 잡으면 성공을 보여 주지 않는다', async () => {
    const user = userEvent.setup()
    const services = await setup()
    services.reservations.confirm = async () => fail('seat-taken', '방금 다른 이용이 잡힌 자리예요. 다른 자리를 골라 주세요.')
    open(services)
    const dialog = await openReview(user)
    await user.click(within(dialog).getByRole('button', { name: '모의 결제하고 예약' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('방금 다른 이용이 잡힌 자리예요')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /예약했어요/ })).not.toBeInTheDocument()
    expect(summary()).toHaveTextContent('고른 자리 없음')
  })

  it('시간을 늘려 자리를 쓸 수 없게 되면 선택을 풀고 알린다', async () => {
    const user = userEvent.setup()
    open(await setup())
    // B06은 11시부터 예약이 있다.
    await user.click(screen.getByRole('button', { name: '이용 시간 30분 줄이기' }))
    await user.click(screen.getByRole('button', { name: '이용 시간 30분 줄이기' }))
    await user.click(await seat('B06'))
    expect(summary()).toHaveTextContent('B06')

    await user.click(screen.getByRole('button', { name: '이용 시간 30분 늘리기' }))
    expect(await screen.findByText(/B06 자리는 이 시간에 예약 상태예요/)).toBeInTheDocument()
    expect(summary()).toHaveTextContent('고른 자리 없음')
    expect(await seat('B06', '예약')).toHaveAttribute('aria-disabled', 'true')
  })

  it('이용권만 쓰면 결제 대신 사용 확인을 받는다', async () => {
    const user = userEvent.setup()
    const services = await setup('demo-sea')
    open(services)
    await user.click(await screen.findByRole('radio', { name: /50시간 충전권/ }))
    await user.click(await seat('A01'))
    await user.click(screen.getByRole('button', { name: '예약 확인' }))

    const dialog = await screen.findByRole('dialog', { name: '이용권 사용 확인' })
    expect(within(dialog).queryByRole('radio')).not.toBeInTheDocument()
    expect(dialog).not.toHaveTextContent('모의 결제')
    await user.click(within(dialog).getByRole('button', { name: '이용권 사용하고 예약' }))

    await screen.findByRole('heading', { name: 'A01 자리를 예약했어요' })
    expect(await paymentsOf(services)).toHaveLength(0)
    const mine = await reservationsOf(services)
    expect(mine.find((item) => item.status === 'confirmed')?.funding.kind).toBe('pass')
  })

  it('이용권으로 앉고 스피커만 결제하면 완료 안내에 둘 다 적는다', async () => {
    const user = userEvent.setup()
    const services = await setup('demo-sea')
    open(services)
    await user.click(await screen.findByRole('radio', { name: /50시간 충전권/ }))
    await user.click(await seat('A01'))
    await user.click(screen.getByRole('checkbox', { name: /스피커 빌리기/ }))
    await user.click(screen.getByRole('button', { name: '예약 확인' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '모의 결제하고 예약' }))

    // 2시간 스피커 요금은 1,000원이다.
    const done = await screen.findByRole('region', { name: 'A01 자리를 예약했어요' })
    expect(done).toHaveTextContent('이용권 사용 · 스피커 모의 결제 1,000원')
    expect(await paymentsOf(services)).toMatchObject([{ amountWon: 1_000 }])
  })

  it('화면을 다시 열어도 고른 자리와 시간이 남고, 로그인하면 예약 화면으로 돌아온다', async () => {
    const user = userEvent.setup()
    const services = await setup(null)
    const first = open(services)
    await user.click(await seat('A01'))
    const hours = screen.getByRole('spinbutton', { name: '이용 시간(시간)' })
    await user.clear(hours)
    await user.type(hours, '3')
    first.unmount()

    open(services)
    expect(await seat('A01', '선택')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('spinbutton', { name: '이용 시간(시간)' })).toHaveValue(3)
    await user.click(screen.getByRole('link', { name: '로그인하고 예약' }))
    await user.click(await screen.findByRole('button', { name: /하늘/ }))

    expect(await screen.findByRole('heading', { name: '좌석 예약' })).toBeInTheDocument()
    expect(await seat('A01', '선택')).toBeInTheDocument()
  })
})

it('좌석 이동: 지금 자리를 표시하고, 확정해야 옮기며 추가 결제가 없다', async () => {
  const user = userEvent.setup()
  const services = await setup()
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
  open(services, '/booking?mode=move')

  expect(await seat('A01', '지금 자리')).toBeInTheDocument()
  await user.click(await seat('A03'))
  await user.click(screen.getByRole('button', { name: '이동 확인' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '취소' }))
  expect(valueOf(await services.sessions.getCurrent())?.session.seatId).toBe('A01')

  await user.click(screen.getByRole('button', { name: '이동 확인' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '이동 확정' }))
  expect(await screen.findByRole('heading', { name: 'A03 자리로 옮겼어요' })).toBeInTheDocument()
  expect(valueOf(await services.sessions.getCurrent())?.session.seatId).toBe('A03')
  expect(await paymentsOf(services)).toHaveLength(1)
})

it('소음 지도에서 고른 자리와 시간으로 열고, 다시 고른 자리를 덮어쓰지 않는다', async () => {
  const user = userEvent.setup()
  const services = await setup()
  const startAt = START + 10 * 60_000
  const first = open(services, `/booking?seatId=A03&startAt=${startAt}&endAt=${startAt + 180 * 60_000}`)
  expect(await seat('A03', '선택')).toHaveAttribute('aria-pressed', 'true')
  expect(summary()).toHaveTextContent('10:10–13:10 · 3시간')
  await user.click(await seat('A04'))
  first.unmount()
  open(services)
  expect(await seat('A04', '선택')).toHaveAttribute('aria-pressed', 'true')
  expect(summary()).toHaveTextContent('10:10–13:10 · 3시간')
})

it('주소의 추천은 앱이 고를 수 있는 값만 받는다', () => {
  const read = (query: string) => readSuggestion(new URLSearchParams(query), START)
  expect(read(`seatId=A03&startAt=${START - 60_000}&endAt=${START - 60_000 + 60 * 60_000}`)).toEqual({ seatId: 'A03', startAt: null, hours: '1' })
  expect(read(`seatId=Z99&startAt=${START}&endAt=${START + 1}`)).toEqual({})
  expect(read('startAt=abc&endAt=')).toEqual({})
  expect(read('seatId=F01')).toEqual({ seatId: 'F01' })
})

it('연결이 끊기면 알리고 예약을 보내지 않으며, 이어진 뒤에는 확정된다', async () => {
  const user = userEvent.setup()
  const demo = await setup()
  let connection: ConnectionState = 'online'
  const listeners = new Set<() => void>()
  const confirm = vi.spyOn(demo.reservations, 'confirm')
  const services: AppServices = {
    ...demo,
    mode: 'server',
    sync: {
      ...demo.sync,
      getConnection: () => connection,
      subscribeConnection: (listener) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
    },
  }
  const setConnection = (next: ConnectionState) =>
    act(() => {
      connection = next
      listeners.forEach((listener) => listener())
    })
  open(services)
  const dialog = await openReview(user)
  setConnection('offline')
  expect(screen.getByText('서버 모드 · 연결이 끊겨 예약을 확정할 수 없어요')).toBeInTheDocument()

  const button = within(dialog).getByRole('button', { name: '모의 결제하고 예약' })
  // 여러 번 눌러도 끊겨 있는 동안은 보내지 않는다.
  for (let count = 0; count < 2; count += 1) {
    await user.click(button)
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('연결이 끊겨 보내지 않았어요')
  }
  expect(confirm).not.toHaveBeenCalled()
  expect(screen.queryByRole('heading', { name: /예약했어요/ })).not.toBeInTheDocument()
  expect(await reservationsOf(services)).toHaveLength(0)

  await setConnection('online')
  await user.click(button)
  expect(await screen.findByRole('heading', { name: 'A01 자리를 예약했어요' })).toBeInTheDocument()
  expect(await reservationsOf(services)).toHaveLength(1)
})

it('시간 입력은 1~12시간, 30분 단위만 받는다', () => {
  expect(['1', '2.5', '12'].map(parseHours)).toEqual([60, 150, 720])
  expect(['', '0.5', '12.5', '2.2', 'abc'].map(parseHours)).toEqual([null, null, null, null, null])
  expect([stepHours('1', -1), stepHours('12', 1), stepHours('2.2', 1), stepHours('', 1)]).toEqual(['1', '12', '2.5', '1.5'])
})

it('화면을 돌려도 고른 자리와 시간, 스피커 옵션이 유지된다', async () => {
  const originalMatchMedia = window.matchMedia
  let matches = true
  const listeners = new Set<EventListener>()
  window.matchMedia = (query: string) =>
    ({
      get matches() {
        return matches
      },
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => {
        if (typeof listener === 'function') listeners.add(listener)
      },
      removeEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => {
        if (typeof listener === 'function') listeners.delete(listener)
      },
      dispatchEvent: () => true,
    }) as MediaQueryList
  const rotate = (wide: boolean) => {
    act(() => {
      matches = wide
      listeners.forEach((listener) => listener(new Event('change')))
    })
  }

  try {
    const user = userEvent.setup()
    open(await setup())
    await user.click(await seat('A01'))
    const startSelect = screen.getByRole('combobox', { name: '시작 시각' }) as HTMLSelectElement
    const nextSlot = startSelect.options[1].value
    await user.selectOptions(startSelect, nextSlot)
    const hours = screen.getByRole('spinbutton', { name: '이용 시간(시간)' })
    await user.clear(hours)
    await user.type(hours, '3')
    const speaker = screen.getByRole('checkbox', { name: /스피커 빌리기/ })
    await user.click(speaker)

    rotate(false)
    expect(await seat('A01', '선택')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('combobox', { name: '시작 시각' })).toHaveValue(nextSlot)
    expect(screen.getByRole('spinbutton', { name: '이용 시간(시간)' })).toHaveValue(3)
    expect(screen.getByRole('checkbox', { name: /스피커 빌리기/ })).toBeChecked()

    rotate(true)
    expect(screen.getByRole('combobox', { name: '시작 시각' })).toHaveValue(nextSlot)
    expect(screen.getByRole('spinbutton', { name: '이용 시간(시간)' })).toHaveValue(3)
    expect(screen.getByRole('checkbox', { name: /스피커 빌리기/ })).toBeChecked()
  } finally {
    window.matchMedia = originalMatchMedia
    window.sessionStorage.clear()
  }
})

it('승인 직전에 금액이 바뀌면 새 금액을 보여 주고 바로 결제하지 않는다', async () => {
  const user = userEvent.setup()
  const services = await setup()
  let confirmCalls = 0
  const realConfirm = services.reservations.confirm
  services.reservations.confirm = async (command) => {
    confirmCalls += 1
    return realConfirm(command)
  }
  open(services)
  const dialog = await openReview(user)
  services.reservations.quote = async () => ({
    ok: true,
    value: { minutes: 120, seatAmountWon: 4_000, speakerAmountWon: 0, totalWon: 4_000 },
  })

  await user.click(within(dialog).getByRole('button', { name: '모의 결제하고 예약' }))
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('요금이 바뀌었어요')
  expect(dialog).toHaveTextContent('4,000원')
  expect(confirmCalls).toBe(0)
  expect(await reservationsOf(services)).toHaveLength(0)
})

it('좌석 이동: 응답을 잃고 다시 눌러도 한 번만 옮기고, 선점되면 지금 자리를 지킨다', async () => {
  const user = userEvent.setup()
  const services = await setup()
  const booked = valueOf(
    await services.reservations.confirm({
      requestId: 'book-move-retry',
      seatId: 'A01',
      range: { startAt: START, endAt: START + 60 * 60_000 },
      funding: { kind: 'mock-payment' },
      withSpeaker: false,
      expectedTotalWon: 2_000,
      payment: 'approve',
    }),
  )
  valueOf(await services.sessions.checkIn({ requestId: 'in-move-retry', reservationId: booked.id }))
  const realMove = services.sessions.move
  let lost = true
  services.sessions.move = async (command) => {
    const result = await realMove(command)
    if (!lost) return result
    lost = false
    return fail('offline', '서버에 연결되지 않았어요.')
  }
  const view = open(services, '/booking?mode=move')

  await user.click(await seat('A03'))
  await user.click(screen.getByRole('button', { name: '이동 확인' }))
  const dialog = await screen.findByRole('dialog')
  const confirm = within(dialog).getByRole('button', { name: '이동 확정' })
  act(() => {
    fireEvent.click(confirm)
    fireEvent.click(confirm)
  })
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('다시 눌러도 한 번만 옮겨요')
  expect(screen.queryByRole('heading', { name: /옮겼어요/ })).not.toBeInTheDocument()
  await user.click(confirm)

  expect(await screen.findByRole('heading', { name: 'A03 자리로 옮겼어요' })).toBeInTheDocument()
  expect(valueOf(await services.sessions.getCurrent())?.session.moves).toHaveLength(1)
  view.unmount()

  services.sessions.move = async () => fail('seat-taken', '남은 시간 동안 비어 있지 않은 자리예요. 지금 자리는 그대로예요.')
  open(services, '/booking?mode=move')
  await user.click(await seat('A04'))
  await user.click(screen.getByRole('button', { name: '이동 확인' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '이동 확정' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('지금 자리는 그대로예요')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(valueOf(await services.sessions.getCurrent())?.session.seatId).toBe('A03')
})

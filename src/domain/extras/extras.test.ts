import { describe, expect, it } from 'vitest'
import {
  MS_PER_DAY,
  MS_PER_MINUTE,
  createManualClock,
  type AppServices,
  type LockerRental,
  type Pass,
  type Reservation,
  type Result,
  type SeatOccupancy,
  type UtcMs,
} from '@/contracts'
import { createAudioOccupancy } from '@/audio/occupancy'
import { createDemoServices } from '@/data/createServices'
import { createMemoryServices } from '@/data/memory/services'
import { pricingPolicy } from '@/domain/pricing'
import {
  activeFixedSeats,
  daysLeft,
  entryReservations,
  qrPath,
  rentalStatus,
  secondsLeft,
  zoneStatus,
} from './index'

const START = Date.parse('2026-12-28T10:00:00+09:00')
const HOUR = 60 * MS_PER_MINUTE

function value<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error.message)
  return result.value
}

const code = (result: Result<unknown>) => (result.ok ? 'ok' : result.error.code)

function setup() {
  const clock = createManualClock(START)
  return { clock, services: createDemoServices({ clock }) }
}

const signIn = async (services: AppServices, accountId: 'demo-sea' | 'demo-sky') =>
  value(await services.auth.signIn({ kind: 'demo', accountId }))

let requests = 0
const requestId = () => `request-${(requests += 1)}`

function book(services: AppServices, startAt: UtcMs, endAt: UtcMs, passId?: string) {
  return services.reservations.confirm({
    requestId: requestId(),
    seatId: 'F01',
    range: { startAt, endAt },
    funding: passId ? { kind: 'pass', passId } : { kind: 'mock-payment' },
    withSpeaker: false,
    expectedTotalWon: passId ? 0 : 2_000,
    payment: 'approve',
  })
}

describe('QR 출입증', () => {
  async function withReservation() {
    const context = setup()
    await signIn(context.services, 'demo-sea')
    const reservation = value(await book(context.services, START, START + HOUR))
    const issue = async () =>
      value(await context.services.entryCodes.issue({ requestId: requestId(), reservationId: reservation.id }))
    return { ...context, reservation, issue }
  }

  it('코드에는 무작위 값만 있고 한 번 쓰면 다시 쓸 수 없다', async () => {
    const { services, reservation, issue } = await withReservation()
    const entry = await issue()
    expect(entry.code).toMatch(/^[0-9a-f]{32}$/)
    expect(value(await services.entryCodes.redeem(entry.code))).toEqual({ reservationId: reservation.id })
    expect(code(await services.entryCodes.redeem(entry.code))).toBe('forbidden')
  })

  it('만료 직전까지만 쓸 수 있다', async () => {
    const { services, clock, issue } = await withReservation()
    const first = await issue()
    clock.set(first.expiresAt - 1)
    expect(secondsLeft(first.expiresAt, clock.now())).toBe(1)
    expect(code(await services.entryCodes.redeem(first.code))).toBe('ok')

    const second = await issue()
    clock.set(second.expiresAt)
    expect(secondsLeft(second.expiresAt, clock.now())).toBe(0)
    expect(code(await services.entryCodes.redeem(second.code))).toBe('forbidden')
  })

  it('새 코드를 만들면 앞의 코드는 쓸 수 없다', async () => {
    const { services, issue } = await withReservation()
    const first = await issue()
    const second = await issue()
    expect(second.code).not.toBe(first.code)
    expect(code(await services.entryCodes.redeem(first.code))).toBe('forbidden')
    expect(code(await services.entryCodes.redeem(second.code))).toBe('ok')
  })

  it('다른 계정은 쓸 수 없고 그 시도가 주인의 코드를 없애지 않는다', async () => {
    const { services, reservation, issue } = await withReservation()
    const entry = await issue()
    await signIn(services, 'demo-sky')
    expect(code(await services.entryCodes.redeem(entry.code))).toBe('forbidden')
    expect(code(await services.entryCodes.issue({ requestId: requestId(), reservationId: reservation.id }))).toBe(
      'not-found',
    )
    await signIn(services, 'demo-sea')
    expect(code(await services.entryCodes.redeem(entry.code))).toBe('ok')
  })

  it('끝나지 않은 예약만 이용 중인 것부터 고른다', () => {
    const item = (id: string, status: Reservation['status'], startAt: UtcMs) =>
      ({ id, status, range: { startAt, endAt: startAt + HOUR } }) as Reservation
    const list = [
      item('later', 'confirmed', START + 3 * HOUR),
      item('cancelled', 'cancelled', START),
      item('ended', 'confirmed', START - HOUR),
      item('soon', 'confirmed', START + HOUR),
      item('using', 'in-use', START),
    ]
    expect(entryReservations(list, START).map((found) => found.id)).toEqual(['using', 'soon', 'later'])
  })

  it('QR 그림은 코드에 따라 정해지고 둘레에 여백이 있다', () => {
    const first = qrPath('0123456789abcdef0123456789abcdef')
    expect(qrPath('0123456789abcdef0123456789abcdef')).toEqual(first)
    expect(qrPath('fedcba9876543210fedcba9876543210').path).not.toBe(first.path)
    // 왼쪽 위 찾기 무늬는 여백 4칸 다음에서 시작한다.
    expect(first.path.startsWith('M4 4h1v1h-1z')).toBe(true)
  })
})

describe('고정석', () => {
  it('기간 동안 주인만 쓰고 퇴실해도 유지되며 만료 시각부터 풀린다', async () => {
    const { services } = setup()
    await signIn(services, 'demo-sky')
    const pass = value(
      await services.passes.purchase({
        requestId: requestId(),
        expectedTotalWon: 200_000,
        payment: 'approve',
        item: { kind: 'product', productId: 'fixed-30', seatId: 'F01' },
      }),
    )
    const end = pass.expiresAt
    expect(end).toBe(START + 30 * MS_PER_DAY)

    // 주인이 이용하고 퇴실해도 이용권은 남는다.
    const reservation = value(await book(services, START, START + HOUR, pass.id))
    value(await services.sessions.checkIn({ requestId: requestId(), reservationId: reservation.id }))
    value(await services.sessions.checkOut({ requestId: requestId() }))
    expect(activeFixedSeats(value(await services.passes.listMine()), START)).toHaveLength(1)

    // 만료 시각에 딱 끝나는 이용은 되고, 30분 넘기면 안 된다.
    expect(code(await book(services, end - HOUR, end + 30 * MS_PER_MINUTE, pass.id))).toBe('pass-not-usable')
    expect(code(await book(services, end - HOUR, end, pass.id))).toBe('ok')

    await signIn(services, 'demo-sea')
    expect(code(await book(services, START + 2 * HOUR, START + 3 * HOUR))).toBe('seat-taken')
    expect(code(await book(services, end, end + HOUR))).toBe('ok')
  })

  it('만료 시각이 되면 목록에서 빠진다', () => {
    const pass = { kind: 'fixed-seat', seatId: 'F01', expiresAt: START } as Pass
    expect(activeFixedSeats([pass], START - 1)).toHaveLength(1)
    expect(activeFixedSeats([pass], START)).toHaveLength(0)
    expect(daysLeft(START, START - 1)).toBe(1)
    expect(daysLeft(START, START)).toBe(0)
  })
})

describe('사물함', () => {
  const rent = (services: AppServices, lockerNumber: number) =>
    services.lockers.rent({ requestId: requestId(), lockerNumber, expectedTotalWon: 10_000, payment: 'approve' })

  it('같은 칸을 동시에 신청하면 한 건만 성공하고 한 번만 결제한다', async () => {
    const { services } = setup()
    await signIn(services, 'demo-sky')
    const results = await Promise.all([rent(services, 3), rent(services, 3)])
    expect(results.map(code).sort()).toEqual(['locker-taken', 'ok'])
    expect(value(await services.payments.listMine())).toHaveLength(1)

    await signIn(services, 'demo-sea')
    expect(code(await rent(services, 3))).toBe('locker-taken')
    expect(value(await services.payments.listMine())).toHaveLength(0)
  })

  it('반납하면 다른 회원이 빌릴 수 있다', async () => {
    const { services } = setup()
    await signIn(services, 'demo-sky')
    const rental = value(await rent(services, 5))
    value(await services.lockers.giveBack({ requestId: requestId(), rentalId: rental.id }))
    await signIn(services, 'demo-sea')
    expect(code(await rent(services, 5))).toBe('ok')
  })

  it('30일이 되는 시각에 만료되어 빈 칸이 된다', async () => {
    const { services, clock } = setup()
    await signIn(services, 'demo-sky')
    const rental: LockerRental = value(await rent(services, 7))
    clock.set(rental.range.endAt - 1)
    expect(rentalStatus(rental, clock.now())).toBe('active')
    expect(value(await services.lockers.listAvailability())[6].state).toBe('mine')
    clock.set(rental.range.endAt)
    expect(rentalStatus(rental, clock.now())).toBe('expired')
    expect(value(await services.lockers.listAvailability())[6].state).toBe('free')
  })
})

describe('부가 기능 끄기', () => {
  it('세 기능을 꺼도 예약, 입실, 퇴실은 된다', async () => {
    const services = createMemoryServices({
      clock: createManualClock(START),
      storage: null,
      audio: createAudioOccupancy(),
      features: { entryCode: false, fixedSeat: false, locker: false },
      pricing: pricingPolicy,
    })
    await signIn(services, 'demo-sky')
    const reservation = value(await book(services, START, START + HOUR))
    value(await services.sessions.checkIn({ requestId: requestId(), reservationId: reservation.id }))
    value(await services.sessions.checkOut({ requestId: requestId() }))

    expect(code(await services.entryCodes.issue({ requestId: requestId(), reservationId: reservation.id }))).toBe(
      'feature-disabled',
    )
    expect(
      code(await services.lockers.rent({ requestId: requestId(), lockerNumber: 1, expectedTotalWon: 10_000, payment: 'approve' })),
    ).toBe('feature-disabled')
    expect(services.passes.listProducts().map((item) => item.kind)).not.toContain('fixed-seat')
  })
})

describe('관리 집계', () => {
  it('한 자리는 한 번만 세고 다섯 상태의 합이 좌석 수와 같다', () => {
    const at = (seatId: SeatOccupancy['seatId'], state: SeatOccupancy['state'], startAt = START): SeatOccupancy => ({
      seatId,
      state,
      startAt,
      endAt: startAt + HOUR,
    })
    const rows = zoneStatus(
      [at('F01', 'fixed'), at('F01', 'in-use'), at('A01', 'away'), at('A02', 'reserved', START + 1)],
      START,
    )
    for (const row of rows) expect(row.inUse + row.away + row.reserved + row.fixed + row.free).toBe(row.total)
    expect(rows.find((row) => row.zone === 'focus')).toMatchObject({ inUse: 1, fixed: 0, free: 15 })
    // 아직 시작하지 않은 예약은 지금 빈 자리다.
    expect(rows.find((row) => row.zone === 'standard')).toMatchObject({ away: 1, reserved: 0, free: 17 })
  })
})

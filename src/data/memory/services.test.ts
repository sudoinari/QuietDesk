import { describe, expect, it, vi } from 'vitest'
import {
  MS_PER_MINUTE,
  createManualClock,
  type AppServices,
  type ConfirmReservation,
  type MeasurementDraft,
  type Result,
} from '@/contracts'
import { createDemoServices } from '../createServices'
import type { StateStorage } from './store'

const START = Date.UTC(2026, 11, 28, 0, 0) // 한국 시간 오전 9시
const minutes = (value: number) => value * MS_PER_MINUTE

let requestNumber = 0
const newRequest = () => `request-${(requestNumber += 1)}`

/** 성공해야 하는 요청의 값을 꺼낸다. 실패하면 이유를 보여 주며 테스트를 멈춘다. */
function valueOf<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`)
  return result.value
}

function errorOf<T>(result: Result<T>): string | null {
  return result.ok ? null : result.error.code
}

async function setup(accountId: string | null = 'demo-sky', storage: StateStorage | null = null) {
  const clock = createManualClock(START)
  const services = createDemoServices({ clock, storage })
  if (accountId) valueOf(await services.auth.signIn({ kind: 'demo', accountId }))
  return { clock, services }
}

/** A01을 지금부터 60분 예약하는 기본 요청. 필요한 칸만 바꿔 쓴다. */
function booking(change: Partial<ConfirmReservation> = {}): ConfirmReservation {
  return {
    requestId: newRequest(),
    seatId: 'A01',
    range: { startAt: START, endAt: START + minutes(60) },
    funding: { kind: 'mock-payment' },
    withSpeaker: false,
    expectedTotalWon: 2_000,
    payment: 'approve',
    ...change,
  }
}

async function bookAndCheckIn(services: AppServices, change: Partial<ConfirmReservation> = {}) {
  const reservation = valueOf(await services.reservations.confirm(booking(change)))
  return valueOf(await services.sessions.checkIn({ requestId: newRequest(), reservationId: reservation.id }))
}

describe('예약', () => {
  it('겹치는 시간은 거절하고, 끝나는 시각에 이어지는 예약은 받는다', async () => {
    const { services } = await setup()
    valueOf(await services.reservations.confirm(booking()))
    await services.auth.signIn({ kind: 'demo', accountId: 'demo-sea' })

    const overlapping = { startAt: START + minutes(30), endAt: START + minutes(90) }
    expect(errorOf(await services.reservations.confirm(booking({ range: overlapping })))).toBe('seat-taken')
    const following = { startAt: START + minutes(60), endAt: START + minutes(120) }
    expect(errorOf(await services.reservations.confirm(booking({ range: following })))).toBeNull()
  })

  it('같은 요청을 두 번 보내도 예약과 결제는 한 건이다', async () => {
    const { services } = await setup()
    const command = booking()
    const first = valueOf(await services.reservations.confirm(command))
    const second = valueOf(await services.reservations.confirm(command))
    expect(second.id).toBe(first.id)
    expect(valueOf(await services.reservations.listMine())).toHaveLength(1)
    expect(valueOf(await services.payments.listMine())).toHaveLength(1)
  })

  it('결제 실패나 다른 금액이면 아무것도 바뀌지 않는다', async () => {
    const { services } = await setup()
    expect(errorOf(await services.reservations.confirm(booking({ payment: 'fail' })))).toBe('payment-failed')
    expect(errorOf(await services.reservations.confirm(booking({ expectedTotalWon: 100 })))).toBe('price-changed')
    expect(valueOf(await services.reservations.listMine())).toEqual([])
    expect(valueOf(await services.payments.listMine())).toEqual([])
  })

  it('다른 회원의 고정석과 이미 이용 중인 자리는 예약할 수 없다', async () => {
    const { services } = await setup()
    expect(errorOf(await services.reservations.confirm(booking({ seatId: 'F12' })))).toBe('seat-taken')
    expect(errorOf(await services.reservations.confirm(booking({ seatId: 'A02' })))).toBe('seat-taken')
  })

  it('공개 좌석 상태에는 회원 정보가 없다', async () => {
    const { services } = await setup(null)
    const seats = valueOf(await services.reservations.listOccupancy({ startAt: START, endAt: START + 1 }))
    expect(seats.length).toBeGreaterThan(0)
    for (const seat of seats) expect(Object.keys(seat).sort()).toEqual(['endAt', 'seatId', 'startAt', 'state'])
  })

  it('로그인하지 않으면 예약할 수 없고, 다른 회원의 예약은 취소할 수 없다', async () => {
    const { services } = await setup(null)
    expect(errorOf(await services.reservations.confirm(booking()))).toBe('not-signed-in')

    await services.auth.signIn({ kind: 'demo', accountId: 'demo-sky' })
    const mine = valueOf(await services.reservations.confirm(booking()))
    await services.auth.signIn({ kind: 'demo', accountId: 'demo-sea' })
    const cancel = await services.reservations.cancel({ requestId: newRequest(), reservationId: mine.id })
    expect(errorOf(cancel)).toBe('not-found')
  })
})

describe('이용', () => {
  it('180분 가운데 10분과 20분 외출하면 순착석 150분, 충전권 차감 180분이다', async () => {
    const { clock, services } = await setup('demo-sea')
    const [pass] = valueOf(await services.passes.listMine())
    await bookAndCheckIn(services, {
      range: { startAt: START, endAt: START + minutes(180) },
      funding: { kind: 'pass', passId: pass.id },
      expectedTotalWon: 0,
    })

    for (const length of [10, 20]) {
      clock.advance(minutes(30))
      valueOf(await services.sessions.startOuting({ requestId: newRequest() }))
      clock.advance(minutes(length))
      valueOf(await services.sessions.endOuting({ requestId: newRequest() }))
    }
    clock.set(START + minutes(180))

    expect(valueOf(await services.sessions.getCurrent())).toBeNull()
    const [ended] = valueOf(await services.sessions.listMine())
    expect(ended).toMatchObject({
      endReason: 'time-over',
      endedAt: START + minutes(180),
      settlement: { netSeatedMinutes: 150, chargedMinutes: 180 },
    })
    const [after] = valueOf(await services.passes.listMine())
    expect(after.remainingMinutes).toBe((pass.remainingMinutes ?? 0) - 180)
  })

  it('외출은 59분 59초까지 복귀할 수 있고 60분이 되면 끝난다', async () => {
    const { clock, services } = await setup()
    await bookAndCheckIn(services, {
      range: { startAt: START, endAt: START + minutes(240) },
      expectedTotalWon: 6_000,
    })
    valueOf(await services.sessions.startOuting({ requestId: newRequest() }))
    clock.set(START + minutes(60) - 1_000)
    expect(valueOf(await services.sessions.getCurrent())?.session.state).toBe('away')
    clock.set(START + minutes(60))
    expect(valueOf(await services.sessions.getCurrent())).toBeNull()
    expect(valueOf(await services.sessions.listMine())[0].endReason).toBe('outing-overdue')
  })

  it('연장은 이미 낸 요금과의 차액만 받고, 다음 예약을 넘을 수 없다', async () => {
    const { services } = await setup()
    await bookAndCheckIn(services)
    // 60분 2,000원에서 120분 3,500원이 되므로 차액은 1,500원이다.
    const request = { addMinutes: 60, extendSpeaker: false }
    expect(valueOf(await services.sessions.quoteExtension(request)).totalWon).toBe(1_500)
    const extended = valueOf(
      await services.sessions.extend({ ...request, requestId: newRequest(), expectedTotalWon: 1_500, payment: 'approve' }),
    )
    expect(extended.session.endsAt).toBe(START + minutes(120))
    expect(valueOf(await services.sessions.getExtensionLimit())).toEqual({ maxAddMinutes: 600, limitedBy: 'max-use' })
    expect(errorOf(await services.sessions.quoteExtension({ addMinutes: 630, extendSpeaker: false }))).toBe('limit-exceeded')
  })

  it('다음 예약이 있으면 그 시각까지만 연장할 수 있다', async () => {
    const { services } = await setup()
    await services.auth.signIn({ kind: 'demo', accountId: 'demo-sea' })
    const later = { startAt: START + minutes(120), endAt: START + minutes(180) }
    valueOf(await services.reservations.confirm(booking({ range: later })))
    await services.auth.signIn({ kind: 'demo', accountId: 'demo-sky' })
    await bookAndCheckIn(services)
    expect(valueOf(await services.sessions.getExtensionLimit())).toEqual({
      maxAddMinutes: 60,
      limitedBy: 'next-reservation',
    })
  })

  it('이동에 실패하면 원래 자리를 지키고, 성공하면 스피커와 종료 시각이 이어진다', async () => {
    const { services } = await setup()
    const before = await bookAndCheckIn(services, { withSpeaker: true, expectedTotalWon: 2_500 })
    expect(errorOf(await services.sessions.move({ requestId: newRequest(), toSeatId: 'A02' }))).toBe('seat-taken')
    expect(valueOf(await services.sessions.getCurrent())?.session.seatId).toBe('A01')

    const moved = valueOf(await services.sessions.move({ requestId: newRequest(), toSeatId: 'A03' }))
    expect(moved.session.seatId).toBe('A03')
    expect(moved.session.endsAt).toBe(before.session.endsAt)
    expect(moved.speaker?.id).toBe(before.speaker?.id)
  })

  it('이용 중에 스피커를 추가하면 남은 시간만 30분 단위로 올려 받는다', async () => {
    const { clock, services } = await setup()
    const { reservation } = await bookAndCheckIn(services)
    clock.advance(minutes(20)) // 40분 남음 → 60분 요금
    expect(valueOf(await services.speakers.quoteAdd(reservation.id)).totalWon).toBe(500)
  })

  it('외출, 이동, 퇴실, 만료 때 오디오를 멈추라고 알린다', async () => {
    const { clock, services } = await setup()
    const onChange = vi.fn()
    await bookAndCheckIn(services)
    services.sync.subscribeChanges(onChange)

    await services.sessions.startOuting({ requestId: newRequest() })
    expect(onChange).toHaveBeenLastCalledWith({ audioStop: 'outing' })
    await services.sessions.endOuting({ requestId: newRequest() })
    expect(onChange).toHaveBeenLastCalledWith({ audioStop: null })
    await services.sessions.move({ requestId: newRequest(), toSeatId: 'A03' })
    expect(onChange).toHaveBeenLastCalledWith({ audioStop: 'seat-moved' })
    clock.advance(minutes(60))
    await services.sessions.getCurrent()
    expect(onChange).toHaveBeenLastCalledWith({ audioStop: 'expired' })
  })
})

describe('부가 기능', () => {
  const summary: MeasurementDraft = {
    seatId: 'A01',
    source: 'measured',
    startedAt: START,
    durationMs: 10_000,
    deviceGroup: '테스트 장치',
    sampleRateHz: 48_000,
    sampleCount: 480_000,
    processing: { autoGainControl: false, echoCancellation: false, noiseSuppression: false },
    averageDbfs: -40,
    maxDbfs: -30,
    minDbfs: -50,
    levelStdDevDb: 2,
    clippedSampleRatio: 0,
    suddenEventCount: 0,
    peaks: [],
    noiseKind: 'mixed',
    conditionNote: '',
  }

  it('측정 요약은 스피커를 빌린 이용 중에만 저장되고, 공유할 때 회원 번호를 뺀다', async () => {
    const { services } = await setup()
    const save = () => services.measurements.save({ requestId: newRequest(), consent: true, summary })
    const { reservation } = await bookAndCheckIn(services)
    expect(errorOf(await save())).toBe('forbidden')

    await services.speakers.add({
      requestId: newRequest(),
      reservationId: reservation.id,
      expectedTotalWon: 500,
      payment: 'approve',
    })
    expect(errorOf(await save())).toBeNull()
    const shared = valueOf(await services.measurements.listShared())
    expect(shared.some((item) => 'memberId' in item)).toBe(false)
    expect(shared.filter((item) => item.source === 'measured')).toHaveLength(1)
  })

  it('출입 코드는 한 번만, 만료 전에만 쓸 수 있다', async () => {
    const { clock, services } = await setup()
    const reservation = valueOf(await services.reservations.confirm(booking()))
    const issue = () => services.entryCodes.issue({ requestId: newRequest(), reservationId: reservation.id })

    const used = valueOf(await issue())
    expect(errorOf(await services.entryCodes.redeem(used.code))).toBeNull()
    expect(errorOf(await services.entryCodes.redeem(used.code))).toBe('forbidden')

    const late = valueOf(await issue())
    clock.set(late.expiresAt)
    expect(errorOf(await services.entryCodes.redeem(late.code))).toBe('forbidden')
  })

  it('빌린 사물함은 다른 회원이 빌릴 수 없다', async () => {
    const { services } = await setup()
    const rent = () =>
      services.lockers.rent({ requestId: newRequest(), lockerNumber: 3, expectedTotalWon: 10_000, payment: 'approve' })
    valueOf(await rent())
    await services.auth.signIn({ kind: 'demo', accountId: 'demo-sea' })
    expect(errorOf(await rent())).toBe('locker-taken')
    expect(valueOf(await services.lockers.listAvailability())[2]).toEqual({ lockerNumber: 3, state: 'rented' })
  })

  it('관리 집계는 관리자만 보고 합성 예시라고 표시한다', async () => {
    const { services } = await setup()
    expect(errorOf(await services.admin.getSummary())).toBe('forbidden')
    await services.auth.signIn({ kind: 'demo', accountId: 'demo-admin' })
    const result = valueOf(await services.admin.getSummary())
    expect(result).toMatchObject({ source: 'synthetic', totalSeats: 50, inUseSeats: 10, awaySeats: 1, reservedSeats: 1 })
  })
})

it('새로고침해도 로그인과 이용이 이어진다', async () => {
  const saved = new Map<string, string>()
  const storage: StateStorage = {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => {
      saved.set(key, value)
    },
  }
  const { services } = await setup('demo-sky', storage)
  await bookAndCheckIn(services)

  const reopened = createDemoServices({ clock: createManualClock(START + minutes(10)), storage })
  expect(reopened.auth.getState().status).toBe('signed-in')
  expect(valueOf(await reopened.sessions.getCurrent())?.session.seatId).toBe('A01')
})

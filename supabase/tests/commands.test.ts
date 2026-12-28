import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  MS_PER_DAY,
  MS_PER_MINUTE,
  type ConfirmReservation,
  type CurrentUse,
  type MeasurementDraft,
  type MemberId,
  type Pass,
  type Result,
  type SeatId,
} from '@/contracts'
import type { ServerRepositories } from '@/data/supabase/repositories'
import { createTestDb, type TestDb } from './testDb'

// 앱의 저장소 코드로 실제 SQL을 실행해 규칙, 재전송, 롤백을 확인한다.

const NOW = Date.UTC(2026, 11, 28, 1, 0)
const HOUR = 60 * MS_PER_MINUTE
const at = (minutes: number) => NOW + minutes * MS_PER_MINUTE

let test: TestDb
let ids: Record<'a' | 'b', MemberId>
let a: ServerRepositories
let b: ServerRepositories
let nextRequest = 0

const newRequest = () => `request-${(nextRequest += 1)}`

function must<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`)
  return result.value
}
const codeOf = (result: Result<unknown>) => (result.ok ? 'ok' : result.error.code)

function booking(seatId: SeatId, from: number, to: number, change: Partial<ConfirmReservation> = {}): ConfirmReservation {
  const prices: Record<number, number> = { 60: 2_000, 90: 2_750, 120: 3_500, 180: 4_750, 240: 6_000, 360: 8_000, 720: 12_000 }
  return {
    requestId: newRequest(),
    seatId,
    range: { startAt: at(from), endAt: at(to) },
    funding: { kind: 'mock-payment' },
    withSpeaker: false,
    expectedTotalWon: prices[to - from] ?? 0,
    payment: 'approve',
    ...change,
  }
}

async function buy(app: ServerRepositories, productId: string, priceWon: number, seatId: SeatId | null = null): Promise<Pass> {
  return must(
    await app.passes.purchase({
      requestId: newRequest(), expectedTotalWon: priceWon, payment: 'approve', item: { kind: 'product', productId, seatId },
    }),
  )
}

async function useSeat(app: ServerRepositories, command: ConfirmReservation): Promise<CurrentUse> {
  const reservation = must(await app.reservations.confirm(command))
  return must(await app.sessions.checkIn({ requestId: newRequest(), reservationId: reservation.id }))
}

/** 요청이 실패했을 때 바뀐 것이 없는지 비교하려고 모든 표의 내용을 읽는다. */
async function snapshot(): Promise<unknown> {
  const tables = [
    'public.passes', 'public.reservations', 'public.usage_sessions', 'public.outings', 'public.seat_moves',
    'public.mock_payments', 'public.speaker_rentals', 'public.locker_rentals', 'public.measurements',
    'public.seat_occupancy', 'public.member_signals', 'private.seat_claims', 'private.command_log', 'private.entry_codes',
  ]
  const parts = tables.map((name) => `'${name}', (select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from ${name} t)`)
  return (await test.db.query(`select jsonb_build_object(${parts.join(', ')}) as state`)).rows[0]
}

/** 거절되고 아무것도 바뀌지 않아야 하는 요청 */
async function expectRejected(code: string, run: () => Promise<Result<unknown>>) {
  const before = await snapshot()
  expect(codeOf(await run())).toBe(code)
  expect(await snapshot()).toEqual(before)
}

beforeAll(async () => {
  test = await createTestDb()
}, 60_000)
afterAll(() => test.close())

beforeEach(async () => {
  await test.setNow(NOW)
  ids = { a: await test.addMember('하늘'), b: await test.addMember('바다') }
  a = test.appFor(ids.a)
  b = test.appFor(ids.b)
})
afterEach(() => test.reset())

describe('예약 확정', () => {
  it('같은 좌석의 겹치는 예약을 거절하고, 끝과 시작이 맞닿으면 받는다', async () => {
    must(await a.reservations.confirm(booking('A01', 60, 180)))
    await expectRejected('seat-taken', () => b.reservations.confirm(booking('A01', 120, 240)))
    await expectRejected('seat-taken', () => b.reservations.confirm(booking('A01', 0, 720)))
    expect(codeOf(await b.reservations.confirm(booking('A01', 180, 240)))).toBe('ok')
    expect(codeOf(await b.reservations.confirm(booking('A01', 0, 60)))).toBe('ok')
  })

  it('앱을 거치지 않고 DB에 직접 넣어도 겹침 제약이 막는다', async () => {
    must(await a.reservations.confirm(booking('A01', 60, 180)))
    await expect(
      test.db.query(
        `insert into public.reservations (member_id, seat_id, start_at, end_at, seat_from, status, seat_amount_won, created_at)
         select $1, seat_id, start_at, end_at, seat_from, status, seat_amount_won, created_at from public.reservations`,
        [ids.b],
      ),
    ).rejects.toThrow(/seat_kind_overlap/)
  })

  it('한 회원이 같은 시간에 두 자리를 예약할 수 없다', async () => {
    must(await a.reservations.confirm(booking('A01', 60, 180)))
    await expectRejected('member-overlap', () => a.reservations.confirm(booking('A02', 120, 240)))
  })

  it('같은 요청을 다시 보내면 처음 결과를 돌려주고 한 번만 처리한다', async () => {
    const command = booking('A01', 0, 120, { withSpeaker: true, expectedTotalWon: 4_500 })
    const first = must(await a.reservations.confirm(command))
    const before = await snapshot()
    expect(must(await a.reservations.confirm(command))).toEqual(first)
    expect(await snapshot()).toEqual(before)
    expect(must(await a.payments.listMine())).toMatchObject([{ amountWon: 4_500, purpose: 'seat-and-speaker', isMock: true }])
  })

  it('다른 회원이 우연히 같은 요청 번호를 써도 섞이지 않는다', async () => {
    must(await a.reservations.confirm(booking('A01', 0, 60, { requestId: 'same' })))
    const theirs = must(await b.reservations.confirm(booking('A02', 0, 60, { requestId: 'same' })))
    expect(theirs).toMatchObject({ memberId: ids.b, seatId: 'A02' })
  })

  it.each([
    ['화면이 낮춰 보낸 금액', { expectedTotalWon: 100 }, 'price-changed'],
    ['스피커 요금을 뺀 금액', { withSpeaker: true }, 'price-changed'],
    ['모의 결제 실패', { payment: 'fail' }, 'payment-failed'],
    ['없는 좌석', { seatId: 'A07' }, 'invalid-input'],
    ['30분 단위가 아닌 시간', { range: { startAt: NOW, endAt: at(100) } }, 'invalid-input'],
    ['12시간을 넘는 시간', { range: { startAt: NOW, endAt: at(750) } }, 'invalid-input'],
    ['거꾸로 된 시간', { range: { startAt: at(120), endAt: NOW } }, 'invalid-input'],
    ['5분보다 더 지난 시작', { range: { startAt: at(-6), endAt: at(114) } }, 'invalid-input'],
    ['내 것이 아닌 이용권', { funding: { kind: 'pass', passId: '00000000-0000-4000-8000-000000000000' } }, 'pass-not-usable'],
    ['번호 모양이 아닌 이용권', { funding: { kind: 'pass', passId: 'not-a-uuid' } }, 'invalid-input'],
    ['빈 요청 번호', { requestId: '' }, 'invalid-input'],
  ] as const)('%s: 거절하고 좌석, 결제, 잔액을 바꾸지 않는다', async (_name, change, code) => {
    await expectRejected(code, () =>
      a.reservations.confirm(booking('A01', 0, 120, change as Partial<ConfirmReservation>)),
    )
  })

  it('실패한 요청은 같은 번호로 고쳐서 다시 보낼 수 있다', async () => {
    const command = booking('A01', 0, 120)
    expect(codeOf(await a.reservations.confirm({ ...command, payment: 'fail' }))).toBe('payment-failed')
    expect(codeOf(await a.reservations.confirm(command))).toBe('ok')
  })

  it('취소하면 결제가 취소되고 자리가 바로 풀린다', async () => {
    const mine = must(await a.reservations.confirm(booking('A01', 60, 120, { withSpeaker: true, expectedTotalWon: 2_500 })))
    expect(must(await a.reservations.cancel({ requestId: newRequest(), reservationId: mine.id })).status).toBe('cancelled')
    expect(must(await a.payments.listMine())).toMatchObject([{ status: 'cancelled' }])
    expect(must(await a.speakers.listMine())).toMatchObject([{ status: 'ended' }])
    expect(codeOf(await b.reservations.confirm(booking('A01', 60, 120)))).toBe('ok')
    await expectRejected('invalid-state', () => a.reservations.cancel({ requestId: newRequest(), reservationId: mine.id }))
  })
})

describe('이용권', () => {
  it('시간을 직접 입력하면 서버가 요금을 계산한다', async () => {
    const command = { requestId: newRequest(), payment: 'approve', item: { kind: 'custom-time', minutes: 90 } } as const
    await expectRejected('price-changed', () => a.passes.purchase({ ...command, expectedTotalWon: 2_000 }))
    expect(must(await a.passes.purchase({ ...command, expectedTotalWon: 2_750 }))).toMatchObject({
      productId: 'time-custom-90', name: '1.5시간권', remainingMinutes: 90, expiresAt: NOW + 30 * MS_PER_DAY,
    })
  })

  it('예약이 잡아 둔 시간을 빼고 남은 시간만 쓸 수 있다', async () => {
    const pass = await buy(a, 'time-2', 3_500)
    const funding = { kind: 'pass', passId: pass.id } as const
    must(await a.reservations.confirm(booking('A01', 0, 90, { funding, expectedTotalWon: 0 })))
    await expectRejected('insufficient-balance', () =>
      a.reservations.confirm(booking('A01', 120, 180, { funding, expectedTotalWon: 0 })),
    )
    await expectRejected('pass-not-usable', () =>
      b.reservations.confirm(booking('A02', 0, 60, { funding, expectedTotalWon: 0 })),
    )
  })

  it('이용이 끝나기 전에 만료되는 이용권은 쓸 수 없고, 만료 시각에 끝나면 쓸 수 있다', async () => {
    const pass = await buy(a, 'period-7', 50_000)
    const funding = { kind: 'pass', passId: pass.id } as const
    const week = 7 * 24 * 60
    await expectRejected('pass-not-usable', () =>
      a.reservations.confirm(booking('A01', week - 30, week + 30, { funding, expectedTotalWon: 0 })),
    )
    expect(codeOf(await a.reservations.confirm(booking('A01', week - 60, week, { funding, expectedTotalWon: 0 })))).toBe('ok')
  })

  it('고정석도 같은 제약을 받는다: 주인만 예약하고, 기간이 끝나는 시각부터 풀린다', async () => {
    must(await b.reservations.confirm(booking('F02', 60, 120)))
    await expectRejected('seat-taken', () =>
      a.passes.purchase({
        requestId: newRequest(), expectedTotalWon: 200_000, payment: 'approve',
        item: { kind: 'product', productId: 'fixed-30', seatId: 'F02' },
      }),
    )
    const pass = await buy(a, 'fixed-30', 200_000, 'F01')
    await expectRejected('seat-taken', () => b.reservations.confirm(booking('F01', 0, 60)))
    await expectRejected('seat-taken', () =>
      a.passes.purchase({
        requestId: newRequest(), expectedTotalWon: 200_000, payment: 'approve',
        item: { kind: 'product', productId: 'fixed-30', seatId: 'F01' },
      }),
    )
    const funding = { kind: 'pass', passId: pass.id } as const
    await expectRejected('pass-not-usable', () =>
      a.reservations.confirm(booking('F03', 0, 60, { funding, expectedTotalWon: 0 })),
    )
    await useSeat(a, booking('F01', 0, 60, { funding, expectedTotalWon: 0 }))
    must(await a.sessions.checkOut({ requestId: newRequest() }))
    // 퇴실해도 고정석 권리는 남는다.
    await expectRejected('seat-taken', () => b.reservations.confirm(booking('F01', 120, 180)))
    const month = 30 * 24 * 60
    await expectRejected('seat-taken', () => b.reservations.confirm(booking('F01', month - 30, month + 30)))
    expect(codeOf(await b.reservations.confirm(booking('F01', month, month + 60)))).toBe('ok')
  })
})

describe('입실, 외출, 퇴실', () => {
  it('180분 이용 중 10분과 20분 외출하면 순착석 150분, 충전권 차감 180분', async () => {
    const pass = await buy(a, 'charge-50', 85_000)
    await useSeat(a, booking('A01', 0, 180, { funding: { kind: 'pass', passId: pass.id }, expectedTotalWon: 0 }))
    for (const [leave, back] of [[30, 40], [100, 120]]) {
      await test.setNow(at(leave))
      must(await a.sessions.startOuting({ requestId: newRequest() }))
      await test.setNow(at(back))
      must(await a.sessions.endOuting({ requestId: newRequest() }))
    }
    await test.setNow(at(500))
    expect(must(await a.sessions.listMine())).toMatchObject([
      { state: 'expired', endReason: 'time-over', endedAt: at(180), settlement: { netSeatedMinutes: 150, chargedMinutes: 180 } },
    ])
    expect(must(await a.passes.listMine())).toMatchObject([{ remainingMinutes: 3_000 - 180 }])
  })

  it('외출 마감 직전까지는 돌아올 수 있고, 60분이 되면 마감 시각으로 끝난다', async () => {
    await useSeat(a, booking('A01', 0, 180))
    must(await a.sessions.startOuting({ requestId: newRequest() }))
    await test.setNow(at(60) - 1)
    must(await a.sessions.endOuting({ requestId: newRequest() }))
    expect(must(await a.sessions.startOuting({ requestId: newRequest() })).session.outings.at(-1)).toEqual({
      startedAt: at(60) - 1, returnDueAt: at(120) - 1, returnedAt: null,
    })

    await test.setNow(at(120))
    expect(codeOf(await a.sessions.endOuting({ requestId: newRequest() }))).toBe('invalid-state')
    expect(must(await a.sessions.listMine())).toMatchObject([{ state: 'expired', endReason: 'outing-overdue', endedAt: at(120) - 1 }])
    // 남은 예약 시간의 자리가 다른 사람에게 풀린다.
    expect(codeOf(await b.reservations.confirm(booking('A01', 120, 180)))).toBe('ok')
  })

  it('종료 3분 전에 외출하면 복귀 마감은 이용 종료 시각이다', async () => {
    await useSeat(a, booking('A01', 0, 60))
    await test.setNow(at(57))
    expect(must(await a.sessions.startOuting({ requestId: newRequest() })).session.outings[0].returnDueAt).toBe(at(60))
    await test.setNow(at(60))
    expect(must(await a.sessions.getCurrent())).toBeNull()
    expect(must(await a.sessions.listMine())).toMatchObject([{ endReason: 'time-over', settlement: { netSeatedMinutes: 57 } }])
  })

  it('퇴실을 두 번 보내도 한 번만 차감하고, 만료 뒤에는 만료로 정산한다', async () => {
    const pass = await buy(a, 'charge-50', 85_000)
    const funding = { kind: 'pass', passId: pass.id } as const
    await useSeat(a, booking('A01', 0, 120, { funding, expectedTotalWon: 0 }))
    await test.setNow(at(10) + 1)
    const requestId = newRequest()
    const ended = must(await a.sessions.checkOut({ requestId }))
    expect(ended).toMatchObject({ state: 'checked-out', settlement: { netSeatedMinutes: 10, chargedMinutes: 11 } })
    expect(must(await a.sessions.checkOut({ requestId }))).toEqual(ended)
    expect(codeOf(await a.sessions.checkOut({ requestId: newRequest() }))).toBe('invalid-state')
    expect(must(await a.passes.listMine())[0].remainingMinutes).toBe(3_000 - 11)
  })

  it('시간권은 일찍 나가도 예약한 시간 전체를 차감한다', async () => {
    const pass = await buy(a, 'time-4', 6_000)
    await useSeat(a, booking('A01', 0, 120, { funding: { kind: 'pass', passId: pass.id }, expectedTotalWon: 0 }))
    await test.setNow(at(5))
    must(await a.sessions.checkOut({ requestId: newRequest() }))
    expect(must(await a.passes.listMine())[0].remainingMinutes).toBe(120)
  })

  it('예약 시작 전, 중복 입실, 남의 예약 입실을 거절한다', async () => {
    const mine = must(await a.reservations.confirm(booking('A01', 60, 120)))
    const checkIn = (app: ServerRepositories) => app.sessions.checkIn({ requestId: newRequest(), reservationId: mine.id })
    await expectRejected('invalid-state', () => checkIn(a))
    await test.setNow(at(70))
    await expectRejected('not-found', () => checkIn(b))
    expect(must(await checkIn(a)).session).toMatchObject({ checkedInAt: at(70), endsAt: at(120) })
    await expectRejected('invalid-state', () => checkIn(a))
  })

  it('입실하지 않은 예약은 미입실이 되고 이용권을 차감하지 않는다', async () => {
    const pass = await buy(a, 'time-1', 2_000)
    must(await a.reservations.confirm(booking('A01', 0, 60, { funding: { kind: 'pass', passId: pass.id }, expectedTotalWon: 0 })))
    await test.setNow(at(60))
    expect(must(await a.reservations.listMine())).toMatchObject([{ status: 'no-show' }])
    expect(must(await a.passes.listMine())).toMatchObject([{ remainingMinutes: 60 }])
  })

  it('다른 회원의 조회만으로도 시간이 지난 이용이 정리된다', async () => {
    await useSeat(a, booking('A01', 0, 180))
    must(await a.sessions.startOuting({ requestId: newRequest() }))
    await test.setNow(at(61))
    expect(must(await test.appFor(null).reservations.listOccupancy({ startAt: at(61), endAt: at(120) }))).toEqual([])
  })
})

describe('연장', () => {
  const extend = (app: ServerRepositories, addMinutes: number, expectedTotalWon: number, extendSpeaker = false) =>
    app.sessions.extend({ requestId: newRequest(), addMinutes, extendSpeaker, expectedTotalWon, payment: 'approve' })

  it('다음 예약까지만 연장하고 늘어난 요금만 받는다', async () => {
    await useSeat(a, booking('A01', 0, 120, { withSpeaker: true, expectedTotalWon: 4_500 }))
    must(await b.reservations.confirm(booking('A01', 240, 300, { expectedTotalWon: 2_000 })))
    expect(must(await a.sessions.getExtensionLimit())).toEqual({ maxAddMinutes: 120, limitedBy: 'next-reservation' })
    await expectRejected('seat-taken', () => extend(a, 150, 0))
    // 4시간 6,000원 − 이미 낸 3,500원 + 스피커 2시간 1,000원
    expect(must(await a.sessions.quoteExtension({ addMinutes: 120, extendSpeaker: true }))).toEqual({
      newEndAt: at(240), seatAmountWon: 2_500, speakerAmountWon: 1_000, totalWon: 3_500,
    })
    await expectRejected('price-changed', () => extend(a, 120, 0, true))
    expect(must(await extend(a, 120, 3_500, true))).toMatchObject({
      session: { endsAt: at(240) }, reservation: { seatAmountWon: 6_000 }, speaker: { range: { endAt: at(240) }, amountWon: 2_000 },
    })
  })

  it('전체 12시간, 이용권 잔액, 이용권 만료를 넘지 못한다', async () => {
    await useSeat(a, booking('A01', 0, 720))
    await expectRejected('limit-exceeded', () => extend(a, 30, 0))

    const pass = await buy(b, 'time-2', 3_500)
    await useSeat(b, booking('A02', 0, 60, { funding: { kind: 'pass', passId: pass.id }, expectedTotalWon: 0 }))
    expect(must(await b.sessions.getExtensionLimit())).toEqual({ maxAddMinutes: 60, limitedBy: 'pass-balance' })
    await expectRejected('insufficient-balance', () => extend(b, 90, 0))
    await test.db.query(`update public.passes set expires_at = timestamptz 'epoch' + $1 * interval '1 millisecond'`, [at(90)])
    await expectRejected('pass-not-usable', () => extend(b, 60, 0))
    expect(codeOf(await extend(b, 30, 0))).toBe('ok')
  })

  it('외출 중이거나 이용 중이 아니면 연장할 수 없다', async () => {
    await expectRejected('invalid-state', () => extend(a, 30, 0))
    await useSeat(a, booking('A01', 0, 120))
    must(await a.sessions.startOuting({ requestId: newRequest() }))
    await expectRejected('invalid-state', () => extend(a, 60, 0))
  })
})

describe('좌석 이동', () => {
  it('종료 시각과 스피커를 유지하고 옛 자리를 돌려준다. 추가 결제는 없다', async () => {
    const before = await useSeat(a, booking('A01', 0, 120, { withSpeaker: true, expectedTotalWon: 4_500 }))
    await test.setNow(at(30))
    const after = must(await a.sessions.move({ requestId: newRequest(), toSeatId: 'W01' }))
    expect(after.session).toMatchObject({
      seatId: 'W01', endsAt: before.session.endsAt, moves: [{ fromSeatId: 'A01', toSeatId: 'W01', movedAt: at(30) }],
    })
    expect(after.reservation).toMatchObject({ seatId: 'W01', range: before.reservation.range })
    expect(after.speaker).toEqual(before.speaker)
    expect(must(await a.payments.listMine())).toHaveLength(1)
    expect(must(await b.reservations.listOccupancy({ startAt: at(30), endAt: at(60) }))).toEqual([
      { seatId: 'W01', startAt: at(30), endAt: at(120), state: 'in-use' },
    ])
    expect(codeOf(await b.reservations.confirm(booking('A01', 30, 90)))).toBe('ok')
  })

  it('남은 시간에 예약이 있는 자리로는 못 가고 지금 자리가 그대로 남는다', async () => {
    await useSeat(a, booking('A01', 0, 120))
    must(await b.reservations.confirm(booking('A02', 90, 180)))
    await expectRejected('seat-taken', () => a.sessions.move({ requestId: newRequest(), toSeatId: 'A02' }))
    await expectRejected('invalid-input', () => a.sessions.move({ requestId: newRequest(), toSeatId: 'A01' }))
    expect(must(await a.sessions.getCurrent())?.session.seatId).toBe('A01')
  })
})

describe('스피커, 측정, 사물함, 출입 코드', () => {
  const draft = (change: Partial<MeasurementDraft> = {}): MeasurementDraft => ({
    seatId: 'A01', source: 'measured', startedAt: at(1), durationMs: 5_000, deviceGroup: '휴대폰 내장 마이크', sampleRateHz: 48_000,
    sampleCount: 240_000, processing: { autoGainControl: null, echoCancellation: null, noiseSuppression: null },
    averageDbfs: null, maxDbfs: null, minDbfs: null, levelStdDevDb: null, clippedSampleRatio: 0, suddenEventCount: 0,
    peaks: [], noiseKind: 'undetermined', conditionNote: '', ...change,
  })
  const save = (summary: MeasurementDraft) => a.measurements.save({ requestId: newRequest(), consent: true, summary })

  it('이용 중에 스피커를 추가하면 남은 시간만 30분 단위로 올려 받는다', async () => {
    const { reservation } = await useSeat(a, booking('A01', 0, 120))
    await test.setNow(at(50))
    expect(must(await a.speakers.quoteAdd(reservation.id))).toEqual({ minutes: 90, seatAmountWon: 0, speakerAmountWon: 750, totalWon: 750 })
    const command = { requestId: newRequest(), reservationId: reservation.id, expectedTotalWon: 750, payment: 'approve' } as const
    expect(must(await a.speakers.add(command))).toMatchObject({ range: { startAt: at(50), endAt: at(120) }, amountWon: 750 })
    await expectRejected('invalid-state', () => a.speakers.add({ ...command, requestId: newRequest() }))
  })

  it('측정은 입실 중이고 스피커를 빌렸을 때, 지금 자리의 값만 저장한다', async () => {
    const { reservation } = await useSeat(a, booking('A01', 0, 120))
    await test.setNow(at(2))
    await expectRejected('forbidden', () => save(draft()))
    must(await a.speakers.add({ requestId: newRequest(), reservationId: reservation.id, expectedTotalWon: 1_000, payment: 'approve' }))
    const saved = must(await save({ ...draft(), rawAudio: 'AAAA' } as MeasurementDraft))
    expect(saved).toEqual({ ...draft(), id: saved.id, memberId: ids.a })
    await expectRejected('invalid-input', () => save(draft({ seatId: 'A02' })))
    await expectRejected('invalid-input', () => save(draft({ startedAt: at(-60) })))
    await expectRejected('invalid-input', () => save(draft({ clippedSampleRatio: 2 })))
    await expectRejected('invalid-input', () => save({ ...draft(), source: 'synthetic' } as unknown as MeasurementDraft))
    must(await a.sessions.startOuting({ requestId: newRequest() }))
    await expectRejected('forbidden', () => save(draft()))
  })

  it('이미 빌린 사물함은 거절하고, 반납하거나 만료되면 다시 빌릴 수 있다', async () => {
    const rent = (app: ServerRepositories, lockerNumber = 1) =>
      app.lockers.rent({ requestId: newRequest(), lockerNumber, expectedTotalWon: 10_000, payment: 'approve' })
    const mine = must(await rent(a))
    await expectRejected('locker-taken', () => rent(b))
    await expectRejected('invalid-input', () => rent(b, 13))
    await expectRejected('not-found', () => b.lockers.giveBack({ requestId: newRequest(), rentalId: mine.id }))
    expect(must(await a.lockers.giveBack({ requestId: newRequest(), rentalId: mine.id })).status).toBe('returned')
    must(await rent(b))
    await test.setNow(NOW + 30 * MS_PER_DAY)
    expect(codeOf(await rent(a))).toBe('ok')
    expect(must(await b.lockers.listMine())).toMatchObject([{ status: 'expired' }])
  })

  it('출입 코드는 본인이 60초 안에 한 번만 쓸 수 있다', async () => {
    const { id: reservationId } = must(await a.reservations.confirm(booking('A01', 0, 60)))
    const issue = async () => must(await a.entryCodes.issue({ requestId: newRequest(), reservationId }))
    const old = await issue()
    const entry = await issue()
    expect(entry).toEqual({ code: expect.stringMatching(/^[0-9a-f]{32}$/), expiresAt: NOW + 60_000 })
    await expectRejected('forbidden', () => a.entryCodes.redeem(old.code))
    await expectRejected('forbidden', () => b.entryCodes.redeem(entry.code))
    expect(must(await a.entryCodes.redeem(entry.code))).toEqual({ reservationId })
    await expectRejected('forbidden', () => a.entryCodes.redeem(entry.code))
    const late = await issue()
    await test.setNow(NOW + 60_000)
    await expectRejected('forbidden', () => a.entryCodes.redeem(late.code))
  })
})

describe('변경 번호와 탈퇴', () => {
  it('성공할 때마다 번호가 커지고 소리를 멈춰야 하는 이유가 남는다', async () => {
    const signals: unknown[] = []
    const app = test.appFor(ids.a, (signal) => signals.push(signal))
    const reservation = must(await app.reservations.confirm(booking('A01', 0, 120)))
    must(await app.sessions.checkIn({ requestId: newRequest(), reservationId: reservation.id }))
    must(await app.sessions.startOuting({ requestId: newRequest() }))
    must(await app.sessions.endOuting({ requestId: newRequest() }))
    expect(signals).toMatchObject([
      { member_id: ids.a, revision: 1, stop_revision: 0, stop_reason: null },
      { revision: 2, stop_revision: 0 },
      { revision: 3, stop_revision: 3, stop_reason: 'outing' },
      { revision: 4, stop_revision: 3, stop_reason: 'outing' },
    ])
    await test.setNow(at(120))
    const live = (await test.transportFor(ids.a)('get_live_state', {})).data
    expect(live).toMatchObject({ serverNow: at(120), signal: { revision: 5, stop_revision: 5, stop_reason: 'expired' } })
    // 정리할 것이 없으면 번호가 그대로라서 알림이 끝없이 돌지 않는다.
    expect((await test.transportFor(ids.a)('get_live_state', {})).data).toEqual(live)
  })

  it('계정을 지우면 회원 자료와 공개 좌석 상태가 함께 사라진다', async () => {
    const pass = await buy(a, 'fixed-30', 200_000, 'F01')
    await useSeat(a, booking('F01', 0, 60, { funding: { kind: 'pass', passId: pass.id }, expectedTotalWon: 0 }))
    await test.db.query('delete from auth.users where id = $1', [ids.a])
    expect(must(await b.reservations.listOccupancy({ startAt: NOW, endAt: NOW + HOUR }))).toEqual([])
    const { rows } = await test.db.query('select count(*)::int as count from public.reservations')
    expect(rows).toEqual([{ count: 0 }])
  })
})

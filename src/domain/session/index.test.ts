import { describe, expect, it } from 'vitest'
import {
  MS_PER_DAY,
  MS_PER_MINUTE,
  type CurrentUse,
  type Pass,
  type Reservation,
  type Result,
  type SpeakerRental,
} from '@/contracts'
import {
  checkIn,
  checkOut,
  endOuting,
  extendUse,
  extensionLimit,
  finishMove,
  holdSeat,
  kstPeriodStart,
  outingStatus,
  planMove,
  settleUse,
  splitByKst,
  startOuting,
  usageByPeriod,
  usageStateAt,
  type ExtensionContext,
} from './index'

// 테스트용 기준 시각(예시 값): 한국 시간 2026-12-28(월) 09:00
const START = Date.UTC(2026, 11, 28, 0, 0)
const SECOND = 1000
/** 기준 시각에서 minutes분 seconds초 뒤 */
const at = (minutes: number, seconds = 0) => START + minutes * MS_PER_MINUTE + seconds * SECOND

function value<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error.message)
  return result.value
}
const errorCode = <T>(result: Result<T>) => (result.ok ? null : result.error.code)

const booking = (minutes: number, more: Partial<Reservation> = {}): Reservation => ({
  id: 'r1',
  memberId: 'me',
  seatId: 'A01',
  range: { startAt: START, endAt: at(minutes) },
  status: 'confirmed',
  funding: { kind: 'mock-payment' },
  seatAmountWon: 0,
  createdAt: START,
  ...more,
})

const rental = (minutes: number): SpeakerRental => ({
  id: 'sp1',
  memberId: 'me',
  reservationId: 'r1',
  range: { startAt: START, endAt: at(minutes) },
  amountWon: 0,
  status: 'active',
})

/** 시작 시각에 입실한 이용 */
const enter = (minutes: number, more: Partial<Reservation> = {}, speaker: SpeakerRental | null = null): CurrentUse =>
  value(checkIn({ sessionId: 's1', reservation: booking(minutes, more), speaker, memberSessions: [] }, START))

const chargePass = (more: Partial<Pass> = {}): Pass => ({
  id: 'p1',
  memberId: 'me',
  productId: 'charge-50',
  kind: 'charge',
  name: '충전권',
  purchasedAt: START,
  expiresAt: START + 180 * MS_PER_DAY,
  grantedMinutes: 3000,
  remainingMinutes: 3000,
  seatId: null,
  ...more,
})
const BY_PASS = { funding: { kind: 'pass', passId: 'p1' } } as const

describe('입실', () => {
  it('이용 기록이 없으면 입실 전이고, 입실하면 이용 중이다', () => {
    expect(usageStateAt(null, START)).toBe('before-check-in')
    const use = enter(120)
    expect(usageStateAt(use.session, at(1))).toBe('in-use')
    expect(use.reservation.status).toBe('in-use')
  })

  it('시작 전과 종료 시각부터는 입실할 수 없다', () => {
    const input = { sessionId: 's1', reservation: booking(60), speaker: null, memberSessions: [] }
    expect(errorCode(checkIn(input, START - 1))).toBe('invalid-state')
    expect(errorCode(checkIn(input, at(59, 59)))).toBeNull()
    expect(errorCode(checkIn(input, at(60)))).toBe('invalid-state')
  })

  it('늦게 입실해도 종료 시각은 예약한 그대로다', () => {
    const input = { sessionId: 's1', reservation: booking(120), speaker: null, memberSessions: [] }
    const late = value(checkIn(input, at(45)))
    expect(late.session.endsAt).toBe(at(120))
    expect(settleUse(late, at(500)).session.settlement).toEqual({ netSeatedMinutes: 75, chargedMinutes: 75 })
  })

  it('같은 예약이나 다른 이용이 남아 있을 때의 중복 입실을 막는다', () => {
    const first = enter(60)
    const again = { sessionId: 's2', reservation: booking(60), speaker: null, memberSessions: [first.session] }
    expect(errorCode(checkIn(again, at(5)))).toBe('invalid-state')
    expect(errorCode(checkIn({ ...again, reservation: first.reservation, memberSessions: [] }, at(5)))).toBe('invalid-state')

    const next = { ...again, reservation: booking(180, { id: 'r2' }) }
    expect(errorCode(checkIn(next, at(59, 59)))).toBe('invalid-state')
    // 앞 이용이 만료된 뒤에는 아직 저장되지 않았어도 입실할 수 있다.
    expect(errorCode(checkIn(next, at(60)))).toBeNull()
  })
})

describe('외출과 복귀', () => {
  const away = value(startOuting(enter(180), at(10)))

  it.each([
    ['5분', at(15), false],
    ['49분 59초', at(59, 59), false],
    ['50분', at(60), true],
    ['59분 59초', at(69, 59), true],
  ])('외출 %s: 복귀할 수 있고 알림 여부가 맞다', (_name, now, shouldWarn) => {
    expect(outingStatus(away.session, now)).toMatchObject({ shouldWarn, returnDueAt: at(70), limitedBy: 'max-outing' })
    const back = value(endOuting(away, now))
    expect(back.session.state).toBe('in-use')
    expect(back.session.outings[0].returnedAt).toBe(now)
  })

  it('외출 60분이 되는 순간 외출 초과로 끝난다', () => {
    expect(errorCode(endOuting(away, at(70)))).toBe('invalid-state')
    expect(outingStatus(away.session, at(70))).toBeNull()
    expect(settleUse(away, at(70)).session).toMatchObject({
      state: 'expired',
      endReason: 'outing-overdue',
      endedAt: at(70),
      settlement: { netSeatedMinutes: 10, chargedMinutes: 70 },
    })
  })

  it('종료 3분 전에 외출하면 마감은 이용 종료 시각이고 50분 알림은 없다', () => {
    const late = value(startOuting(enter(60), at(57)))
    expect(outingStatus(late.session, at(57))).toEqual({
      returnDueAt: at(60),
      limitedBy: 'use-end',
      warnAt: null,
      shouldWarn: false,
      remainingMs: 3 * MS_PER_MINUTE,
    })
    expect(errorCode(endOuting(late, at(59, 59)))).toBeNull()
    expect(settleUse(late, at(60)).session).toMatchObject({
      endReason: 'time-over',
      settlement: { netSeatedMinutes: 57, chargedMinutes: 60 },
    })
  })

  it('두 번 외출하거나 두 번 복귀할 수 없다', () => {
    expect(errorCode(startOuting(away, at(12)))).toBe('invalid-state')
    const back = value(endOuting(away, at(20)))
    expect(errorCode(endOuting(back, at(21)))).toBe('invalid-state')
    expect(back.session.outings[0].returnedAt).toBe(at(20))
  })

  it('시계가 뒤로 가면 거절한다', () => {
    expect(errorCode(endOuting(away, at(9)))).toBe('invalid-state')
    expect(errorCode(checkOut(away, at(9)))).toBe('invalid-state')
  })
})

describe('퇴실과 정산', () => {
  it('180분 이용 중 10분과 20분 외출: 순착석 150분, 차감 180분', () => {
    let use = enter(180)
    use = value(startOuting(use, at(30)))
    use = value(endOuting(use, at(40)))
    use = value(startOuting(use, at(100)))
    use = value(endOuting(use, at(120)))
    expect(settleUse(use, at(180)).session.settlement).toEqual({ netSeatedMinutes: 150, chargedMinutes: 180 })
  })

  it('직접 퇴실하면 예약과 스피커도 함께 끝난다', () => {
    const done = value(checkOut(enter(120, {}, rental(120)), at(30, 1)))
    expect(done.session).toMatchObject({
      state: 'checked-out',
      endReason: 'checkout',
      settlement: { netSeatedMinutes: 30, chargedMinutes: 31 },
    })
    expect(done.reservation.status).toBe('completed')
    expect(done.speaker?.status).toBe('ended')
  })

  it('외출 초과, 만료, 직접 퇴실이 겹치면 가장 이른 시각으로 한 번만 정산한다', () => {
    const away = value(startOuting(enter(120), at(10)))
    const done = value(checkOut(away, at(200)))
    expect(done.session).toMatchObject({ endReason: 'outing-overdue', endedAt: at(70) })
    // 다시 퇴실하거나 만료를 확인해도 같은 객체 그대로다.
    expect(value(checkOut(done, at(300)))).toBe(done)
    expect(settleUse(done, at(300))).toBe(done)
  })

  it('종료 시각과 같은 순간의 퇴실은 만료다', () => {
    expect(value(checkOut(enter(60), at(60))).session.endReason).toBe('time-over')
    expect(value(checkOut(enter(60), at(59, 59))).session.endReason).toBe('checkout')
  })
})

describe('연장', () => {
  const none: ExtensionContext = { blocks: [], pass: null, heldMinutes: 0 }

  it('제한이 없으면 전체 12시간까지다', () => {
    expect(value(extensionLimit(enter(120), none, at(1)))).toEqual({ maxAddMinutes: 600, limitedBy: 'max-use' })
  })

  it('다음 예약을 넘지 못하고 가능한 최대 시간을 알려준다', () => {
    const use = enter(120)
    const context = {
      ...none,
      blocks: [
        { startAt: at(-60), endAt: START },
        { startAt: at(200), endAt: at(260) },
      ],
    }
    expect(value(extensionLimit(use, context, at(1)))).toEqual({ maxAddMinutes: 60, limitedBy: 'next-reservation' })
    const refused = extendUse(use, { addMinutes: 90, extendSpeaker: false }, context, at(1))
    expect(refused).toEqual({
      ok: false,
      error: { code: 'seat-taken', message: '다음 예약이 있어요. 최대 1시간까지 연장할 수 있어요.' },
    })
    expect(value(extendUse(use, { addMinutes: 60, extendSpeaker: false }, context, at(1))).session.endsAt).toBe(at(180))
  })

  it('바로 이어지는 예약이 있으면 0분이다', () => {
    const context = { ...none, blocks: [{ startAt: at(120), endAt: at(180) }] }
    expect(value(extensionLimit(enter(120), context, at(1))).maxAddMinutes).toBe(0)
  })

  it('이용권 만료와 잔액을 넘지 못한다', () => {
    const use = enter(120, BY_PASS)
    const expiring = { ...none, pass: chargePass({ expiresAt: at(165) }) }
    expect(value(extensionLimit(use, expiring, at(1)))).toEqual({ maxAddMinutes: 30, limitedBy: 'pass-expiry' })
    // 잔액 300분 - 다른 예약 60분 - 이번 예약 120분 = 120분
    const low = { ...none, pass: chargePass({ remainingMinutes: 300 }), heldMinutes: 60 }
    expect(value(extensionLimit(use, low, at(1)))).toEqual({ maxAddMinutes: 120, limitedBy: 'pass-balance' })
    expect(errorCode(extensionLimit(use, none, at(1)))).toBe('pass-not-usable')
  })

  it('30분 단위가 아니거나, 외출 중이거나, 끝난 뒤에는 거절한다', () => {
    const use = enter(120)
    const add = (addMinutes: number) => ({ addMinutes, extendSpeaker: false })
    for (const minutes of [0, -30, 45, 30.5]) {
      expect(errorCode(extendUse(use, add(minutes), none, at(1)))).toBe('invalid-input')
    }
    expect(errorCode(extendUse(value(startOuting(use, at(10))), add(30), none, at(11)))).toBe('invalid-state')
    expect(errorCode(extendUse(use, add(30), none, at(120)))).toBe('invalid-state')
  })

  it('스피커는 고른 경우에만 함께 늘린다', () => {
    const use = enter(120, {}, rental(120))
    const extend = (extendSpeaker: boolean) => value(extendUse(use, { addMinutes: 30, extendSpeaker }, none, at(1)))
    expect(extend(true).speaker?.range.endAt).toBe(at(150))
    expect(extend(false).speaker?.range.endAt).toBe(at(120))
    expect(errorCode(extendUse(enter(120), { addMinutes: 30, extendSpeaker: true }, none, at(1)))).toBe('invalid-state')
  })
})

describe('좌석 이동', () => {
  const use = enter(120, BY_PASS, rental(120))
  const pass = chargePass()

  it('새 좌석을 확보하면 기존 좌석을 비우고 나머지는 유지한다', () => {
    const hold = value(planMove(use, 'W01', pass, at(30)))
    expect(hold).toEqual({ seatId: 'W01', range: { startAt: at(30), endAt: at(120) } })
    // 새 좌석의 예약이 이동 시각에 끝나거나 내 종료 시각에 시작하면 겹치지 않는다.
    const held = holdSeat(hold, [
      { startAt: START, endAt: at(30) },
      { startAt: at(120), endAt: at(180) },
    ])
    const moved = finishMove(use, held, at(30))
    expect(moved.error).toBeNull()
    expect(moved.releaseSeatId).toBe('A01')
    expect(moved.current.session).toMatchObject({ seatId: 'W01', endsAt: at(120), state: 'in-use' })
    expect(moved.current.reservation).toEqual({ ...use.reservation, seatId: 'W01' })
    expect(moved.current.speaker).toBe(use.speaker)
  })

  it('같은 좌석, 없는 좌석, 외출 중, 고정석권은 거절한다', () => {
    expect(errorCode(planMove(use, 'A01', pass, at(30)))).toBe('invalid-input')
    expect(errorCode(planMove(use, 'A07', pass, at(30)))).toBe('invalid-input')
    expect(errorCode(planMove(value(startOuting(use, at(20))), 'W01', pass, at(30)))).toBe('invalid-state')
    const fixed = chargePass({ kind: 'fixed-seat', seatId: 'A01' })
    expect(errorCode(planMove(use, 'W01', fixed, at(30)))).toBe('pass-not-usable')
  })

  it('확보하지 못하면 기존 좌석을 그대로 쓴다', () => {
    const hold = value(planMove(use, 'W01', pass, at(30)))
    const failed = finishMove(use, holdSeat(hold, [{ startAt: at(119), endAt: at(180) }]), at(30))
    expect(failed.current).toBe(use)
    expect(failed.releaseSeatId).toBeNull()
    expect(failed.error?.code).toBe('seat-taken')
  })

  it('이동 중에 만료되면 이동하지 않고 새 좌석을 비운다', () => {
    const hold = planMove(use, 'W01', pass, at(119, 59))
    const late = finishMove(use, hold, at(120))
    expect(late.error?.code).toBe('invalid-state')
    expect(late.releaseSeatId).toBe('W01')
    expect(late.current.session).toMatchObject({ seatId: 'A01', state: 'expired', endedAt: at(120), moves: [] })
  })

  it('같은 이동을 두 번 확정해도 앉은 자리를 비우지 않는다', () => {
    const hold = planMove(use, 'W01', pass, at(30))
    const once = finishMove(use, hold, at(30))
    const twice = finishMove(once.current, hold, at(31))
    expect(twice.current).toBe(once.current)
    expect(twice.releaseSeatId).toBeNull()
    expect(twice.error?.code).toBe('invalid-input')
  })

  it('확보한 뒤 연장해서 구간이 모자라면 새 좌석을 비운다', () => {
    const hold = planMove(use, 'W01', pass, at(30))
    const context = { blocks: [], pass, heldMinutes: 0 }
    const longer = value(extendUse(use, { addMinutes: 30, extendSpeaker: false }, context, at(31)))
    expect(finishMove(longer, hold, at(32))).toMatchObject({ releaseSeatId: 'W01', error: { code: 'invalid-state' } })
  })
})

describe('한국 시간 날짜와 주', () => {
  // 한국 시간 2026-12-28(월) 00:00 = UTC 12-27 15:00
  const MONDAY = Date.UTC(2026, 11, 27, 15, 0)

  it('자정과 월요일 경계 시각은 새 날짜와 새 주에 들어간다', () => {
    expect(kstPeriodStart(MONDAY, 'day')).toBe(MONDAY)
    expect(kstPeriodStart(MONDAY - 1, 'day')).toBe(MONDAY - MS_PER_DAY)
    expect(kstPeriodStart(MONDAY, 'week')).toBe(MONDAY)
    expect(kstPeriodStart(MONDAY - 1, 'week')).toBe(MONDAY - 7 * MS_PER_DAY)
    expect(kstPeriodStart(MONDAY + 7 * MS_PER_DAY - 1, 'week')).toBe(MONDAY)
  })

  it('자정에 끝나는 구간은 나누지 않고, 빈 구간은 조각이 없다', () => {
    expect(splitByKst({ startAt: MONDAY - MS_PER_MINUTE, endAt: MONDAY }, 'day')).toHaveLength(1)
    expect(splitByKst({ startAt: MONDAY, endAt: MONDAY }, 'day')).toEqual([])
  })

  it('일요일 밤부터 월요일 새벽까지의 이용과 외출을 양쪽으로 나눈다', () => {
    const startAt = MONDAY - 60 * MS_PER_MINUTE
    const range = { startAt, endAt: MONDAY + 120 * MS_PER_MINUTE }
    const input = { sessionId: 's1', reservation: booking(180, { range }), speaker: null, memberSessions: [] }
    let use = value(checkIn(input, startAt + 30 * SECOND))
    // 자정 앞뒤로 10분씩 외출
    use = value(startOuting(use, MONDAY - 10 * MS_PER_MINUTE))
    use = value(endOuting(use, MONDAY + 10 * MS_PER_MINUTE))
    const { session } = settleUse(use, range.endAt)

    for (const period of ['day', 'week'] as const) {
      const parts = usageByPeriod(session, period, range.endAt)
      expect(parts.map((part) => part.periodStartAt)).toEqual([MONDAY - (period === 'day' ? 1 : 7) * MS_PER_DAY, MONDAY])
      // 앞: 59분 30초 이용, 10분 외출. 뒤: 120분 이용, 10분 외출.
      expect(parts.map((part) => part.netSeatedMinutes)).toEqual([49, 110])
      expect(parts.map((part) => part.chargedMinutes)).toEqual([60, 120])
      expect(session.settlement).toEqual({ netSeatedMinutes: 159, chargedMinutes: 180 })
    }
  })
})

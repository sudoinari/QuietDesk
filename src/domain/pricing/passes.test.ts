import { describe, expect, it } from 'vitest'
import { MS_PER_DAY, MS_PER_MINUTE, type Pass, type PassPurchaseItem, type Result, type SeatId } from '@/contracts'
import {
  EMPTY_WALLET,
  availableMinutes,
  buyPass,
  checkPassUse,
  deductionMinutes,
  isExpired,
  purchasePass,
  settlePass,
  settleReservation,
  type PassUse,
} from './index'

// 테스트용 기준 시각(예시 값).
const NOW = Date.UTC(2026, 11, 28, 0, 0)
const MIN = MS_PER_MINUTE

const product = (productId: string, seatId: SeatId | null = null): PassPurchaseItem => ({
  kind: 'product',
  productId,
  seatId,
})

function value<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error.message)
  return result.value
}

const errorCode = <T>(result: Result<T>) => (result.ok ? null : result.error.code)

const buy = (item: PassPurchaseItem, passId = 'pass-1'): Pass =>
  value(purchasePass({ passId, memberId: 'me', item, now: NOW }))

/** NOW부터 minutes분 동안 A01을 쓰는 예약 */
const booking = (minutes: number, more: Partial<PassUse> = {}): PassUse => ({
  memberId: 'me',
  seatId: 'A01',
  range: { startAt: NOW, endAt: NOW + minutes * MIN },
  heldMinutes: 0,
  ...more,
})

/** 180분을 예약하고 입실한 지 afterMinutes분 뒤에 끝난 이용 */
const usage = (afterMinutes: number) => ({
  reservedRange: { startAt: NOW, endAt: NOW + 180 * MIN },
  checkedInAt: NOW,
  endedAt: NOW + afterMinutes * MIN,
})

describe('구매', () => {
  it('상품의 시간과 유효기간을 가진 이용권을 만든다', () => {
    expect(buy(product('charge-50'))).toMatchObject({
      kind: 'charge',
      grantedMinutes: 3_000,
      remainingMinutes: 3_000,
      purchasedAt: NOW,
      expiresAt: NOW + 180 * MS_PER_DAY,
      seatId: null,
    })
    expect(buy({ kind: 'custom-time', minutes: 90 })).toMatchObject({
      kind: 'time',
      remainingMinutes: 90,
      expiresAt: NOW + 30 * MS_PER_DAY,
    })
  })

  it('사물함, 자리 없는 고정석권, 없는 상품은 이용권이 되지 않는다', () => {
    const tryBuy = (item: PassPurchaseItem) => purchasePass({ passId: 'p', memberId: 'me', item, now: NOW })
    expect(errorCode(tryBuy(product('locker-30')))).toBe('invalid-input')
    expect(errorCode(tryBuy(product('fixed-30')))).toBe('invalid-input')
    expect(errorCode(tryBuy(product('time-500')))).toBe('not-found')
    expect(errorCode(tryBuy({ kind: 'custom-time', minutes: 75 }))).toBe('invalid-input')
  })
})

describe('만료와 잔액', () => {
  const pass = buy(product('period-7'))

  it('만료 직전까지만 유효하고 만료 시각부터 만료다', () => {
    expect(isExpired(pass, pass.expiresAt - 1)).toBe(false)
    expect(isExpired(pass, pass.expiresAt)).toBe(true)
  })

  it('만료 시각에 끝나는 이용은 되고 넘는 이용은 안 된다', () => {
    const endingAt = (endAt: number) => booking(60, { range: { startAt: endAt - 60 * MIN, endAt } })
    expect(checkPassUse(pass, endingAt(pass.expiresAt)).ok).toBe(true)
    expect(errorCode(checkPassUse(pass, endingAt(pass.expiresAt + MIN)))).toBe('pass-not-usable')
  })

  it('다른 예약이 잡아 둔 시간을 뺀 만큼만 쓸 수 있다', () => {
    const fourHours = buy(product('time-4'))
    expect(availableMinutes(fourHours, 120)).toBe(120)
    expect(checkPassUse(fourHours, booking(120, { heldMinutes: 120 })).ok).toBe(true)
    expect(errorCode(checkPassUse(fourHours, booking(150, { heldMinutes: 120 })))).toBe('insufficient-balance')
  })

  it('고정석권은 지정 좌석에서만 쓴다', () => {
    const fixed = buy(product('fixed-30', 'F12'))
    expect(checkPassUse(fixed, booking(60, { seatId: 'F12' })).ok).toBe(true)
    expect(errorCode(checkPassUse(fixed, booking(60, { seatId: 'F11' })))).toBe('pass-not-usable')
  })

  it('남의 이용권과 12시간을 넘는 이용은 거절한다', () => {
    expect(errorCode(checkPassUse(pass, booking(60, { memberId: 'other' })))).toBe('pass-not-usable')
    expect(checkPassUse(pass, booking(750)).ok).toBe(false)
  })
})

describe('차감', () => {
  it('충전권은 흐른 시간만큼, 시간권은 예약한 시간만큼 뺀다', () => {
    // 외출 시간은 입실과 퇴실 사이에 들어 있어 따로 빼지 않는다.
    expect(deductionMinutes('charge', usage(100))).toBe(100)
    expect(deductionMinutes('time', usage(100))).toBe(180)
    expect(deductionMinutes('period', usage(100))).toBe(0)
    expect(deductionMinutes('fixed-seat', usage(100))).toBe(0)
  })

  it('1분 미만은 올리고 예약 종료 뒤의 시간은 빼지 않는다', () => {
    expect(deductionMinutes('charge', { ...usage(0), endedAt: NOW + 1 })).toBe(1)
    expect(deductionMinutes('charge', usage(500))).toBe(180)
  })

  it('남은 시간은 유효기간과 함께 그대로 보관한다', () => {
    const charge = buy(product('charge-50'))
    expect(settlePass(charge, usage(100))).toEqual({ ...charge, remainingMinutes: 2_900 })
    const period = buy(product('period-30'))
    expect(settlePass(period, usage(100))).toBe(period)
  })
})

describe('같은 요청은 한 번만', () => {
  const command = { requestId: 'r1', passId: 'pass-1', memberId: 'me', item: product('charge-50'), now: NOW }
  const first = value(buyPass(EMPTY_WALLET, command))

  it('중복 구매는 처음 결과를 돌려주고 이용권을 늘리지 않는다', () => {
    const again = value(buyPass(first.wallet, { ...command, passId: 'pass-2', now: NOW + MIN }))
    expect(again.pass).toEqual(first.pass)
    expect(again.wallet).toBe(first.wallet)
  })

  it('실패한 요청은 기록하지 않아 고쳐서 다시 보낼 수 있다', () => {
    expect(buyPass(EMPTY_WALLET, { ...command, item: product('none') }).ok).toBe(false)
    expect(buyPass(EMPTY_WALLET, command).ok).toBe(true)
    expect(buyPass(EMPTY_WALLET, { ...command, requestId: '' }).ok).toBe(false)
  })

  it('만료일이 다른 이용권은 합치지 않고 고른 것에서만 한 번 뺀다', () => {
    const two = value(buyPass(first.wallet, { ...command, requestId: 'r2', passId: 'pass-2', now: NOW + MS_PER_DAY }))
    const settle = { reservationId: 'res-1', memberId: 'me', passId: 'pass-2', usage: usage(60) }
    const settled = value(settleReservation(two.wallet, settle))
    expect(settled.wallet.passes.map((item) => item.remainingMinutes)).toEqual([3_000, 2_940])

    const again = value(settleReservation(settled.wallet, { ...settle, usage: usage(180) }))
    expect(again.wallet).toBe(settled.wallet)
    expect(again.pass.remainingMinutes).toBe(2_940)
  })

  it('남의 이용권과 거꾸로 된 시각은 정산하지 않는다', () => {
    const settle = { reservationId: 'res-2', memberId: 'me', passId: 'pass-1', usage: usage(60) }
    expect(errorCode(settleReservation(first.wallet, { ...settle, memberId: 'other' }))).toBe('not-found')
    expect(errorCode(settleReservation(first.wallet, { ...settle, usage: usage(-1) }))).toBe('invalid-input')
  })
})

import {
  SEAT_HOLDING_STATUSES,
  fail,
  ok,
  rangeMinutes,
  rangesOverlap,
  type CurrentUse,
  type ExtensionLimit,
  type MemberId,
  type Minutes,
  type Pass,
  type PassId,
  type Reservation,
  type ReservationId,
  type Result,
  type SeatId,
  type TimeRange,
  type UsageSession,
  type UtcMs,
} from '@/contracts'
import { checkPassUse, heldMinutes, pricingPolicy, settlePass } from '@/domain/pricing'
import { extensionLimit as limitOf, settleSession } from '@/domain/session'
import { patchById, type DemoState } from './state'

// 데모 저장소의 자료를 골라 src/domain의 규칙에 넘긴다. 외출, 정산, 이용권 계산식은 여기에 다시 적지 않는다.

export function isHolding(reservation: Reservation): boolean {
  return SEAT_HOLDING_STATUSES.includes(reservation.status)
}

/** 1~12시간, 30분 단위인지 확인한다. 좌석 요금표와 같은 규칙이다. */
export function checkDuration(range: TimeRange): Result<Minutes> {
  const minutes = rangeMinutes(range)
  const price = pricingPolicy.seatPrice(minutes)
  return price.ok ? ok(minutes) : price
}

/** 다른 이용 때문에 이 회원이 쓸 수 없는 구간. 다른 회원의 고정석 기간도 포함한다. */
export function seatBlocks(
  state: DemoState,
  seatId: SeatId,
  memberId: MemberId,
  exceptReservationId: ReservationId | null,
): readonly TimeRange[] {
  const reserved = state.reservations
    .filter((item) => item.seatId === seatId && isHolding(item) && item.id !== exceptReservationId)
    .map((item) => item.range)
  const fixed = state.passes
    .filter((pass) => pass.kind === 'fixed-seat' && pass.seatId === seatId && pass.memberId !== memberId)
    .map((pass) => ({ startAt: pass.purchasedAt, endAt: pass.expiresAt }))
  return [...reserved, ...fixed]
}

export function isSeatFree(state: DemoState, seatId: SeatId, range: TimeRange, memberId: MemberId): boolean {
  return !seatBlocks(state, seatId, memberId, null).some((block) => rangesOverlap(block, range))
}

/** 새 예약에 이 이용권을 쓸 수 있는지 확인한다. */
export function checkPass(
  state: DemoState,
  passId: PassId,
  memberId: MemberId,
  range: TimeRange,
  seatId: SeatId,
): Result<Pass> {
  const pass = state.passes.find((item) => item.id === passId)
  if (!pass) return fail('pass-not-usable', '사용할 수 없는 이용권이에요.')
  return checkPassUse(pass, { memberId, seatId, range, heldMinutes: heldMinutes(state.reservations, passId) })
}

/** 이 이용의 좌석 요금을 낸 이용권. 모의 결제로 냈으면 null. */
export function fundingPass(state: DemoState, { funding }: Reservation): Pass | null {
  return funding.kind === 'pass' ? (state.passes.find((item) => item.id === funding.passId) ?? null) : null
}

/** 끝난 이용을 저장하면서 예약, 이용권, 스피커를 한꺼번에 정리한다. */
export function saveEnded(draft: DemoState, ended: UsageSession): void {
  if (ended.endedAt === null) return
  const reservation = draft.reservations.find((item) => item.id === ended.reservationId)
  const pass = reservation && fundingPass(draft, reservation)
  if (reservation && pass) {
    const { checkedInAt, endedAt } = ended
    const settled = settlePass(pass, { reservedRange: reservation.range, checkedInAt, endedAt })
    draft.passes = patchById(draft.passes, pass.id, settled)
  }
  draft.sessions = patchById(draft.sessions, ended.id, ended)
  draft.reservations = patchById(draft.reservations, ended.reservationId, { status: 'completed' })
  endSpeakers(draft, ended.reservationId)
}

export function endSpeakers(draft: DemoState, reservationId: ReservationId): void {
  draft.speakers = draft.speakers.map((item) =>
    item.reservationId === reservationId && item.status === 'active' ? { ...item, status: 'ended' } : item,
  )
}

/** 시간이 지나 저절로 끝나야 하는 것을 모두 정리한다. 바뀐 것이 없으면 받은 상태를 그대로 돌려준다. */
export function settleExpired(state: DemoState, now: UtcMs): DemoState {
  const draft: DemoState = { ...state }

  for (const session of state.sessions) {
    const settled = settleSession(session, now)
    if (settled !== session) saveEnded(draft, settled)
  }

  for (const reservation of draft.reservations) {
    if (reservation.status === 'confirmed' && now >= reservation.range.endAt) {
      draft.reservations = patchById(draft.reservations, reservation.id, { status: 'no-show' })
      endSpeakers(draft, reservation.id)
    }
  }

  if (draft.speakers.some((item) => item.status === 'active' && now >= item.range.endAt)) {
    draft.speakers = draft.speakers.map((item) =>
      item.status === 'active' && now >= item.range.endAt ? { ...item, status: 'ended' } : item,
    )
  }
  if (draft.lockers.some((item) => item.status === 'active' && now >= item.range.endAt)) {
    draft.lockers = draft.lockers.map((item) =>
      item.status === 'active' && now >= item.range.endAt ? { ...item, status: 'expired' } : item,
    )
  }

  const changed =
    draft.sessions !== state.sessions ||
    draft.reservations !== state.reservations ||
    draft.speakers !== state.speakers ||
    draft.lockers !== state.lockers
  return changed ? draft : state
}

/** 연장할 수 있는 최대 시간. 이 자리의 다음 이용, 내 다음 예약, 이용권을 모아 규칙에 넘긴다. */
export function extensionLimit(state: DemoState, current: CurrentUse, now: UtcMs): Result<ExtensionLimit> {
  const { reservation } = current
  const { id, memberId, seatId } = reservation
  const mine = state.reservations
    .filter((item) => item.memberId === memberId && isHolding(item) && item.id !== id)
    .map((item) => item.range)
  const pass = fundingPass(state, reservation)
  return limitOf(
    current,
    {
      blocks: [...seatBlocks(state, seatId, memberId, id), ...mine],
      pass,
      heldMinutes: pass ? heldMinutes(state.reservations, pass.id, id) : 0,
    },
    now,
  )
}

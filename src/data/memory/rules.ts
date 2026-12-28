import {
  MAX_USE_MINUTES,
  MIN_USE_MINUTES,
  MS_PER_MINUTE,
  OUTING_MAX_MINUTES,
  SEAT_HOLDING_STATUSES,
  USE_STEP_MINUTES,
  fail,
  ok,
  rangeMinutes,
  rangesOverlap,
  type ExtensionLimit,
  type MemberId,
  type Minutes,
  type Pass,
  type PassId,
  type Reservation,
  type ReservationId,
  type Result,
  type SeatId,
  type SessionEndReason,
  type TimeRange,
  type UsageSession,
  type UsageSettlement,
  type UtcMs,
} from '@/contracts'
import { patchById, type DemoState } from './state'

// 데모 저장소가 요청을 받아들일지 판단하는 규칙. 화면이나 저장 방법은 모른다.

export function isHolding(reservation: Reservation): boolean {
  return SEAT_HOLDING_STATUSES.includes(reservation.status)
}

export function checkDuration(range: TimeRange): Result<Minutes> {
  const minutes = rangeMinutes(range)
  if (!Number.isInteger(minutes) || minutes % USE_STEP_MINUTES !== 0) {
    return fail('invalid-input', '이용 시간은 30분 단위로 골라 주세요.')
  }
  if (minutes < MIN_USE_MINUTES || minutes > MAX_USE_MINUTES) {
    return fail('invalid-input', '이용 시간은 1시간부터 12시간까지예요.')
  }
  return ok(minutes)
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

export function isSeatFree(
  state: DemoState,
  seatId: SeatId,
  range: TimeRange,
  memberId: MemberId,
  exceptReservationId: ReservationId | null = null,
): boolean {
  return !seatBlocks(state, seatId, memberId, exceptReservationId).some((block) => rangesOverlap(block, range))
}

/** 아직 정산하지 않은 예약이 이 이용권에서 잡아 둔 시간. */
function heldMinutes(state: DemoState, passId: PassId): Minutes {
  return state.reservations
    .filter((item) => isHolding(item) && item.funding.kind === 'pass' && item.funding.passId === passId)
    .reduce((sum, item) => sum + rangeMinutes(item.range), 0)
}

/** 새 예약에 이 이용권을 쓸 수 있는지 확인한다. */
export function checkPass(
  state: DemoState,
  passId: PassId,
  memberId: MemberId,
  range: TimeRange,
  seatId: SeatId | null,
): Result<Pass> {
  const pass = state.passes.find((item) => item.id === passId && item.memberId === memberId)
  if (!pass) return fail('pass-not-usable', '사용할 수 없는 이용권이에요.')
  if (range.endAt > pass.expiresAt) {
    return fail('pass-not-usable', '이용이 끝나기 전에 만료되는 이용권이에요.')
  }
  if (pass.kind === 'fixed-seat' && seatId !== null && pass.seatId !== seatId) {
    return fail('pass-not-usable', `고정석권은 ${pass.seatId} 자리에서만 쓸 수 있어요.`)
  }
  if (pass.remainingMinutes !== null && pass.remainingMinutes - heldMinutes(state, passId) < rangeMinutes(range)) {
    return fail('insufficient-balance', '이용권에 남은 시간이 부족해요.')
  }
  return ok(pass)
}

/** 외출 복귀 마감: 외출 시작 + 60분과 이용 종료 중 이른 시각. */
export function outingDueAt(startedAt: UtcMs, endsAt: UtcMs): UtcMs {
  return Math.min(startedAt + OUTING_MAX_MINUTES * MS_PER_MINUTE, endsAt)
}

function settlementOf(session: UsageSession, endedAt: UtcMs): UsageSettlement {
  const usedMs = endedAt - session.checkedInAt
  const awayMs = session.outings.reduce(
    // 돌아오지 않은 외출은 이용이 끝난 시각까지 외출로 본다.
    (sum, outing) => sum + (Math.min(outing.returnedAt ?? endedAt, endedAt) - outing.startedAt),
    0,
  )
  return {
    netSeatedMinutes: Math.floor((usedMs - awayMs) / MS_PER_MINUTE),
    chargedMinutes: Math.ceil(usedMs / MS_PER_MINUTE),
  }
}

/** 이용을 끝내고 예약, 이용권, 스피커를 한꺼번에 정리한다. 이미 끝난 이용은 건드리지 않는다. */
export function endSession(draft: DemoState, session: UsageSession, endedAt: UtcMs, reason: SessionEndReason): void {
  if (session.endedAt !== null) return
  const settlement = settlementOf(session, endedAt)
  const reservation = draft.reservations.find((item) => item.id === session.reservationId)

  if (reservation && reservation.funding.kind === 'pass') {
    const { passId } = reservation.funding
    const pass = draft.passes.find((item) => item.id === passId)
    if (pass && pass.remainingMinutes !== null) {
      // 충전권은 쓴 만큼, 시간권은 예약한 시간 전체를 차감한다.
      const used = pass.kind === 'charge' ? settlement.chargedMinutes : rangeMinutes(reservation.range)
      draft.passes = patchById(draft.passes, pass.id, {
        remainingMinutes: Math.max(0, pass.remainingMinutes - used),
      })
    }
  }

  draft.sessions = patchById(draft.sessions, session.id, {
    state: reason === 'checkout' ? 'checked-out' : 'expired',
    endedAt,
    endReason: reason,
    settlement,
  })
  draft.reservations = patchById(draft.reservations, session.reservationId, { status: 'completed' })
  endSpeakers(draft, session.reservationId)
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
    if (session.endedAt !== null) continue
    const openOuting = session.outings.find((outing) => outing.returnedAt === null)
    // 외출 초과와 이용 종료 가운데 이른 쪽으로 한 번만 끝낸다.
    if (openOuting && openOuting.returnDueAt < session.endsAt && now >= openOuting.returnDueAt) {
      endSession(draft, session, openOuting.returnDueAt, 'outing-overdue')
    } else if (now >= session.endsAt) {
      endSession(draft, session, session.endsAt, 'time-over')
    }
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

/** 연장할 수 있는 최대 시간을 구한다. 여러 제한 가운데 가장 이른 것이 이유가 된다. */
export function extensionLimit(state: DemoState, reservation: Reservation): ExtensionLimit {
  const { startAt, endAt } = reservation.range
  const limits: { endAt: UtcMs; by: ExtensionLimit['limitedBy'] }[] = [
    { endAt: startAt + MAX_USE_MINUTES * MS_PER_MINUTE, by: 'max-use' },
  ]

  // 이 자리의 다음 이용과 내 다음 예약을 넘을 수 없다.
  const mine = state.reservations
    .filter((item) => item.memberId === reservation.memberId && isHolding(item) && item.id !== reservation.id)
    .map((item) => item.range)
  for (const block of [...seatBlocks(state, reservation.seatId, reservation.memberId, reservation.id), ...mine]) {
    if (block.endAt > endAt) limits.push({ endAt: Math.max(block.startAt, endAt), by: 'next-reservation' })
  }

  if (reservation.funding.kind === 'pass') {
    const { passId } = reservation.funding
    const pass = state.passes.find((item) => item.id === passId)
    if (pass) {
      limits.push({ endAt: pass.expiresAt, by: 'pass-expiry' })
      if (pass.remainingMinutes !== null) {
        const spare = Math.max(0, pass.remainingMinutes - heldMinutes(state, passId))
        limits.push({ endAt: endAt + spare * MS_PER_MINUTE, by: 'pass-balance' })
      }
    }
  }

  const tightest = limits.reduce((a, b) => (b.endAt < a.endAt ? b : a))
  const steps = Math.floor((tightest.endAt - endAt) / (USE_STEP_MINUTES * MS_PER_MINUTE))
  return { maxAddMinutes: Math.max(0, steps) * USE_STEP_MINUTES, limitedBy: tightest.by }
}

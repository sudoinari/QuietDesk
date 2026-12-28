import {
  fail,
  isSeatId,
  ok,
  rangesOverlap,
  type AppError,
  type CurrentUse,
  type Pass,
  type Result,
  type SeatId,
  type TimeRange,
  type UtcMs,
} from '@/contracts'
import { requireActive, settleUse } from './lifecycle'

// 좌석 이동은 세 단계다: 옮길 수 있는지 확인(planMove) → 새 좌석 확보(저장소) → 확정(finishMove).
// 확보하지 못하면 기존 좌석을 놓지 않으므로 앉을 자리가 없어지는 일이 없다.

/** 새 좌석을 잡아 둘 구간. */
export interface SeatHold {
  readonly seatId: SeatId
  readonly range: TimeRange
}

/** 옮길 수 있는 상태인지 보고, 지금부터 이용 종료까지 새 좌석을 잡으라는 요청을 만든다. */
export function planMove(
  current: CurrentUse,
  toSeatId: string,
  pass: Pass | null,
  now: UtcMs,
): Result<SeatHold> {
  const active = requireActive(current, now)
  if (!active.ok) return active
  const { session, reservation } = current
  if (!isSeatId(toSeatId)) return fail('invalid-input', '없는 좌석이에요.')
  if (session.state !== 'in-use') return fail('invalid-state', '외출에서 돌아온 뒤 옮길 수 있어요.')
  if (toSeatId === session.seatId) return fail('invalid-input', '지금 앉은 자리예요.')
  if (reservation.funding.kind === 'pass') {
    if (reservation.funding.passId !== pass?.id) {
      return fail('pass-not-usable', '예약에 쓴 이용권을 확인할 수 없어요.')
    }
    if (pass.kind === 'fixed-seat') return fail('pass-not-usable', '고정석권은 지정한 자리에서만 쓸 수 있어요.')
  }
  return ok({ seatId: toSeatId, range: { startAt: now, endAt: session.endsAt } })
}

/** 새 좌석의 다른 예약과 겹치지 않을 때만 확보한다. 서버 모드에서는 DB의 겹침 방지 제약이 이 일을 한다. */
export function holdSeat(hold: SeatHold, blocks: readonly TimeRange[]): Result<SeatHold> {
  return blocks.some((block) => rangesOverlap(block, hold.range))
    ? fail('seat-taken', '남은 시간 동안 비어 있지 않은 자리예요. 지금 자리는 그대로예요.')
    : ok(hold)
}

export interface MoveOutcome {
  readonly current: CurrentUse
  /** 이제 비워야 할 좌석. 성공하면 기존 좌석, 확보한 뒤 실패하면 새 좌석, 비울 것이 없으면 null. */
  readonly releaseSeatId: SeatId | null
  /** null이면 이동에 성공했다. */
  readonly error: AppError | null
}

/**
 * 확보 결과를 받아 이동을 끝낸다.
 * 좌석만 바꾸고 종료 시각, 이용권, 스피커 대여는 그대로 둔다. 추가 결제도 없다.
 */
export function finishMove(current: CurrentUse, held: Result<SeatHold>, now: UtcMs): MoveOutcome {
  const latest = settleUse(current, now)
  if (!held.ok) return { current: latest, releaseSeatId: null, error: held.error }

  const { seatId: toSeatId, range } = held.value
  const { session, reservation } = latest
  // 이미 앉아 있는 자리는 실패해도 비우면 안 된다.
  const giveUp = (error: AppError): MoveOutcome => ({
    current: latest,
    releaseSeatId: toSeatId === session.seatId ? null : toSeatId,
    error,
  })

  // 좌석을 잡는 사이에 만료, 퇴실, 외출이 있었을 수 있어 다시 확인한다.
  const active = requireActive(latest, now)
  if (!active.ok) return giveUp(active.error)
  if (session.state !== 'in-use') {
    return giveUp({ code: 'invalid-state', message: '외출에서 돌아온 뒤 옮길 수 있어요.' })
  }
  if (toSeatId === session.seatId) return giveUp({ code: 'invalid-input', message: '지금 앉은 자리예요.' })
  // 그 사이 연장해서 확보한 구간이 모자라면 처음부터 다시 잡아야 한다.
  if (range.startAt > now || range.endAt < session.endsAt) {
    return giveUp({ code: 'invalid-state', message: '이용 시간이 바뀌었어요. 자리를 다시 골라 주세요.' })
  }

  const move = { fromSeatId: session.seatId, toSeatId, movedAt: now }
  return {
    current: {
      ...latest,
      session: { ...session, seatId: toSeatId, moves: [...session.moves, move] },
      reservation: { ...reservation, seatId: toSeatId },
    },
    releaseSeatId: session.seatId,
    error: null,
  }
}

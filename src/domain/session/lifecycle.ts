import {
  MS_PER_MINUTE,
  OUTING_MAX_MINUTES,
  OUTING_WARN_MINUTES,
  fail,
  ok,
  type CurrentUse,
  type Reservation,
  type Result,
  type SessionEndReason,
  type SessionId,
  type SpeakerRental,
  type UsageSession,
  type UtcMs,
} from '@/contracts'
import { closeSession, openOuting, settleSession } from './usage'

// 입실 → 외출 ⇄ 복귀 → 퇴실의 상태 전이.
// 모든 함수는 받은 값을 고치지 않고 새 값을 돌려준다. 실패하면 부르는 쪽의 값은 그대로다.

const ENDED_MESSAGE: Readonly<Record<SessionEndReason, string>> = {
  checkout: '이미 퇴실했어요.',
  'time-over': '이용 시간이 끝났어요.',
  'outing-overdue': '복귀 마감이 지나 이용이 끝났어요.',
}

/** 끝난 이용에 맞춰 예약과 스피커도 함께 끝낸다. */
function withSession(current: CurrentUse, session: UsageSession): CurrentUse {
  if (session === current.session) return current
  if (session.endedAt === null) return { ...current, session }
  return {
    session,
    reservation: { ...current.reservation, status: 'completed' },
    speaker: current.speaker && { ...current.speaker, status: 'ended' },
  }
}

/**
 * 만료와 외출 초과를 반영한다. 바뀐 것이 없으면 같은 객체를 돌려준다.
 * 저장소는 다른 동작을 하기 전에 이 결과를 먼저 저장한다.
 */
export function settleUse(current: CurrentUse, now: UtcMs): CurrentUse {
  return withSession(current, settleSession(current.session, now))
}

/** 아직 끝나지 않은 이용인지 확인한다. 외출, 연장, 이동이 모두 먼저 부른다. */
export function requireActive(current: CurrentUse, now: UtcMs): Result<CurrentUse> {
  const { session } = settleUse(current, now)
  if (session.endReason !== null) return fail('invalid-state', ENDED_MESSAGE[session.endReason])

  // 기기 시계가 뒤로 가면 외출 시간이 음수가 될 수 있으므로 거절한다.
  const lastEventAt = Math.max(
    session.checkedInAt,
    ...session.outings.map((outing) => outing.returnedAt ?? outing.startedAt),
    ...session.moves.map((move) => move.movedAt),
  )
  if (now < lastEventAt) return fail('invalid-state', '현재 시각이 앞선 기록보다 빨라요. 시계를 확인해 주세요.')
  return ok(current)
}

// ---- 입실 ----

export interface CheckInInput {
  /** 새 이용 번호. 부르는 쪽이 겹치지 않게 만든다. */
  readonly sessionId: SessionId
  readonly reservation: Reservation
  readonly speaker: SpeakerRental | null
  /** 이 회원의 다른 이용 기록. 중복 입실을 막는 데 쓴다. */
  readonly memberSessions: readonly UsageSession[]
}

export function checkIn(input: CheckInInput, now: UtcMs): Result<CurrentUse> {
  const { sessionId, reservation, speaker, memberSessions } = input
  const { startAt, endAt } = reservation.range

  const alreadyUsed = memberSessions.some((session) => session.reservationId === reservation.id)
  if (reservation.status !== 'confirmed' || alreadyUsed) {
    return fail('invalid-state', '이미 입실했거나 끝난 예약이에요.')
  }
  // 시간이 다 된 이전 이용은 끝난 것으로 보고, 정말 이용 중인 것만 막는다.
  if (memberSessions.some((session) => settleSession(session, now).endedAt === null)) {
    return fail('invalid-state', '이미 이용 중인 좌석이 있어요.')
  }
  if (now < startAt) return fail('invalid-state', '예약 시작 시각부터 입실할 수 있어요.')
  if (now >= endAt) return fail('invalid-state', '이용 시간이 지난 예약이에요.')

  const session: UsageSession = {
    id: sessionId,
    reservationId: reservation.id,
    memberId: reservation.memberId,
    seatId: reservation.seatId,
    state: 'in-use',
    checkedInAt: now,
    // 늦게 입실해도 종료 시각은 예약 그대로다. 그래서 다음 예약을 침범하지 않는다.
    endsAt: endAt,
    outings: [],
    moves: [],
    endedAt: null,
    endReason: null,
    settlement: null,
  }
  return ok({ session, reservation: { ...reservation, status: 'in-use' }, speaker })
}

// ---- 외출과 복귀 ----

/** 복귀 마감: 외출 시작 + 60분과 이용 종료 중 이른 시각. */
export function outingDueAt(startedAt: UtcMs, endsAt: UtcMs): UtcMs {
  return Math.min(startedAt + OUTING_MAX_MINUTES * MS_PER_MINUTE, endsAt)
}

export function startOuting(current: CurrentUse, now: UtcMs): Result<CurrentUse> {
  const active = requireActive(current, now)
  if (!active.ok) return active
  const { session } = current
  if (session.state !== 'in-use') return fail('invalid-state', '이미 외출 중이에요.')

  const outing = { startedAt: now, returnDueAt: outingDueAt(now, session.endsAt), returnedAt: null }
  return ok({ ...current, session: { ...session, state: 'away', outings: [...session.outings, outing] } })
}

/** 복귀 마감 시각이 되는 순간부터는 돌아올 수 없다(끝 제외). */
export function endOuting(current: CurrentUse, now: UtcMs): Result<CurrentUse> {
  const active = requireActive(current, now)
  if (!active.ok) return active
  const { session } = current
  if (session.state !== 'away') return fail('invalid-state', '외출 중이 아니에요.')

  const outings = session.outings.map((outing) => (outing.returnedAt === null ? { ...outing, returnedAt: now } : outing))
  return ok({ ...current, session: { ...session, state: 'in-use', outings } })
}

export interface OutingStatus {
  readonly returnDueAt: UtcMs
  /** 마감이 60분보다 먼저 오면 'use-end'다. 외출을 시작할 때 화면이 바로 알려 준다. */
  readonly limitedBy: 'max-outing' | 'use-end'
  /** 50분 알림 시각. 그 전에 마감이 오면 알릴 수 없으므로 null이다. */
  readonly warnAt: UtcMs | null
  readonly shouldWarn: boolean
  readonly remainingMs: number
}

/** 외출 중일 때 화면에 보여 줄 마감과 알림. 외출 중이 아니거나 이미 끝났으면 null. */
export function outingStatus(session: UsageSession, now: UtcMs): OutingStatus | null {
  const outing = openOuting(session)
  if (!outing || settleSession(session, now).endedAt !== null) return null

  const { startedAt, returnDueAt } = outing
  const fiftyMinutesAt = startedAt + OUTING_WARN_MINUTES * MS_PER_MINUTE
  const warnAt = fiftyMinutesAt < returnDueAt ? fiftyMinutesAt : null
  return {
    returnDueAt,
    limitedBy: returnDueAt < startedAt + OUTING_MAX_MINUTES * MS_PER_MINUTE ? 'use-end' : 'max-outing',
    warnAt,
    shouldWarn: warnAt !== null && now >= warnAt,
    remainingMs: returnDueAt - now,
  }
}

// ---- 퇴실 ----

/**
 * 직접 퇴실. 만료나 외출 초과가 먼저였으면 그 시각과 이유로 끝난다.
 * 이미 끝난 이용에 다시 불러도 처음 정산이 그대로 남는다.
 */
export function checkOut(current: CurrentUse, now: UtcMs): Result<CurrentUse> {
  const settled = settleUse(current, now)
  if (settled.session.endedAt !== null) return ok(settled)
  const active = requireActive(settled, now)
  if (!active.ok) return active
  return ok(withSession(settled, closeSession(settled.session, now, 'checkout')))
}

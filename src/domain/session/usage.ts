import {
  MS_PER_MINUTE,
  type OutingInterval,
  type SessionEndReason,
  type UsageSession,
  type UsageSettlement,
  type UsageState,
  type UtcMs,
} from '@/contracts'

// 이용 하나를 언제 끝내고 몇 분으로 계산할지 정한다.

/** 아직 돌아오지 않은 외출. 없으면 null. */
export function openOuting(session: UsageSession): OutingInterval | null {
  return session.outings.find((outing) => outing.returnedAt === null) ?? null
}

/**
 * 입실부터 until까지의 순착석 시간과 차감 시간.
 * 순착석은 외출을 빼고 1분 미만을 버린다. 차감은 외출을 포함하고 1분 미만을 올린다.
 */
export function measureUsage(session: UsageSession, until: UtcMs): UsageSettlement {
  const usedMs = Math.max(0, until - session.checkedInAt)
  let awayMs = 0
  for (const outing of session.outings) {
    // 돌아오지 않은 외출은 until까지 계속 외출한 것으로 본다.
    const awayUntil = Math.min(outing.returnedAt ?? until, until)
    awayMs += Math.max(0, awayUntil - outing.startedAt)
  }
  return {
    netSeatedMinutes: Math.floor((usedMs - awayMs) / MS_PER_MINUTE),
    chargedMinutes: Math.ceil(usedMs / MS_PER_MINUTE),
  }
}

/** 이용을 끝내고 정산을 붙인다. 이미 끝난 이용은 그대로 돌려주므로 정산은 한 번뿐이다. */
export function closeSession(session: UsageSession, endedAt: UtcMs, endReason: SessionEndReason): UsageSession {
  if (session.endedAt !== null) return session
  return {
    ...session,
    state: endReason === 'checkout' ? 'checked-out' : 'expired',
    endedAt,
    endReason,
    settlement: measureUsage(session, endedAt),
  }
}

/**
 * 시간이 지나 저절로 끝났어야 하는 이용을 끝낸다. 끝날 때가 아니면 받은 값을 그대로 돌려준다.
 * 늦게 확인해도 끝난 시각은 now가 아니라 외출 복귀 마감과 이용 종료 중 이른 시각이다.
 */
export function settleSession(session: UsageSession, now: UtcMs): UsageSession {
  if (session.endedAt !== null) return session
  const outing = openOuting(session)
  if (outing && outing.returnDueAt < session.endsAt) {
    return now >= outing.returnDueAt ? closeSession(session, outing.returnDueAt, 'outing-overdue') : session
  }
  return now >= session.endsAt ? closeSession(session, session.endsAt, 'time-over') : session
}

/** now 시점의 상태. 이용 기록이 없으면 입실 전이다. */
export function usageStateAt(session: UsageSession | null, now: UtcMs): UsageState {
  return session ? settleSession(session, now).state : 'before-check-in'
}

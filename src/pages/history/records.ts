import {
  MS_PER_DAY,
  MS_PER_MINUTE,
  type Minutes,
  type Reservation,
  type SeatId,
  type SessionEndReason,
  type UsageSession,
  type UtcMs,
} from '@/contracts'
import { measureUsage, settleSession, usageByPeriod } from '@/domain/session'

// 예약과 이용 기록을 내역 한 줄로 합치고, 검색하고, 기간별 순착석을 더한다.

export type RecordStatus = 'in-use' | 'completed' | 'cancelled' | 'no-show'

export const STATUS_LABEL: Readonly<Record<RecordStatus, string>> = {
  'in-use': '이용 중',
  completed: '이용 완료',
  cancelled: '취소',
  'no-show': '미입실',
}

export interface UsageRecord {
  readonly id: string
  readonly seatId: SeatId
  /** 입실한 기록이 있으면 실제 시각, 없으면 예약 시각이다. */
  readonly startAt: UtcMs
  readonly endAt: UtcMs
  readonly status: RecordStatus
  /** 입실하지 않았으면 null. */
  readonly netSeatedMinutes: Minutes | null
  readonly endReason: SessionEndReason | null
}

/** 최근 것부터. 아직 입실하지 않은 예약은 내 좌석에서 보여 주므로 넣지 않는다. */
export function buildRecords(
  reservations: readonly Reservation[],
  sessions: readonly UsageSession[],
  now: UtcMs,
): readonly UsageRecord[] {
  const records: UsageRecord[] = []
  for (const reservation of reservations) {
    const found = sessions.find((item) => item.reservationId === reservation.id)
    const { id } = reservation

    if (reservation.status === 'cancelled' || reservation.status === 'no-show') {
      const { seatId, range, status } = reservation
      records.push({ id, seatId, ...range, status, netSeatedMinutes: null, endReason: null })
    } else if (found) {
      // 화면을 열어 둔 사이 시간이 끝난 이용은 끝난 것으로 보여 준다.
      const session = settleSession(found, now)
      records.push({
        id,
        seatId: session.seatId,
        startAt: session.checkedInAt,
        endAt: session.endedAt ?? session.endsAt,
        status: session.endedAt === null ? 'in-use' : 'completed',
        netSeatedMinutes: (session.settlement ?? measureUsage(session, session.endedAt ?? now)).netSeatedMinutes,
        endReason: session.endReason,
      })
    }
  }
  return records.toSorted((a, b) => b.startAt - a.startAt)
}

export interface RecordFilter {
  /** 'YYYY-MM-DD'. 빈 글자면 제한이 없다. */
  readonly from: string
  readonly to: string
  readonly status: RecordStatus | 'all'
}

/** 날짜 글자를 한국 시간 자정으로 바꾼다. */
function kstMidnight(date: string): UtcMs {
  return Date.parse(`${date}T00:00:00+09:00`)
}

/** 고른 날짜에 조금이라도 걸친 이용을 남긴다. */
export function filterRecords(records: readonly UsageRecord[], filter: RecordFilter): readonly UsageRecord[] {
  const from = filter.from ? kstMidnight(filter.from) : -Infinity
  const until = filter.to ? kstMidnight(filter.to) + MS_PER_DAY : Infinity
  return records.filter(
    (record) =>
      record.startAt < until && record.endAt > from && (filter.status === 'all' || record.status === filter.status),
  )
}

export type StatsUnit = 'day' | 'week' | 'month'

export interface StatRow {
  /** 그 날, 그 주 월요일, 그 달 1일의 한국 시간 자정. */
  readonly startAt: UtcMs
  readonly netSeatedMinutes: Minutes
}

const KST_OFFSET_MS = 9 * 60 * MS_PER_MINUTE

/** at이 들어 있는 달의 1일 자정(한국 시간). */
function kstMonthStart(at: UtcMs): UtcMs {
  const kst = new Date(at + KST_OFFSET_MS)
  return Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), 1) - KST_OFFSET_MS
}

/** 취소와 미입실을 뺀 순착석 합계. 자정을 넘긴 이용은 날짜별로 나눠 더한다. 최근 것부터. */
export function netSeatedStats(
  reservations: readonly Reservation[],
  sessions: readonly UsageSession[],
  unit: StatsUnit,
  now: UtcMs,
): readonly StatRow[] {
  const excluded = new Set(
    reservations.filter((item) => item.status === 'cancelled' || item.status === 'no-show').map((item) => item.id),
  )
  const totals = new Map<UtcMs, Minutes>()
  for (const session of sessions) {
    if (excluded.has(session.reservationId)) continue
    for (const slice of usageByPeriod(session, unit === 'week' ? 'week' : 'day', now)) {
      const key = unit === 'month' ? kstMonthStart(slice.periodStartAt) : slice.periodStartAt
      totals.set(key, (totals.get(key) ?? 0) + slice.netSeatedMinutes)
    }
  }
  return Array.from(totals, ([startAt, netSeatedMinutes]) => ({ startAt, netSeatedMinutes }))
    .filter((row) => row.netSeatedMinutes > 0)
    .toSorted((a, b) => b.startAt - a.startAt)
}

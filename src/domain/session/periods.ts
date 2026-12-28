import {
  MS_PER_DAY,
  MS_PER_MINUTE,
  type TimeRange,
  type UsageSession,
  type UsageSettlement,
  type UtcMs,
} from '@/contracts'
import { measureUsage, settleSession } from './usage'

// 이용 시간을 한국 시간의 날짜와 주(월요일 시작)로 나눈다.

export type Period = 'day' | 'week'

/** 한국 시간은 UTC보다 9시간 빠르고 서머타임이 없다. */
const KST_OFFSET_MS = 9 * 60 * MS_PER_MINUTE
const PERIOD_DAYS: Readonly<Record<Period, number>> = { day: 1, week: 7 }

/** at이 들어 있는 날의 자정, 또는 그 주 월요일 자정(한국 시간). */
export function kstPeriodStart(at: UtcMs, period: Period): UtcMs {
  const dayNumber = Math.floor((at + KST_OFFSET_MS) / MS_PER_DAY)
  // 1970-01-01은 목요일이라 3을 더하면 월요일이 0이 된다.
  const daysBack = period === 'week' ? (dayNumber + 3) % 7 : 0
  return (dayNumber - daysBack) * MS_PER_DAY - KST_OFFSET_MS
}

export interface PeriodSlice {
  /** 날짜나 주를 구별하는 값. 여러 이용을 합칠 때 이 값이 같은 것끼리 더한다. */
  readonly periodStartAt: UtcMs
  readonly range: TimeRange
}

/** 구간을 경계에서 자른다. 경계 시각은 새 날짜(새 주)에 들어간다. */
export function splitByKst(range: TimeRange, period: Period): readonly PeriodSlice[] {
  const slices: PeriodSlice[] = []
  let startAt = range.startAt
  while (startAt < range.endAt) {
    const periodStartAt = kstPeriodStart(startAt, period)
    const endAt = Math.min(range.endAt, periodStartAt + PERIOD_DAYS[period] * MS_PER_DAY)
    slices.push({ periodStartAt, range: { startAt, endAt } })
    startAt = endAt
  }
  return slices
}

export interface PeriodUsage extends PeriodSlice, UsageSettlement {}

/**
 * 이용 하나를 날짜나 주별 순착석, 차감 시간으로 나눈다.
 * 조각마다 따로 반올림하면 합이 어긋나므로, 경계까지의 누적값끼리 빼서 합이 정산과 같게 한다.
 */
export function usageByPeriod(session: UsageSession, period: Period, now: UtcMs): readonly PeriodUsage[] {
  const settled = settleSession(session, now)
  const whole = { startAt: settled.checkedInAt, endAt: settled.endedAt ?? now }
  let before: UsageSettlement = { netSeatedMinutes: 0, chargedMinutes: 0 }

  return splitByKst(whole, period).map((slice) => {
    const total = measureUsage(settled, slice.range.endAt)
    const usage = {
      ...slice,
      netSeatedMinutes: total.netSeatedMinutes - before.netSeatedMinutes,
      chargedMinutes: total.chargedMinutes - before.chargedMinutes,
    }
    before = total
    return usage
  })
}

import {
  SEATS,
  SEAT_ZONE_LABEL,
  type ExtensionLimit,
  type Minutes,
  type Pass,
  type SeatId,
  type SessionEndReason,
  type TimeRange,
  type UtcMs,
} from '@/contracts'
import { deductionMinutes } from '@/domain/pricing'
import { formatKstDate, formatKstTime } from '@/lib/format'

// 화면에 쓰는 글자와 간단한 계산.

export const END_REASON_LABEL: Readonly<Record<SessionEndReason, string>> = {
  checkout: '직접 퇴실',
  'time-over': '이용 시간 종료',
  'outing-overdue': '복귀 마감 초과로 자동 퇴실',
}

export const LIMIT_LABEL: Readonly<Record<ExtensionLimit['limitedBy'], string>> = {
  'max-use': '전체 이용은 12시간까지예요',
  'next-reservation': '다음 예약이 있어요',
  'pass-expiry': '이용권 만료 시각까지예요',
  'pass-balance': '이용권 남은 시간까지예요',
}

export function zoneLabel(seatId: SeatId): string {
  const seat = SEATS.find((item) => item.id === seatId)
  return seat ? SEAT_ZONE_LABEL[seat.zone] : ''
}

/** 남은 시간을 02:05:09처럼 쓴다. 1초 미만은 올려서 끝나기 전에 0이 보이지 않게 한다. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const parts = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
  return parts.map((part) => String(part).padStart(2, '0')).join(':')
}

/** 예: 12월 28일 (월) 10:00 – 13:30. 날짜가 바뀌면 끝 날짜도 쓴다. */
export function formatRange({ startAt, endAt }: TimeRange): string {
  const startDate = formatKstDate(startAt)
  const endDate = formatKstDate(endAt)
  const end = startDate === endDate ? formatKstTime(endAt) : `${endDate} ${formatKstTime(endAt)}`
  return `${startDate} ${formatKstTime(startAt)} – ${end}`
}

/** 이 시각에 이용이 끝난다면 이용권에 남는 시간. 기간으로 쓰는 이용권은 null. */
export function balanceAfter(pass: Pass, reservedRange: TimeRange, checkedInAt: UtcMs, endedAt: UtcMs): Minutes | null {
  if (pass.remainingMinutes === null) return null
  const used = deductionMinutes(pass.kind, { reservedRange, checkedInAt, endedAt })
  return Math.max(0, pass.remainingMinutes - used)
}

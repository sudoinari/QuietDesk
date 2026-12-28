import type { Minutes, UtcMs, Won } from '@/contracts'
import { isFree } from '@/domain/pricing'

// 저장은 UTC, 표시는 한국 시간. 화면에 시각을 쓸 때는 항상 이 함수들을 쓴다.
const KST = 'Asia/Seoul'

const timeFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: KST,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: KST,
  month: 'long',
  day: 'numeric',
  weekday: 'short',
})

/** 예: 09:30 */
export function formatKstTime(at: UtcMs): string {
  return timeFormat.format(at)
}

/** 예: 12월 28일 (월) */
export function formatKstDate(at: UtcMs): string {
  return dateFormat.format(at)
}

/** 예: 12,000원 */
export function formatWon(won: Won): string {
  if (won === 0 && isFree()) return '무료'
  return `${won.toLocaleString('ko-KR')}원`
}

/** 예: 2시간 30분 */
export function formatMinutes(minutes: Minutes): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest}분`
  return rest === 0 ? `${hours}시간` : `${hours}시간 ${rest}분`
}

// 예약 화면이 쓰는 계산. 화면을 그리지 않고 받은 값만으로 답을 낸다.
import {
  MAX_USE_MINUTES,
  MIN_USE_MINUTES,
  MS_PER_DAY,
  MS_PER_MINUTE,
  SEAT_HOLDING_STATUSES,
  USE_STEP_MINUTES,
  rangeMinutes,
  type Minutes,
  type PassId,
  type Reservation,
  type SeatId,
  type SeatOccupancy,
  type SeatOccupancyState,
  type UtcMs,
} from '@/contracts'
import { formatKstDate, formatKstTime } from '@/lib/format'

const SLOT_MS = USE_STEP_MINUTES * MS_PER_MINUTE

/** '지금 바로' 예약의 시작 시각. 초를 버려 종료 시각이 깔끔하게 보이게 한다. */
export function floorToMinute(at: UtcMs): UtcMs {
  return Math.floor(at / MS_PER_MINUTE) * MS_PER_MINUTE
}

/** 지금 뒤의 30분 단위 시작 시각들. 기본은 48시간 치다(예시 값). */
export function startSlots(now: UtcMs, count = 96): UtcMs[] {
  const first = (Math.floor(now / SLOT_MS) + 1) * SLOT_MS
  return Array.from({ length: count }, (_, index) => first + index * SLOT_MS)
}

/** 예: 오늘 14:30, 내일 09:00 */
export function startLabel(at: UtcMs, now: UtcMs): string {
  const date = formatKstDate(at)
  const day = date === formatKstDate(now) ? '오늘' : date === formatKstDate(now + MS_PER_DAY) ? '내일' : date
  return `${day} ${formatKstTime(at)}`
}

/** 입력칸의 글자(시간)를 분으로 바꾼다. 1~12시간, 30분 단위가 아니면 null. */
export function parseHours(text: string): Minutes | null {
  const minutes = Number(text) * 60
  const valid =
    text.trim() !== '' &&
    Number.isInteger(minutes) &&
    minutes % USE_STEP_MINUTES === 0 &&
    minutes >= MIN_USE_MINUTES &&
    minutes <= MAX_USE_MINUTES
  return valid ? minutes : null
}

/** ± 버튼. 잘못 적은 값에서 눌러도 1~12시간 안으로 돌아온다. */
export function stepHours(text: string, direction: 1 | -1): string {
  const typed = Number(text) * 60
  const base = Number.isFinite(typed) && text.trim() !== '' ? typed : MIN_USE_MINUTES
  // 30분 단위가 아닌 값은 누른 방향의 가장 가까운 칸으로 옮긴다.
  const steps = base / USE_STEP_MINUTES
  const next = (direction === 1 ? Math.floor(steps) + 1 : Math.ceil(steps) - 1) * USE_STEP_MINUTES
  return String(Math.min(MAX_USE_MINUTES, Math.max(MIN_USE_MINUTES, next)) / 60)
}

// 한 자리에 상태가 여러 개면 앞에 있는 것을 보여 준다.
const PRIORITY: readonly SeatOccupancyState[] = ['in-use', 'away', 'fixed', 'reserved']

/** 좌석별로 막힌 상태. 목록에 없는 자리는 빈자리다. 내 고정석은 나에게는 막힌 자리가 아니다. */
export function seatStates(
  rows: readonly SeatOccupancy[],
  ownFixed: ReadonlySet<SeatId>,
): ReadonlyMap<SeatId, SeatOccupancyState> {
  const states = new Map<SeatId, SeatOccupancyState>()
  for (const row of rows) {
    if (row.state === 'fixed' && ownFixed.has(row.seatId)) continue
    const known = states.get(row.seatId)
    if (!known || PRIORITY.indexOf(row.state) < PRIORITY.indexOf(known)) states.set(row.seatId, row.state)
  }
  return states
}

/** 아직 끝나지 않은 내 예약이 이 이용권에서 잡아 둔 시간. */
export function heldMinutes(reservations: readonly Reservation[], passId: PassId): Minutes {
  return reservations
    .filter(
      (item) =>
        SEAT_HOLDING_STATUSES.includes(item.status) && item.funding.kind === 'pass' && item.funding.passId === passId,
    )
    .reduce((sum, item) => sum + rangeMinutes(item.range), 0)
}

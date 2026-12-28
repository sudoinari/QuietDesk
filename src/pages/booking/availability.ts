// 예약 화면이 쓰는 계산. 화면을 그리지 않고 받은 값만으로 답을 낸다.
import {
  MAX_USE_MINUTES,
  MIN_USE_MINUTES,
  MS_PER_DAY,
  MS_PER_MINUTE,
  USE_STEP_MINUTES,
  isSeatId,
  type Minutes,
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

/**
 * 소음 지도의 추천이나 홈의 3D에서 보낸 자리와 시간(?seatId=&startAt=&endAt=).
 * 주소는 누구나 고칠 수 있으므로 앱이 고를 수 있는 값만 받는다. 빠지거나 틀린 값은 결과에 넣지 않는다.
 */
export function readSuggestion(params: URLSearchParams, now: UtcMs): { seatId?: SeatId; startAt?: UtcMs | null; hours?: string } {
  const seatId = params.get('seatId')
  const startAt = Number(params.get('startAt') ?? NaN)
  const endAt = Number(params.get('endAt') ?? NaN)
  const hours = String((endAt - startAt) / (60 * MS_PER_MINUTE))
  return {
    ...(seatId !== null && isSeatId(seatId) && { seatId }),
    // 이미 지난 시작 시각은 '지금 바로'로 본다.
    ...(Number.isFinite(startAt) && parseHours(hours) !== null && {
      startAt: startAt > now ? floorToMinute(startAt) : null,
      hours,
    }),
  }
}

/** 고를 수 있는 시작 시각. 추천에서 온 14:10 같은 시각도 48시간 안이면 목록에 끼워 넣는다. */
export function startChoices(now: UtcMs, chosen: UtcMs | null): UtcMs[] {
  const slots = startSlots(now)
  const last = slots[slots.length - 1]
  if (chosen === null || chosen <= now || chosen > last || slots.includes(chosen)) return slots
  return [...slots, chosen].sort((a, b) => a - b)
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

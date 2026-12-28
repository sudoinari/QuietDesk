import { rangesOverlap, type SeatId, type SeatOccupancy, type TimeRange } from '@/contracts'
import { SEAT_LAYOUTS } from '@/domain/seats'
import type { NoiseLayer, SeatNoise } from './noise'

export * from './noise'

// 추천을 보수적으로 거르기 위한 예시 값이다. 실제 소음 감소를 뜻하지 않는다.
export const MIN_RECORDS = 3
export const MIN_GAP_DB = 3
const MAX_PICKS = 3

/** 예약, 외출, 고정석을 포함해 구간의 일부라도 겹치면 제외한다. */
export function freeSeats(
  occupancy: readonly SeatOccupancy[], range: TimeRange, current: SeatId | null,
): ReadonlySet<SeatId> {
  const free = new Set<SeatId>()
  if (!(range.startAt < range.endAt)) return free
  const busy = new Set(occupancy.filter((row) => rangesOverlap(row, range)).map((row) => row.seatId))
  for (const { id } of SEAT_LAYOUTS) {
    if (id !== current && !busy.has(id)) free.add(id)
  }
  return free
}

type Comparable = SeatNoise & { averageDbfs: number; band: { low: number; high: number } }

function enough(seat: SeatNoise | undefined): seat is Comparable {
  return !!seat && seat.count >= MIN_RECORDS && seat.averageDbfs !== null && seat.band !== null
}

export type Recommendation =
  | { reason: 'full' | 'unconfirmed' | 'insufficient' | 'unclear'; picks: [] }
  | { reason: 'ready'; reference: Comparable; picks: Comparable[] }

export function recommendSeats(
  layer: NoiseLayer, free: ReadonlySet<SeatId>, current: SeatId | null,
): Recommendation {
  if (layer.kind !== 'confirmed') return { reason: 'unconfirmed', picks: [] }
  const open = [...free].filter((id) => id !== current)
  if (!open.length) return { reason: 'full', picks: [] }
  const candidates = open
    .map((id) => layer.seats.get(id)).filter(enough)
    .sort((a, b) => a.averageDbfs - b.averageDbfs)

  // 예약 전에는 빈자리의 가운데 자리(짝수면 큰 쪽), 이동할 때는 지금 자리와 비교한다.
  const reference = current ? layer.seats.get(current) : candidates[Math.floor(candidates.length / 2)]
  if (!enough(reference) || candidates.length < (current ? 1 : 2)) return { reason: 'insufficient', picks: [] }

  // 평균 차이가 커도 측정 때마다 들쭉날쭉해 범위가 닿으면 보류한다.
  const clear = candidates.filter((seat) =>
    reference.averageDbfs - seat.averageDbfs >= MIN_GAP_DB && seat.band.high < reference.band.low,
  )
  const picks = clear.slice(0, MAX_PICKS)
  // 마지막 순위가 동점이면 좌석 번호로 승자를 정하지 않는다.
  const next = clear[MAX_PICKS]
  while (next && picks.at(-1)?.averageDbfs === next.averageDbfs) picks.pop()
  return picks.length ? { reason: 'ready', reference, picks } : { reason: 'unclear', picks: [] }
}

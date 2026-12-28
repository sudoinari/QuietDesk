import {
  SEATS,
  SEAT_ZONE_LABEL,
  type NoiseKind,
  type SeatOccupancy,
  type SeatOccupancyState,
  type SeatZone,
  type SharedMeasurement,
  type UtcMs,
} from '@/contracts'

// 관리 화면의 익명 집계. 좌석 번호와 상태만 쓰고 회원 정보는 받지 않는다.

export interface ZoneStatus {
  readonly zone: SeatZone
  readonly total: number
  readonly inUse: number
  readonly away: number
  readonly reserved: number
  readonly fixed: number
  readonly free: number
}

/** 한 자리에 상태가 겹치면(고정석 주인이 앉아 있는 경우 등) 앞에 있는 것 하나로만 센다. */
const PRIORITY: readonly SeatOccupancyState[] = ['away', 'in-use', 'reserved', 'fixed']

/** 그 시각의 구역별 좌석 수. 한 자리는 한 번만 세므로 다섯 칸의 합이 전체와 같다. */
export function zoneStatus(occupancy: readonly SeatOccupancy[], at: UtcMs): ZoneStatus[] {
  const current = occupancy.filter((item) => item.startAt <= at && at < item.endAt)
  const stateOf = new Map(
    SEATS.map((seat) => {
      const states = current.filter((item) => item.seatId === seat.id).map((item) => item.state)
      return [seat.id, PRIORITY.find((state) => states.includes(state)) ?? 'free'] as const
    }),
  )

  return (Object.keys(SEAT_ZONE_LABEL) as SeatZone[]).map((zone) => {
    const seats = SEATS.filter((seat) => seat.zone === zone)
    const count = (state: SeatOccupancyState | 'free') => seats.filter((seat) => stateOf.get(seat.id) === state).length
    return {
      zone,
      total: seats.length,
      inUse: count('in-use'),
      away: count('away'),
      reserved: count('reserved'),
      fixed: count('fixed'),
      free: count('free'),
    }
  })
}

export interface NoiseKindCount {
  readonly kind: NoiseKind
  readonly synthetic: number
  readonly measured: number
}

/** 저장된 측정 요약을 유형별로 센다. 합성 예시와 실측은 합치지 않는다. */
export function noiseKindCounts(measurements: readonly SharedMeasurement[]): NoiseKindCount[] {
  const kinds = [...new Set(measurements.map((item) => item.noiseKind))]
  return kinds.map((kind) => {
    const count = (source: SharedMeasurement['source']) =>
      measurements.filter((item) => item.noiseKind === kind && item.source === source).length
    return { kind, synthetic: count('synthetic'), measured: count('measured') }
  })
}

/** 0~1 비율을 백분율 글자로 바꾼다. */
export function formatPercent(rate: number): string {
  return `${Math.round(rate * 100)}%`
}

import {
  MS_PER_DAY,
  type LockerRental,
  type Pass,
  type SeatId,
  type SeatOccupancy,
  type UtcMs,
} from '@/contracts'

// 고정석과 사물함처럼 '기간'을 빌리는 것의 계산. 구간은 시작 포함, 끝 제외다.

/** 고정석권 하나와 그 자리. 고정석권에는 항상 좌석 번호가 있다. */
export type FixedSeatPass = Pass & { readonly seatId: SeatId }

/** 지금 쓸 수 있는 내 고정석권. 만료 시각이 되는 순간부터는 뺀다. */
export function activeFixedSeats(passes: readonly Pass[], now: UtcMs): FixedSeatPass[] {
  return passes.filter(
    (pass): pass is FixedSeatPass => pass.kind === 'fixed-seat' && pass.seatId !== null && now < pass.expiresAt,
  )
}

/** 남은 날 수. 하루가 안 되게 남아도 1일로 센다. */
export function daysLeft(endAt: UtcMs, now: UtcMs): number {
  return Math.max(0, Math.ceil((endAt - now) / MS_PER_DAY))
}

/** 조회한 기간 안에 다른 이용이 하나라도 있는 자리. 고정석으로 살 수 없다. */
export function occupiedSeats(occupancy: readonly SeatOccupancy[]): ReadonlySet<SeatId> {
  return new Set(occupancy.map((item) => item.seatId))
}

/** 화면에 보일 사물함 대여 상태. 저장소가 아직 정리하기 전이라도 끝 시각이 지나면 만료다. */
export function rentalStatus(rental: LockerRental, now: UtcMs): LockerRental['status'] {
  return rental.status === 'active' && now >= rental.range.endAt ? 'expired' : rental.status
}

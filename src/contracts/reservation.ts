import type { MemberId, Minutes, PassId, ReservationId, TimeRange, UtcMs, Won } from './common'
import type { SeatId } from './seat'

export type ReservationStatus =
  | 'confirmed' // 예약 확정, 입실 전
  | 'in-use' // 입실함(외출 포함)
  | 'completed' // 이용 끝
  | 'cancelled' // 취소
  | 'no-show' // 입실하지 않고 시간이 끝남

/** 이 상태의 예약만 좌석을 차지한다. DB의 겹침 방지 제약도 같은 조건을 쓴다. */
export const SEAT_HOLDING_STATUSES: readonly ReservationStatus[] = ['confirmed', 'in-use']

/** 좌석 요금을 무엇으로 냈는지. 스피커 요금은 항상 모의 결제다. */
export type SeatFunding =
  | { readonly kind: 'mock-payment' }
  | { readonly kind: 'pass'; readonly passId: PassId }

export interface Reservation {
  readonly id: ReservationId
  readonly memberId: MemberId
  readonly seatId: SeatId
  readonly range: TimeRange
  readonly status: ReservationStatus
  readonly funding: SeatFunding
  /** 지금까지 낸 좌석 요금. 연장 차액을 계산할 때 쓴다. 이용권이면 0이다. */
  readonly seatAmountWon: Won
  readonly createdAt: UtcMs
}

export interface PriceQuote {
  readonly minutes: Minutes
  readonly seatAmountWon: Won
  readonly speakerAmountWon: Won
  readonly totalWon: Won
}

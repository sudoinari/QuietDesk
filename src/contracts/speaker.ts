import type { MemberId, ReservationId, SpeakerRentalId, TimeRange, Won } from './common'

/**
 * 스피커 대여. 좌석이 아니라 예약에 붙으므로 자리를 옮겨도 권한이 이어진다.
 * 실제 기기를 켜거나 끄지 않는 시제품용 기록이다.
 */
export interface SpeakerRental {
  readonly id: SpeakerRentalId
  readonly memberId: MemberId
  readonly reservationId: ReservationId
  readonly range: TimeRange
  readonly amountWon: Won
  readonly status: 'active' | 'ended'
}

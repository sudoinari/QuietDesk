import type { MemberId, ReservationId, TimeRange, UtcMs } from './common'

/** 사물함 번호 1~12. 개수는 가상 공간에 맞춘 예시 값이다. */
export type LockerNumber = number
export const LOCKER_COUNT = 12

export interface LockerRental {
  readonly id: string
  readonly lockerNumber: LockerNumber
  readonly memberId: MemberId
  readonly range: TimeRange
  readonly status: 'active' | 'returned' | 'expired'
}

/** 다른 회원이 빌렸는지만 알려 주고 누구인지는 알려 주지 않는다. */
export interface LockerAvailability {
  readonly lockerNumber: LockerNumber
  readonly state: 'free' | 'rented' | 'mine'
}

/** QR에 넣는 일회용 무작위 값. 개인정보나 로그인 정보를 담지 않는다. */
export interface EntryCode {
  readonly code: string
  readonly expiresAt: UtcMs
}

export interface EntryCodeUse {
  readonly reservationId: ReservationId
}

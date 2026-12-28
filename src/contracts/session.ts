import type { MemberId, Minutes, ReservationId, SessionId, UtcMs, Won } from './common'
import type { Reservation } from './reservation'
import type { SeatId } from './seat'
import type { SpeakerRental } from './speaker'

/** 이용 상태. 입실 전은 아직 이용 세션이 없는 상태다. */
export type UsageState = 'before-check-in' | 'in-use' | 'away' | 'checked-out' | 'expired'

export type SessionEndReason =
  | 'checkout' // 직접 퇴실
  | 'time-over' // 이용 시간 종료
  | 'outing-overdue' // 외출 복귀 마감을 넘김

/** 외출 한 번. 복귀하지 않았으면 returnedAt이 null이다. */
export interface OutingInterval {
  readonly startedAt: UtcMs
  /** 외출 시작 + 60분과 이용 종료 중 이른 시각. */
  readonly returnDueAt: UtcMs
  readonly returnedAt: UtcMs | null
}

export interface SeatMove {
  readonly fromSeatId: SeatId
  readonly toSeatId: SeatId
  readonly movedAt: UtcMs
}

/** 이용이 끝날 때 한 번만 만드는 정산. */
export interface UsageSettlement {
  /** 입실부터 퇴실까지에서 외출을 뺀 시간. 공부량이나 집중력을 뜻하지 않는다. */
  readonly netSeatedMinutes: Minutes
  /** 외출을 포함한 이용 시간(1분 미만은 올림). 충전권은 이만큼 차감한다. */
  readonly chargedMinutes: Minutes
}

export interface UsageSession {
  readonly id: SessionId
  readonly reservationId: ReservationId
  readonly memberId: MemberId
  readonly seatId: SeatId
  readonly state: Exclude<UsageState, 'before-check-in'>
  readonly checkedInAt: UtcMs
  /** 예정된 이용 종료 시각. 연장하면 늦춰진다. */
  readonly endsAt: UtcMs
  readonly outings: readonly OutingInterval[]
  readonly moves: readonly SeatMove[]
  readonly endedAt: UtcMs | null
  readonly endReason: SessionEndReason | null
  readonly settlement: UsageSettlement | null
}

/** 내 좌석 화면과 권한 판정이 함께 보는 현재 이용. */
export interface CurrentUse {
  readonly session: UsageSession
  readonly reservation: Reservation
  readonly speaker: SpeakerRental | null
}

/** 연장할 수 있는 최대 시간과 그 이유. */
export interface ExtensionLimit {
  readonly maxAddMinutes: Minutes
  readonly limitedBy: 'max-use' | 'next-reservation' | 'pass-expiry' | 'pass-balance'
}

/** 연장을 확정하기 전에 보여 줄 내용. */
export interface ExtensionQuote {
  readonly newEndAt: UtcMs
  readonly seatAmountWon: Won
  readonly speakerAmountWon: Won
  readonly totalWon: Won
}

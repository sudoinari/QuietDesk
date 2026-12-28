import type { MemberId, PaymentId, RequestId, ReservationId, UtcMs, Won } from './common'

export type PaymentPurpose = 'seat' | 'speaker' | 'seat-and-speaker' | 'extension' | 'pass' | 'locker'

/** 모의 결제 기록. 실제 돈은 움직이지 않으며 카드 정보 칸을 만들지 않는다. */
export interface MockPayment {
  readonly id: PaymentId
  readonly memberId: MemberId
  readonly requestId: RequestId
  readonly purpose: PaymentPurpose
  readonly amountWon: Won
  readonly status: 'approved' | 'cancelled'
  readonly reservationId: ReservationId | null
  readonly createdAt: UtcMs
  /** 실제 결제와 헷갈리지 않게 항상 true로 둔다. */
  readonly isMock: true
}

/** 모의 결제 창에서 고른 결과. 실패를 고르면 좌석과 잔액이 바뀌지 않아야 한다. */
export type MockPaymentOutcome = 'approve' | 'fail'

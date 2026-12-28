import type { MemberId, Minutes, PassId, Result, UtcMs, Won } from './common'
import type { SeatId } from './seat'

export type ProductKind =
  | 'time' // 시간권: 한 번 이용할 시간을 미리 산다
  | 'charge' // 충전권: 실제로 쓴 시간만큼 차감한다
  | 'period' // 기간권: 기간 안에서 빈자리를 쓴다
  | 'fixed-seat' // 고정석권: 지정한 자리만 쓴다
  | 'locker' // 사물함: 입실에는 쓸 수 없다

export interface PassProduct {
  readonly id: string
  readonly kind: ProductKind
  readonly name: string
  readonly priceWon: Won
  /** 살 때 받는 시간. 기간으로 쓰는 상품은 null이다. */
  readonly grantMinutes: Minutes | null
  readonly validDays: number
}

/** 회원이 가진 이용권. 만료일이 다른 이용권은 합치지 않는다. */
export interface Pass {
  readonly id: PassId
  readonly memberId: MemberId
  readonly productId: string
  readonly kind: Exclude<ProductKind, 'locker'>
  readonly name: string
  readonly purchasedAt: UtcMs
  /** 이 시각부터는 쓸 수 없다. */
  readonly expiresAt: UtcMs
  readonly grantedMinutes: Minutes | null
  readonly remainingMinutes: Minutes | null
  /** 고정석권일 때만 좌석 번호가 있다. */
  readonly seatId: SeatId | null
}

/**
 * 저장소가 금액을 다시 계산할 때 쓰는 요금 규칙.
 * 구현은 src/domain/pricing의 `pricingPolicy` 하나뿐이다.
 */
export interface PricingPolicy {
  readonly products: readonly PassProduct[]
  /** 1~12시간, 30분 단위의 좌석 요금. */
  seatPrice(minutes: Minutes): Result<Won>
  /** 스피커 요금. 30분 단위. */
  speakerPrice(minutes: Minutes): Result<Won>
  /** 직접 입력한 시간의 시간권 상품을 만든다. */
  customTimeProduct(minutes: Minutes): Result<PassProduct>
}

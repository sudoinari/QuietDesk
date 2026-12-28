import {
  MS_PER_DAY,
  MS_PER_MINUTE,
  SEAT_HOLDING_STATUSES,
  fail,
  isSeatId,
  ok,
  rangeMinutes,
  type MemberId,
  type Minutes,
  type Pass,
  type PassId,
  type PassProduct,
  type PassPurchaseItem,
  type RequestId,
  type Reservation,
  type ReservationId,
  type Result,
  type SeatId,
  type TimeRange,
  type UtcMs,
} from '@/contracts'
import { pricingPolicy } from './catalog'

// 이용권을 사고, 쓸 수 있는지 보고, 이용이 끝나면 차감하는 규칙.
// 모두 받은 값만으로 계산하는 순수 함수라서 저장소나 화면을 모른다.

// ---- 구매 ----

/** 고른 상품을 찾는다. 직접 입력한 시간은 그 자리에서 시간권을 만든다. */
export function findProduct(item: PassPurchaseItem): Result<PassProduct> {
  if (item.kind === 'custom-time') return pricingPolicy.customTimeProduct(item.minutes)
  const product = pricingPolicy.products.find((candidate) => candidate.id === item.productId)
  return product ? ok(product) : fail('not-found', '없는 이용권이에요.')
}

export interface PurchaseInput {
  /** 새 이용권 번호. 부르는 쪽이 겹치지 않게 만든다. */
  readonly passId: PassId
  readonly memberId: MemberId
  readonly item: PassPurchaseItem
  readonly now: UtcMs
}

/** 산 시각부터 유효기간이 시작되는 새 이용권을 만든다. */
export function purchasePass({ passId, memberId, item, now }: PurchaseInput): Result<Pass> {
  const found = findProduct(item)
  if (!found.ok) return found
  const { id, kind, name, validDays, grantMinutes } = found.value
  if (kind === 'locker') return fail('invalid-input', '사물함은 입실에 쓰는 이용권이 아니에요.')

  const seatId = kind === 'fixed-seat' && item.kind === 'product' ? item.seatId : null
  if (kind === 'fixed-seat' && (seatId === null || !isSeatId(seatId))) {
    return fail('invalid-input', '고정할 자리를 골라 주세요.')
  }

  return ok({
    id: passId,
    memberId,
    productId: id,
    kind,
    name,
    purchasedAt: now,
    expiresAt: now + validDays * MS_PER_DAY,
    grantedMinutes: grantMinutes,
    remainingMinutes: grantMinutes,
    seatId,
  })
}

// ---- 만료와 잔액 ----

/** 만료 시각이 되는 순간부터 만료다(끝 제외). */
export function isExpired(pass: Pass, at: UtcMs): boolean {
  return at >= pass.expiresAt
}

/** 아직 끝나지 않은 예약이 이 이용권에서 잡아 둔 시간. exceptId의 예약은 세지 않는다. */
export function heldMinutes(
  reservations: readonly Reservation[],
  passId: PassId,
  exceptId: ReservationId | null = null,
): Minutes {
  return reservations
    .filter(
      (item) =>
        SEAT_HOLDING_STATUSES.includes(item.status) &&
        item.funding.kind === 'pass' &&
        item.funding.passId === passId &&
        item.id !== exceptId,
    )
    .reduce((sum, item) => sum + rangeMinutes(item.range), 0)
}

/**
 * 새로 예약할 때 쓸 수 있는 남은 시간.
 * heldMinutes는 아직 정산하지 않은 다른 예약이 잡아 둔 시간이다. 기간으로 쓰는 이용권은 null.
 */
export function availableMinutes(pass: Pass, heldMinutes: Minutes): Minutes | null {
  return pass.remainingMinutes === null ? null : Math.max(0, pass.remainingMinutes - heldMinutes)
}

export interface PassUse {
  readonly memberId: MemberId
  readonly seatId: SeatId
  readonly range: TimeRange
  readonly heldMinutes: Minutes
}

/** 고른 이용권 하나로 이 예약을 할 수 있는지 확인한다. 다른 이용권의 시간은 합치지 않는다. */
export function checkPassUse(pass: Pass, use: PassUse): Result<Pass> {
  if (pass.memberId !== use.memberId) return fail('pass-not-usable', '사용할 수 없는 이용권이에요.')

  // 시간 규칙(30분 단위, 1~12시간)은 좌석 요금과 같다.
  const minutes = rangeMinutes(use.range)
  const duration = pricingPolicy.seatPrice(minutes)
  if (!duration.ok) return duration

  if (use.range.endAt > pass.expiresAt) {
    return fail('pass-not-usable', '이용이 끝나기 전에 만료되는 이용권이에요.')
  }
  if (pass.kind === 'fixed-seat' && pass.seatId !== use.seatId) {
    return fail('pass-not-usable', `고정석권은 ${pass.seatId} 자리에서만 쓸 수 있어요.`)
  }
  const available = availableMinutes(pass, use.heldMinutes)
  if (available !== null && available < minutes) {
    return fail('insufficient-balance', '이용권에 남은 시간이 부족해요.')
  }
  return ok(pass)
}

// ---- 차감과 정산 ----

export interface PassUsage {
  readonly reservedRange: TimeRange
  readonly checkedInAt: UtcMs
  readonly endedAt: UtcMs
}

/** 이용이 끝났을 때 이용권에서 뺄 시간. */
export function deductionMinutes(kind: Pass['kind'], usage: PassUsage): Minutes {
  // 시간권은 일찍 나가도 예약한 시간 전체를 쓴 것으로 본다.
  if (kind === 'time') return rangeMinutes(usage.reservedRange)
  // 충전권은 입실부터 퇴실까지 흐른 시간만큼 뺀다. 외출도 포함하고 1분 미만은 올린다.
  if (kind === 'charge') {
    const stoppedAt = Math.min(usage.endedAt, usage.reservedRange.endAt)
    return Math.max(0, Math.ceil((stoppedAt - usage.checkedInAt) / MS_PER_MINUTE))
  }
  // 기간권과 고정석권은 시간을 빼지 않는다.
  return 0
}

/** 차감한 뒤의 이용권. 남은 시간은 만료일까지 그대로 남는다. */
export function settlePass(pass: Pass, usage: PassUsage): Pass {
  if (pass.remainingMinutes === null) return pass
  const remainingMinutes = Math.max(0, pass.remainingMinutes - deductionMinutes(pass.kind, usage))
  return { ...pass, remainingMinutes }
}

// ---- 같은 요청은 한 번만 ----

/** 이용권 목록과 이미 처리한 요청의 결과를 함께 둔 묶음. */
export interface Wallet {
  readonly passes: readonly Pass[]
  readonly processed: Readonly<Record<string, Pass>>
}

export const EMPTY_WALLET: Wallet = { passes: [], processed: {} }

export interface WalletChange {
  readonly wallet: Wallet
  readonly pass: Pass
}

/**
 * 처음 보는 요청만 실행한다. 다시 온 요청에는 처음 결과를 돌려주고 아무것도 바꾸지 않는다.
 * 실패한 요청은 기록하지 않으므로 고쳐서 다시 보낼 수 있다.
 */
function once(
  wallet: Wallet,
  key: string,
  run: () => Result<Pass>,
  apply: (pass: Pass) => readonly Pass[],
): Result<WalletChange> {
  if (Object.hasOwn(wallet.processed, key)) return ok({ wallet, pass: wallet.processed[key] })
  const result = run()
  if (!result.ok) return result
  const pass = result.value
  return ok({ wallet: { passes: apply(pass), processed: { ...wallet.processed, [key]: pass } }, pass })
}

/** 이용권 구매. 같은 요청 ID로 두 번 눌러도 이용권은 하나만 생긴다. */
export function buyPass(
  wallet: Wallet,
  command: PurchaseInput & { readonly requestId: RequestId },
): Result<WalletChange> {
  if (command.requestId === '') return fail('invalid-input', '요청 번호가 비어 있어요.')
  return once(
    wallet,
    `buy:${command.memberId}:${command.requestId}`,
    () => purchasePass(command),
    (pass) => [...wallet.passes, pass],
  )
}

export interface SettleCommand {
  readonly reservationId: ReservationId
  readonly memberId: MemberId
  /** 예약할 때 고른 이용권. 이 이용권에서만 뺀다. */
  readonly passId: PassId
  readonly usage: PassUsage
}

/** 예약 하나는 한 번만 정산한다. 퇴실과 시간 만료가 겹쳐도 두 번 빼지 않는다. */
export function settleReservation(wallet: Wallet, command: SettleCommand): Result<WalletChange> {
  return once(
    wallet,
    `settle:${command.memberId}:${command.reservationId}`,
    () => {
      const pass = wallet.passes.find((item) => item.id === command.passId && item.memberId === command.memberId)
      if (!pass) return fail('not-found', '이용권을 찾을 수 없어요.')
      if (command.usage.endedAt < command.usage.checkedInAt) {
        return fail('invalid-input', '퇴실 시각이 입실 시각보다 앞서요.')
      }
      return ok(settlePass(pass, command.usage))
    },
    (settled) => wallet.passes.map((item) => (item.id === settled.id ? settled : item)),
  )
}

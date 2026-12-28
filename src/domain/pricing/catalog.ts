import {
  MAX_USE_MINUTES,
  MIN_USE_MINUTES,
  USE_STEP_MINUTES,
  fail,
  ok,
  type Minutes,
  type PassProduct,
  type PricingPolicy,
  type Result,
  type Won,
} from '@/contracts'

// 요금은 이 파일에만 적는다. 모두 시제품의 예시 정책이다.
// 다른 코드는 '@/domain/pricing'에서 내보내는 것을 통해서만 금액을 얻는다.

// 학교 자습실은 요금을 받지 않는다. 앱을 시작할 때 applySchoolTariff를 부르면 모든 금액이 0원이 된다.
// 위의 표는 유료 정책을 다시 쓸 때와 계산 규칙 시험을 위해 남겨 둔다.
let free = false
export const isFree = () => free

/** 시간권 표: [이용 시간(분), 금액(원)] */
const TIME_TABLE: readonly (readonly [Minutes, Won])[] = [
  [60, 2_000],
  [120, 3_500],
  [240, 6_000],
  [360, 8_000],
  [720, 12_000],
]
const TIME_VALID_DAYS = 30
const CHARGE_VALID_DAYS = 180
const SPEAKER_WON_PER_STEP = 250

/** 충전권 표: [시간, 금액(원)] */
const CHARGE_TABLE: readonly (readonly [number, Won])[] = [
  [50, 85_000],
  [100, 160_000],
  [200, 300_000],
  [300, 420_000],
]

const products: readonly PassProduct[] = [
  ...TIME_TABLE.map(
    ([minutes, priceWon]): PassProduct => ({
      id: `time-${minutes / 60}`,
      kind: 'time',
      name: `${minutes / 60}시간권`,
      priceWon,
      grantMinutes: minutes,
      validDays: TIME_VALID_DAYS,
    }),
  ),
  ...CHARGE_TABLE.map(
    ([hours, priceWon]): PassProduct => ({
      id: `charge-${hours}`,
      kind: 'charge',
      name: `${hours}시간 충전권`,
      priceWon,
      grantMinutes: hours * 60,
      validDays: CHARGE_VALID_DAYS,
    }),
  ),
  { id: 'period-7', kind: 'period', name: '7일 기간권', priceWon: 50_000, grantMinutes: null, validDays: 7 },
  { id: 'period-30', kind: 'period', name: '30일 기간권', priceWon: 150_000, grantMinutes: null, validDays: 30 },
  { id: 'fixed-30', kind: 'fixed-seat', name: '30일 고정석권', priceWon: 200_000, grantMinutes: null, validDays: 30 },
  { id: 'locker-30', kind: 'locker', name: '사물함 30일', priceWon: 10_000, grantMinutes: null, validDays: 30 },
]

/** 1~12시간, 30분 단위의 좌석 요금. */
function seatPrice(minutes: Minutes): Result<Won> {
  if (!Number.isInteger(minutes) || minutes % USE_STEP_MINUTES !== 0) {
    return fail('invalid-input', '이용 시간은 30분 단위로 골라 주세요.')
  }
  if (minutes < MIN_USE_MINUTES || minutes > MAX_USE_MINUTES) {
    return fail('invalid-input', '이용 시간은 1시간부터 12시간까지예요.')
  }
  // 표에서 이 시간을 앞뒤로 감싸는 두 줄을 찾는다.
  for (let i = 1; i < TIME_TABLE.length; i += 1) {
    const [fromMinutes, fromWon] = TIME_TABLE[i - 1]
    const [toMinutes, toWon] = TIME_TABLE[i]
    if (minutes <= toMinutes) {
      // 두 금액 사이를 시간에 비례해 나누고 10원 단위로 올린다.
      const between = ((toWon - fromWon) * (minutes - fromMinutes)) / (toMinutes - fromMinutes)
      return ok(free ? 0 : Math.ceil((fromWon + between) / 10) * 10)
    }
  }
  return fail('invalid-input', '요금을 계산할 수 없는 시간이에요.')
}

/** 스피커 요금. 30분마다 250원이다. */
function speakerPrice(minutes: Minutes): Result<Won> {
  if (!Number.isInteger(minutes) || minutes <= 0 || minutes > MAX_USE_MINUTES || minutes % USE_STEP_MINUTES !== 0) {
    return fail('invalid-input', '스피커는 30분 단위로 12시간까지 빌릴 수 있어요.')
  }
  return ok(free ? 0 : (minutes / USE_STEP_MINUTES) * SPEAKER_WON_PER_STEP)
}

/** 직접 입력한 시간의 시간권 상품을 만든다. */
function customTimeProduct(minutes: Minutes): Result<PassProduct> {
  const price = seatPrice(minutes)
  if (!price.ok) return price
  return ok({
    id: `time-custom-${minutes}`,
    kind: 'time',
    name: `${minutes / 60}시간권`,
    priceWon: price.value,
    grantMinutes: minutes,
    validDays: TIME_VALID_DAYS,
  })
}

/**
 * 연장할 때 더 낼 좌석 요금.
 * 늘어난 전체 시간의 요금에서 이미 낸 기본요금을 뺀 차액이다.
 */
export function extensionPrice(currentMinutes: Minutes, addMinutes: Minutes, paidSeatWon: Won): Result<Won> {
  const current = seatPrice(currentMinutes)
  if (!current.ok) return current
  if (!Number.isInteger(addMinutes) || addMinutes <= 0 || addMinutes % USE_STEP_MINUTES !== 0) {
    return fail('invalid-input', '연장 시간은 30분 단위로 골라 주세요.')
  }
  if (currentMinutes + addMinutes > MAX_USE_MINUTES) {
    return fail('limit-exceeded', '전체 이용은 12시간까지예요.')
  }
  const whole = seatPrice(currentMinutes + addMinutes)
  if (!whole.ok) return whole
  if (!Number.isInteger(paidSeatWon) || paidSeatWon < 0 || paidSeatWon > whole.value) {
    return fail('invalid-input', '이미 낸 요금이 올바르지 않아요.')
  }
  return ok(whole.value - paidSeatWon)
}

export const pricingPolicy: PricingPolicy = { products, seatPrice, speakerPrice, customTimeProduct }

/** 학교 자습실 모드: 좌석, 스피커, 사물함, 고정석을 모두 무료로 바꾼다. */
export function applySchoolTariff() {
  free = true
  for (const product of products) Object.assign(product, { priceWon: 0 })
}

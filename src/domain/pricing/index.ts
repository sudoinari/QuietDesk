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

// 요금은 이 폴더에만 적는다. 모두 시제품의 예시 정책이다.
// 다른 코드는 여기서 내보내는 pricingPolicy를 통해서만 금액을 얻는다.

/** 시간권 표: [이용 시간(분), 금액(원)] */
const TIME_TABLE: readonly (readonly [Minutes, Won])[] = [
  [60, 2_000],
  [120, 3_500],
  [240, 6_000],
  [360, 8_000],
  [720, 12_000],
]
const TIME_VALID_DAYS = 30
const SPEAKER_WON_PER_STEP = 250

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
  { id: 'charge-50', kind: 'charge', name: '50시간 충전권', priceWon: 85_000, grantMinutes: 50 * 60, validDays: 180 },
  { id: 'charge-100', kind: 'charge', name: '100시간 충전권', priceWon: 160_000, grantMinutes: 100 * 60, validDays: 180 },
  { id: 'charge-200', kind: 'charge', name: '200시간 충전권', priceWon: 300_000, grantMinutes: 200 * 60, validDays: 180 },
  { id: 'charge-300', kind: 'charge', name: '300시간 충전권', priceWon: 420_000, grantMinutes: 300 * 60, validDays: 180 },
  { id: 'period-7', kind: 'period', name: '7일 기간권', priceWon: 50_000, grantMinutes: null, validDays: 7 },
  { id: 'period-30', kind: 'period', name: '30일 기간권', priceWon: 150_000, grantMinutes: null, validDays: 30 },
  { id: 'fixed-30', kind: 'fixed-seat', name: '30일 고정석권', priceWon: 200_000, grantMinutes: null, validDays: 30 },
  { id: 'locker-30', kind: 'locker', name: '사물함 30일', priceWon: 10_000, grantMinutes: null, validDays: 30 },
]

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
      return ok(Math.ceil((fromWon + between) / 10) * 10)
    }
  }
  return fail('invalid-input', '요금을 계산할 수 없는 시간이에요.')
}

function speakerPrice(minutes: Minutes): Result<Won> {
  if (!Number.isInteger(minutes) || minutes <= 0 || minutes > MAX_USE_MINUTES || minutes % USE_STEP_MINUTES !== 0) {
    return fail('invalid-input', '스피커는 30분 단위로 12시간까지 빌릴 수 있어요.')
  }
  return ok((minutes / USE_STEP_MINUTES) * SPEAKER_WON_PER_STEP)
}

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

export const pricingPolicy: PricingPolicy = { products, seatPrice, speakerPrice, customTimeProduct }

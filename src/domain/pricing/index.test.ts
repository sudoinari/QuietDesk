import { describe, expect, it } from 'vitest'
import { extensionPrice, pricingPolicy } from './index'

/** 고를 수 있는 모든 이용 시간: 60, 90, …, 720분 */
const DURATIONS = Array.from({ length: 23 }, (_, index) => 60 + index * 30)

function seatWon(minutes: number): number {
  const price = pricingPolicy.seatPrice(minutes)
  if (!price.ok) throw new Error(price.error.message)
  return price.value
}

describe('좌석과 스피커 요금', () => {
  it.each([
    [60, 2_000],
    [90, 2_750],
    [120, 3_500],
    [180, 4_750],
    [240, 6_000],
    [300, 7_000],
    [360, 8_000],
    [540, 10_000],
    [720, 12_000],
  ])('%i분은 %i원이다', (minutes, won) => {
    expect(pricingPolicy.seatPrice(minutes)).toEqual({ ok: true, value: won })
  })

  it('나누어떨어지지 않으면 10원 단위로 올린다', () => {
    expect(seatWon(150)).toBe(4_130) // 4,125원
    expect(seatWon(390)).toBe(8_340) // 8,333.3…원
  })

  it.each([0, -60, 30, 75, 61.5, 750, Number.NaN, Number.POSITIVE_INFINITY])('%s분은 거절한다', (minutes) => {
    expect(pricingPolicy.seatPrice(minutes).ok).toBe(false)
    expect(pricingPolicy.customTimeProduct(minutes).ok).toBe(false)
  })

  it('시간이 늘 때 금액이 줄지 않는다', () => {
    const prices = DURATIONS.map(seatWon)
    expect(prices).toEqual(prices.toSorted((a, b) => a - b))
  })

  it('나눠 사는 금액이 한 번에 사는 금액보다 싸지 않다', () => {
    for (const a of DURATIONS) {
      for (const b of DURATIONS.filter((value) => a + value <= 720)) {
        expect(seatWon(a) + seatWon(b)).toBeGreaterThanOrEqual(seatWon(a + b))
      }
    }
  })

  it.each([
    [30, 250],
    [60, 500],
    [90, 750],
    [720, 6_000],
  ])('스피커 %i분은 %i원이다', (minutes, won) => {
    expect(pricingPolicy.speakerPrice(minutes)).toEqual({ ok: true, value: won })
  })

  it.each([0, -30, 45, 750, Number.NaN])('스피커 %s분은 거절한다', (minutes) => {
    expect(pricingPolicy.speakerPrice(minutes).ok).toBe(false)
  })
})

describe('상품 목록', () => {
  it('확정 요금과 유효기간만 담는다', () => {
    expect(pricingPolicy.products.map((item) => [item.id, item.priceWon, item.validDays])).toEqual([
      ['time-1', 2_000, 30],
      ['time-2', 3_500, 30],
      ['time-4', 6_000, 30],
      ['time-6', 8_000, 30],
      ['time-12', 12_000, 30],
      ['charge-50', 85_000, 180],
      ['charge-100', 160_000, 180],
      ['charge-200', 300_000, 180],
      ['charge-300', 420_000, 180],
      ['period-7', 50_000, 7],
      ['period-30', 150_000, 30],
      ['fixed-30', 200_000, 30],
      ['locker-30', 10_000, 30],
    ])
  })

  it('작은 충전권을 여러 장 사도 큰 충전권보다 싸지 않다', () => {
    const charges = pricingPolicy.products.filter((item) => item.kind === 'charge')
    // 이 시간 이상을 채우는 가장 싼 충전권 조합의 값
    const cheapest = (minutes: number): number =>
      minutes <= 0 ? 0 : Math.min(...charges.map((item) => item.priceWon + cheapest(minutes - (item.grantMinutes ?? 0))))
    for (const item of charges) expect(cheapest(item.grantMinutes ?? 0)).toBe(item.priceWon)
  })
})

describe('연장 요금', () => {
  it('늘어난 전체 요금에서 이미 낸 요금을 뺀다', () => {
    expect(extensionPrice(120, 60, 3_500)).toEqual({ ok: true, value: 1_250 })
  })

  it('두 번 나눠 연장해도 합계는 전체 시간의 요금이다', () => {
    const first = extensionPrice(60, 90, 2_000)
    if (!first.ok) throw new Error(first.error.message)
    const second = extensionPrice(150, 90, 2_000 + first.value)
    if (!second.ok) throw new Error(second.error.message)
    expect(2_000 + first.value + second.value).toBe(seatWon(240))
  })

  it('전체 12시간까지만 연장한다', () => {
    expect(extensionPrice(660, 60, 11_340)).toEqual({ ok: true, value: 660 })
    const over = extensionPrice(660, 90, 11_340)
    expect(over.ok ? null : over.error.code).toBe('limit-exceeded')
  })

  it.each([
    [120, 0, 3_500],
    [120, -30, 3_500],
    [120, 45, 3_500],
    [75, 30, 2_000],
    [120, 30, -1],
    [120, 30, 99_999],
  ])('%i분에서 %i분 연장(낸 돈 %i원)은 거절한다', (current, add, paid) => {
    expect(extensionPrice(current, add, paid).ok).toBe(false)
  })
})

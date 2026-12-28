import { describe, expect, it } from 'vitest'
import { pricingPolicy } from './index'

describe('요금 규칙', () => {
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

  it.each([0, -60, 30, 75, 750, Number.NaN])('%s분은 거절한다', (minutes) => {
    expect(pricingPolicy.seatPrice(minutes).ok).toBe(false)
  })

  it('스피커 90분은 750원이다', () => {
    expect(pricingPolicy.speakerPrice(90)).toEqual({ ok: true, value: 750 })
  })
})

import { describe, expect, it } from 'vitest'
import {
  MIN_DISTANCE_M, propagationDelay, reductionDb, simulate1D, transferFunction,
  wavelength, wavefrontRadii,
} from './index'

const input = { frequencyHz: 200, amplitude: 1, phaseRad: 0, controlAmplitude: 1 }

describe('1차원 역위상 실험', () => {
  it('같은 진폭이면 상쇄되고 절반이면 6.02 dB 감소한다', () => {
    const result = simulate1D(input, 0.00125)
    expect(result).toMatchObject({ source: 'simulated', x: 1, y: -1, z: 0, afterRms: 0, reductionDb: null })
    const half = simulate1D({ ...input, controlAmplitude: 0.5 }, 0)
    expect(half.afterRms).toBeCloseTo(0.5 / Math.SQRT2, 12)
    expect(half.reductionDb).toBeCloseTo(6.02, 2)
  })

  it('위상 오차 π 또는 200 Hz에서 2.5 ms 지연이면 보강된다', () => {
    for (const change of [{ phaseErrorRad: Math.PI }, { delaySeconds: 0.0025 }]) {
      const result = simulate1D({ ...input, ...change }, 0.00125)
      expect(result.z).toBeCloseTo(2, 12)
      expect(result.reductionDb).toBeCloseTo(-6.02, 2)
    }
  })

  it('임의의 위상과 지연에서도 한 주기를 직접 평균한 RMS와 같다', () => {
    const options = { ...input, phaseRad: 1, phaseErrorRad: 0.3, delaySeconds: 0.0007 }
    let power = 0
    for (let i = 0; i < 100; i++) {
      const t = i / 100 / input.frequencyHz
      const angle = 400 * Math.PI * (t - options.delaySeconds) + 1 + Math.PI + 0.3
      const result = simulate1D(options, t)
      expect(result.y).toBeCloseTo(Math.sin(angle), 12)
      power += result.z ** 2
    }
    expect(simulate1D(options, 0).afterRms).toBeCloseTo(Math.sqrt(power / 100), 12)
  })

  it('무음, 작은 기준, 0으로 나누기와 유효하지 않은 값은 구별한다', () => {
    for (const [a, b] of [[0, 0], [1e-13, 1], [1, 0], [1, Infinity], [NaN, 1]]) {
      expect(reductionDb(a, b)).toBeNull()
    }
    expect(reductionDb(1, 1)).toBe(0)
    expect(() => simulate1D({ ...input, frequencyHz: 0 }, 0)).toThrow(RangeError)
  })
})

describe('구면파의 수평 단면', () => {
  const origin = { x: 0, z: 0 }
  it('파장과 전달 지연을 SI 단위로 계산한다', () => {
    expect(wavelength(100)).toBeCloseTo(3.43, 12)
    expect(wavelength(1000)).toBeCloseTo(0.343, 12)
    expect(propagationDelay(3.43)).toBeCloseTo(0.01, 12)
  })

  it('1/4 파장에서는 위상이 -π/2이고, 음원 중심에서는 진폭만 제한한다', () => {
    const r = 3.43 / 4
    const h = transferFunction({ x: r, z: 0 }, origin, 100)
    expect(h.re).toBeCloseTo(0, 12)
    expect(h.im).toBeCloseTo(-1 / r, 12)
    expect(transferFunction(origin, origin, 100).re).toBe(1 / MIN_DISTANCE_M)
  })

  it('초기 위상과 경과 시간에 따라 압력 마루가 바깥으로 이동한다', () => {
    const source = { position: origin, frequencyHz: 100, amplitude: 1, phaseRad: -Math.PI / 2 }
    const rings = wavefrontRadii(source, 0, 7)
    expect(rings).toHaveLength(2)
    expect(rings[0]).toBeCloseTo(3.43 * 0.75, 12)
    expect(rings[1] - rings[0]).toBeCloseTo(3.43, 12)
    expect(wavefrontRadii(source, 0.001, 7)[0] - rings[0]).toBeCloseTo(0.343, 12)
    expect(wavefrontRadii({ ...source, amplitude: 0 }, 0, 7)).toEqual([])
  })
})

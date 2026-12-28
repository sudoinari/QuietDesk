import { describe, expect, it } from 'vitest'
import { analyzeSamples } from './analyzer'
import { createSpectrumKernel, FFT_SIZES, frequencyResolutionHz, type FftSize } from './fft'
import { mix, sine, whiteNoise } from './testSignals'

const rate = 48_000

describe('FFT', () => {
  it('사인파의 에너지가 Hann 창의 비율(가운데 1/3, 양옆 1/12)대로 나뉜다', () => {
    const power = createSpectrumKernel(1024).powerSpectrum(sine({ hz: 100, amplitude: 1, seconds: 1, rate: 1024 }))
    expect(power[100]).toBeCloseTo(1 / 3, 6)
    expect(power[99]).toBeCloseTo(1 / 12, 6)
    expect(power[101]).toBeCloseTo(1 / 12, 6)
    expect(power.reduce((a, b) => a + b, 0)).toBeCloseTo(0.5, 6)
  })

  it('DC만 있으면 모든 칸이 0이다', () => {
    const power = createSpectrumKernel(1024).powerSpectrum(new Float32Array(1024).fill(0.5))
    expect(Math.max(...power)).toBeLessThan(1e-20)
  })

  it('2의 거듭제곱이 아닌 길이와 개수가 다른 입력을 거절한다', () => {
    for (const size of [0, 2, 6, 1000, Number.NaN]) expect(() => createSpectrumKernel(size)).toThrow(RangeError)
    expect(() => createSpectrumKernel(8).powerSpectrum(new Float32Array(7))).toThrow(RangeError)
  })

  it('N이 커지면 해상도 fs/N이 촘촘해진다', () => {
    expect(FFT_SIZES.map((size) => frequencyResolutionHz(rate, size))).toEqual([23.4375, 11.71875, 5.859375])
  })

  it('200Hz와 230Hz는 N=2048에서 하나로 뭉치고 N=8192에서 둘로 나뉜다', () => {
    const samples = mix(
      sine({ hz: 200, amplitude: 0.3, seconds: 2, rate }),
      sine({ hz: 230, amplitude: 0.3, seconds: 2, rate }),
    )
    const countPeaks = (fftSize: FftSize) => analyzeSamples(samples, { sampleRateHz: rate, fftSize }).peaks.length
    expect(countPeaks(2048)).toBe(1)
    expect(countPeaks(8192)).toBe(2)
  })
})

describe('피크', () => {
  const cases = [44_100, 48_000].flatMap((sampleRateHz) =>
    FFT_SIZES.flatMap((fftSize) => [100, 200, 300, 500, 1000].map((hz) => ({ sampleRateHz, fftSize, hz }))),
  )

  it.each(cases)('$hz Hz의 오차가 한 칸 이내다 (fs=$sampleRateHz, N=$fftSize)', ({ sampleRateHz, fftSize, hz }) => {
    const samples = sine({ hz, amplitude: 0.5, seconds: 1, rate: sampleRateHz })
    const { peaks, frequencyResolutionHz: binHz } = analyzeSamples(samples, { sampleRateHz, fftSize })
    expect(peaks).toHaveLength(1)
    expect(Math.abs(peaks[0].frequencyHz - hz)).toBeLessThanOrEqual(binHz)
    // 진폭 0.5 사인파는 -9.03dBFS다. 두 칸 사이에 놓여도 0.1dB 안에서 맞는다.
    expect(Math.abs(peaks[0].levelDbfs + 9.0309)).toBeLessThan(0.1)
  })

  it('센 순서로 3개까지만 고른다', () => {
    const tone = (hz: number, amplitude: number) => sine({ hz, amplitude, seconds: 1, rate })
    const samples = mix(tone(100, 0.1), tone(300, 0.3), tone(1000, 0.2), tone(3000, 0.05))
    const { peaks } = analyzeSamples(samples, { sampleRateHz: rate })
    expect(peaks.map((peak) => Math.round(peak.frequencyHz / 100) * 100)).toEqual([300, 1000, 100])
  })

  it('백색 잡음에서는 피크를 지어내지 않고, 에너지가 대역 너비만큼 나뉜다', () => {
    const samples = whiteNoise({ amplitude: 0.5, seconds: 5, rate, seed: 3 })
    const result = analyzeSamples(samples, { sampleRateHz: rate })
    expect(result.peaks).toEqual([])
    // 2000~24000Hz의 너비는 전체의 약 92%다.
    const high = result.bands.find((band) => band.id === 'high')
    expect(high?.share).toBeGreaterThan(0.9)
    expect(high?.share).toBeLessThan(0.94)
    // 균등 잡음의 제곱 평균은 진폭² / 3이다.
    expect(result.averageDbfs).toBeCloseTo(10 * Math.log10(0.25 / 3), 1)
  })

  it('대역별 에너지를 나누고 비율의 합은 1이다', () => {
    const samples = mix(
      sine({ hz: 100, amplitude: 0.4, seconds: 1, rate }),
      sine({ hz: 1000, amplitude: 0.2, seconds: 1, rate }),
    )
    const { bands } = analyzeSamples(samples, { sampleRateHz: rate })
    // 에너지는 진폭의 제곱에 비례하므로 0.16 : 0.04 = 80% : 20%
    expect(bands.map((band) => band.id)).toEqual(['low', 'mid', 'high'])
    expect(bands[0].share).toBeCloseTo(0.8, 3)
    expect(bands[1].share).toBeCloseTo(0.2, 3)
    expect(bands.reduce((total, band) => total + band.share, 0)).toBeCloseTo(1, 10)
  })
})

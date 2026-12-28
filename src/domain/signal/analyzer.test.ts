import { describe, expect, it } from 'vitest'
import { analyzeSamples, SignalAnalyzer } from './analyzer'
import { NOISE_KIND_CRITERIA } from './classify'
import { concat, impulses, mix, sine, whiteNoise } from './testSignals'

// 긴 신호를 빨리 계산하려고 8kHz를 쓴다.
const rate = 8000
const analyze = (samples: Float32Array) => analyzeSamples(samples, { sampleRateHz: rate })
const hum = (amplitude: number, seconds: number) => sine({ hz: 120, amplitude, seconds, rate })

describe('구간 평균', () => {
  it('10초와 60초 평균은 제곱 평균을 먼저 구한다', () => {
    // 20초 무음, 45초 진폭 0.1, 5초 진폭 0.5
    const result = analyze(concat(new Float32Array(20 * rate), hum(0.1, 45), hum(0.5, 5)))
    const quiet = 0.1 ** 2 / 2
    const loud = 0.5 ** 2 / 2
    expect(result.current.dbfs).toBeCloseTo(10 * Math.log10(loud), 3)
    expect(result.last10s.dbfs).toBeCloseTo(10 * Math.log10((quiet * 5 + loud * 5) / 10), 3)
    expect(result.last60s.dbfs).toBeCloseTo(10 * Math.log10((quiet * 45 + loud * 5) / 60), 3)
    expect(result.averageDbfs).toBeCloseTo(10 * Math.log10((quiet * 45 + loud * 5) / 70), 3)
    expect(result.last10s.sampleCount).toBe(10 * rate)
    expect(result.last60s.sampleCount).toBe(60 * rate)
  })

  it('덜 모였으면 모인 만큼만 평균 내고 샘플 수로 알린다', () => {
    const result = analyze(hum(0.5, 3))
    expect(result.last60s.sampleCount).toBe(3 * rate)
    expect(result.last60s.dbfs).toBeCloseTo(-9.0309, 3)
  })

  it('한 번에 넣어도 128개씩 넣어도 결과가 같다', () => {
    const samples = mix(whiteNoise({ amplitude: 0.1, seconds: 3, rate, seed: 5 }), hum(0.3, 3))
    const analyzer = new SignalAnalyzer({ sampleRateHz: rate })
    for (let start = 0; start < samples.length; start += 128) analyzer.push(samples.subarray(start, start + 128))
    expect(analyzer.snapshot()).toEqual(analyze(samples))
  })

  it('숫자가 아닌 샘플과 잘못된 샘플링 주파수를 거절한다', () => {
    const analyzer = new SignalAnalyzer({ sampleRateHz: rate })
    expect(() => analyzer.push(Float32Array.of(0.1, Number.NaN))).toThrow(RangeError)
    expect(analyzer.snapshot().sampleCount).toBe(0)
    expect(() => new SignalAnalyzer({ sampleRateHz: 0 })).toThrow(RangeError)
  })
})

describe('소음 유형', () => {
  it('무음은 음량 없이 판별 부족이다', () => {
    expect(analyze(new Float32Array(3 * rate))).toMatchObject({
      overall: { state: 'silent' },
      averageDbfs: null,
      maxDbfs: null,
      minDbfs: null,
      levelStdDevDb: null,
      suddenEventCount: 0,
      peaks: [],
      noiseKind: 'undetermined',
    })
  })

  it('시작 직후와 1초 미만은 판별 부족이다', () => {
    expect(new SignalAnalyzer({ sampleRateHz: rate }).snapshot()).toMatchObject({
      overall: { state: 'empty' },
      averagePower: null,
      noiseKind: 'undetermined',
    })
    expect(analyze(hum(0.3, 0.9)).noiseKind).toBe('undetermined')
    expect(analyze(hum(0.3, 1)).noiseKind).toBe('steady-low')
  })

  it('포화된 소리는 비율을 알리고 판별하지 않는다', () => {
    // 진폭 2를 1에서 자르면 |sin| >= 0.5인 약 2/3이 포화된다.
    const clipped = hum(2, 3).map((x) => Math.max(-1, Math.min(1, x)))
    const result = analyze(clipped)
    expect(result.clippedSampleRatio).toBeGreaterThan(0.6)
    expect(result.clippedSampleRatio).toBeLessThan(0.72)
    expect(result.noiseKind).toBe('undetermined')
    expect(analyze(hum(0.9, 3)).clippedSampleRatio).toBe(0)
  })

  it('고른 저음은 지속 저주파, 고른 백색 잡음은 혼합이다', () => {
    expect(analyze(hum(0.2, 5)).noiseKind).toBe('steady-low')
    expect(analyze(whiteNoise({ amplitude: 0.2, seconds: 5, rate, seed: 11 })).noiseKind).toBe('mixed')
  })

  it('조용한 배경의 짧은 충격은 횟수를 세고 충격성으로 나눈다', () => {
    const seconds = 6
    const result = analyze(
      mix(
        whiteNoise({ amplitude: 0.001, seconds, rate, seed: 12 }),
        impulses({ atSeconds: [1.55, 3.05, 4.55], amplitude: 0.9, seconds, rate }),
      ),
    )
    expect(result.suddenEventCount).toBe(3)
    expect(result.noiseKind).toBe('impulsive')
  })

  it('0.5초마다 켜졌다 꺼지는 소리는 불규칙이다', () => {
    const cycle = concat(hum(0.3, 0.5), new Float32Array(0.5 * rate))
    const result = analyze(concat(...Array.from({ length: 8 }, () => cycle)))
    expect(result.noiseKind).toBe('irregular')
    // 첫 소리는 비교할 앞 구간이 없어 세지 않는다.
    expect(result.suddenEventCount).toBe(7)
  })

  it('커진 채로 계속되면 한 번만 세고 새 기준으로 삼는다', () => {
    const result = analyze(concat(hum(0.02, 10), hum(0.2, 60)))
    expect(result.suddenEventCount).toBe(1)
    expect(result.noiseKind).not.toBe('impulsive')
  })

  it('다섯 유형의 기준을 모두 공개하고 실제 계산 경로를 알린다', () => {
    expect(new Set(NOISE_KIND_CRITERIA.map((item) => item.kind)).size).toBe(5)
    expect(analyze(hum(0.2, 1)).computePath).toBe('typescript')
  })
})

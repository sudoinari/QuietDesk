import { describe, expect, it } from 'vitest'
import { measurePower, mergePower, readLevel, rmsOf } from './level'
import { sine } from './testSignals'

const rate = 48_000

function dbfsOf(samples: Float32Array): number {
  const level = readLevel(measurePower(samples))
  if (level.state !== 'level') throw new Error('소리가 있어야 합니다.')
  return level.dbfs
}

describe('음량', () => {
  it('진폭 1 사인파의 정수 주기 RMS는 -3.01dBFS다', () => {
    const samples = sine({ hz: 1000, amplitude: 1, seconds: 1, rate })
    expect(rmsOf(measurePower(samples))).toBeCloseTo(Math.SQRT1_2, 6)
    expect(dbfsOf(samples)).toBeCloseTo(-3.0103, 4)
  })

  it('진폭을 0.25에서 0.5로 바꾸면 6.02dB 커진다', () => {
    const quiet = dbfsOf(sine({ hz: 200, amplitude: 0.25, seconds: 1, rate }))
    const loud = dbfsOf(sine({ hz: 200, amplitude: 0.5, seconds: 1, rate }))
    expect(loud - quiet).toBeCloseTo(6.0206, 4)
  })

  it('항상 최댓값이면 0dBFS다', () => {
    expect(dbfsOf(new Float32Array(100).fill(1))).toBeCloseTo(0, 10)
  })

  it('무음과 빈 입력은 숫자 없이 따로 알린다', () => {
    expect(readLevel(measurePower(new Float32Array(480)))).toEqual({ state: 'silent', dbfs: null, sampleCount: 480 })
    expect(readLevel(measurePower(new Float32Array(0)))).toEqual({ state: 'empty', dbfs: null, sampleCount: 0 })
    // 16비트에서 가장 작은 눈금은 무음이 아니다.
    expect(readLevel(measurePower(new Float32Array(480).fill(1 / 32768))).state).toBe('level')
  })

  it('길이가 다른 구간은 샘플 수를 반영해 합친다', () => {
    // 제곱 평균 = (0.1² × 300 + 0.5² × 100) / 400 = 0.07
    const parts = [new Float32Array(300).fill(0.1), new Float32Array(100).fill(0.5)].map(measurePower)
    const merged = readLevel(mergePower(parts))
    expect(merged.dbfs).toBeCloseTo(10 * Math.log10(0.07), 5)
    expect(merged.sampleCount).toBe(400)
  })
})

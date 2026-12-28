import { describe, expect, it } from 'vitest'
import { prepareField, sampleField, sampleGrid, seatSources } from '@/domain/acoustics'
import { seatLayout } from '@/domain/seats'
import { calculate, initial, sourcesFor } from './experiment'
import { pressureFrame } from './drawMap'

describe('공간 음파 실험 데이터', () => {
  it('입실 상태와 시간 범위를 적용하고 시드 및 개별 설정을 유지한다', () => {
    const settings = { ...initial, frequency: 0, edits: { A01: { frequencyHz: 500, phaseRad: Math.PI } } }
    const sources = sourcesFor(settings, { mode: 'occupied', at: 10, occupancy: [
      { seatId: 'A01', startAt: 10, endAt: 20, state: 'in-use' },
      { seatId: 'A02', startAt: 0, endAt: 10, state: 'in-use' },
      { seatId: 'A03', startAt: 0, endAt: 20, state: 'away' },
      { seatId: 'A04', startAt: 0, endAt: 20, state: 'reserved' },
    ] })
    expect(sources).toEqual([sourcesFor(settings, { mode: 'all' })[0]])
    expect(sources[0]).toMatchObject({ source: 'synthetic', frequencyHz: 500, phaseRad: Math.PI })
    expect(sources[0].amplitude).toBe(seatSources({ mode: 'all' }, initial.seed)[0].amplitude)
  })

  it('50개 혼합 음원의 애니메이션, 격자와 관측 파형이 공용 계산과 일치한다', () => {
    const settings = { ...initial, frequency: 0 }
    const result = calculate({ settings, placement: { mode: 'all' }, mobile: false })
    expect(result.sources).toHaveLength(50)
    const field = prepareField(seatSources({ mode: 'all' }, settings.seed), {
      target: seatLayout(settings.target).ears.center, speaker: seatLayout(settings.speaker).speaker.position,
      maxAmplitude: settings.limit,
    })
    const reference = sampleGrid(field)
    expect(result.stats.reducedRatio).toBe(reference.reducedRatio)
    expect(result.stats.increasedRatio).toBe(reference.increasedRatio)
    expect(result.changes.length).toBe(reference.samples.length)
    expect(result.stats.source).toBe('simulated')
    const time = 0.0035
    for (const split of [0, 0.5, 1]) {
      const frame = new Float32Array(result.changes.length)
      pressureFrame(result, time, split, frame)
      for (const i of [0, 119, 2301, 4490, 8999]) {
        const side = i % 120 < split * 120 ? 'before' : 'after'
        const reading = sampleField(field, reference.samples[i].point, time)
        expect(frame[i]).toBeCloseTo(reading[side].pressure, 5)
        expect(result.changes[i]).toBe(reading.reductionDb ?? NaN)
      }
    }
    for (const spot of [result.target, result.neighbor]) {
      const sum = spot.waves.individual.reduce((n, trace) => n + trace[42], 0)
      expect(sum).toBeCloseTo(spot.waves.before[42], 10)
      expect(spot.waves.after[42]).toBeCloseTo(sampleField(field, seatLayout(spot.id).ears.center, time).after.pressure, 10)
    }
    expect(result.comparisons[1].rows[2].target).toEqual(result.target.reading)
  })

  it('모바일 1 kHz는 한 파장에 두 칸 이상을 쓰고 성긴 격자 경고를 유지한다', () => {
    const { stats, changes } = calculate({
      settings: { ...initial, frequency: 1000 }, placement: { mode: 'representative', seatIds: ['A05'] }, mobile: true,
    })
    expect(changes.length).toBeLessThan(9000)
    expect(Math.max(stats.stepX, stats.stepZ)).toBeLessThan(0.343 / 2)
    expect(stats.underResolved).toBe(true)
  })

  it('모바일 무음은 격자를 줄이고 계산 불가를 0 dB와 구분한다', () => {
    const result = calculate({ settings: initial, placement: { mode: 'occupied', occupancy: [], at: 0 }, mobile: true })
    expect(result.stats.unavailable).toBe(73 * 46)
    expect(result.changes.every(Number.isNaN)).toBe(true)
    expect(result.target.reading.reductionDb).toBeNull()
    expect(result.stats.reducedRatio + result.stats.increasedRatio).toBe(0)
  })
})

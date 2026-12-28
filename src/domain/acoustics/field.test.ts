import { describe, expect, it } from 'vitest'
import { seatLayout, SEAT_LAYOUTS } from '../seats'
import {
  AIR_DENSITY, prepareField, sampleField, sampleGrid, seatSources, SOUND_SPEED, wavelength,
  type Grid, type PointSource,
} from './index'

const origin = { x: 0, z: 0 }
const tone: PointSource = { position: origin, frequencyHz: 100, amplitude: 1, phaseRad: 0 }
const point = { x: 1, z: 0 }
const grid: Grid = { columns: 41, rows: 31, bounds: { minX: -2, maxX: 2, minZ: -1.5, maxZ: 1.5 } }

describe('공용 좌석의 합성 예시', () => {
  it('배치와 무관하게 같은 시드와 좌석은 같은 예시 값을 쓴다', () => {
    const all = seatSources({ mode: 'all' }, 42)
    expect(all).toHaveLength(50)
    expect(all.map(s => s.position)).toEqual(SEAT_LAYOUTS.map(({ x, z }) => ({ x, z })))
    expect(all.every(s => s.source === 'synthetic')).toBe(true)
    expect(all).toEqual(seatSources({ mode: 'all' }, 42))
    expect(all).not.toEqual(seatSources({ mode: 'all' }, 43))
    const three = seatSources({ mode: 'representative', seatIds: ['A01', 'B02', 'W06'] }, 42,
      { W06: { frequencyHz: 777, amplitude: 0.75, phaseRad: -2 } })
    expect(three).toHaveLength(3)
    expect(three.find(s => s.seatId === 'W06')).toMatchObject({ frequencyHz: 777, amplitude: 0.75, phaseRad: -2 })
    expect(() => seatSources({ mode: 'representative', seatIds: [] })).toThrow(RangeError)
    expect(() => seatSources({ mode: 'representative', seatIds: ['A01', 'A02', 'A03', 'A04'] })).toThrow(RangeError)
  })

  it('지정한 시각에 입실 중인 좌석만 한 번씩 선택한다', () => {
    const active = { state: 'in-use', startAt: 10, endAt: 20 } as const
    const selected = seatSources({
      mode: 'occupied', at: 10,
      occupancy: [
        { ...active, seatId: 'F01' }, { ...active, seatId: 'A02' }, { ...active, seatId: 'F01' },
        { ...active, seatId: 'A03', state: 'away' }, { ...active, seatId: 'B02', state: 'reserved' },
        { ...active, seatId: 'L01', startAt: 0, endAt: 10 }, { ...active, seatId: 'L02', startAt: 11 },
      ],
    }, 42)
    const all = seatSources({ mode: 'all' }, 42)
    expect(selected).toEqual(all.filter(s => s.seatId === 'A02' || s.seatId === 'F01'))
  })

  it('빈 자습실에서는 음압이 0이고 방향과 변화량은 계산 불가다', () => {
    const empty = prepareField(seatSources({ mode: 'occupied', occupancy: [], at: 0 }))
    expect(empty.combination).toBe('silent')
    expect(sampleField(empty, point)).toMatchObject({ before: { rms: 0, direction: null }, reductionDb: null })
    const result = sampleGrid(empty, grid)
    expect(result.unavailable).toBe(grid.rows * grid.columns)
    expect(result.reducedRatio + result.increasedRatio).toBe(0)
  })
})

describe('압력과 에너지 흐름', () => {
  it('같은 주파수끼리는 복소 압력으로 보강 또는 상쇄한다', () => {
    const same = prepareField([tone, tone])
    expect(same.combination).toBe('coherent')
    expect(sampleField(same, point).before.rms).toBeCloseTo(Math.SQRT2, 12)
    const opposite = prepareField([tone, { ...tone, phaseRad: Math.PI }])
    expect(sampleField(opposite, point).before.rms).toBeCloseTo(0, 12)
    expect(sampleField(opposite, point).reductionDb).toBeNull()
  })

  it('다른 주파수의 평균 제곱과 흐름은 각각 더하고 순간 압력은 시간에 맞춰 합친다', () => {
    const second = { ...tone, frequencyHz: 250, position: { x: 1, z: -1 } }
    const field = prepareField([tone, second])
    expect(field.combination).toBe('energy')
    const reading = sampleField(field, point, 1 / SOUND_SPEED).before
    expect(reading.rms).toBeCloseTo(1, 12)
    expect(reading.pressure).toBeCloseTo(2, 12)
    expect(reading.direction?.x).toBeCloseTo(Math.SQRT1_2, 12)
    expect(reading.direction?.z).toBeCloseTo(Math.SQRT1_2, 12)
    const mixed = prepareField([tone, tone, second])
    expect(mixed.combination).toBe('mixed')
    expect(sampleField(mixed, point).before.rms).toBeCloseTo(Math.sqrt(5 / 2), 12)
  })

  it('음원 중심을 제외한 모든 격자에서 단일 음원의 화살표가 바깥을 향한다', () => {
    const field = prepareField([{ ...tone, position: { x: 0.02, z: -0.03 } }])
    const { samples } = sampleGrid(field, grid)
    for (const { point, before } of samples) {
      const dx = point.x - 0.02
      const dz = point.z + 0.03
      const r = Math.hypot(dx, dz)
      expect(before.direction?.x).toBeCloseTo(dx / r, 10)
      expect(before.direction?.z).toBeCloseTo(dz / r, 10)
    }
    expect(sampleField(prepareField([tone]), origin).before.direction).toBeNull()
  })

  it('같은 주파수의 교차 항까지 포함한다. 두 파가 직각에서 90도 차이로 만난다', () => {
    const second = { ...tone, phaseRad: Math.PI / 2, position: { x: 1, z: -1 } }
    const { intensity } = sampleField(prepareField([tone, second]), point).before
    // 거리 1에서 P=(1+i)e^(-ik), 기울기의 진폭 변화가 x와 z 흐름에 반대로 작용한다.
    const k = 2 * Math.PI / wavelength(100)
    const divisor = 2 * AIR_DENSITY * 2 * Math.PI * 100
    expect(intensity.x).toBeCloseTo((k - 1) / divisor, 12)
    expect(intensity.z).toBeCloseTo((k + 1) / divisor, 12)
  })
})

describe('목표점 제어와 격자', () => {
  const control = { target: point, speaker: { x: 2, z: 0 } }

  it('목표점에서 제한이 없으면 상쇄하고, 제한하면 잔여 압력이 남는다', () => {
    const full = sampleField(prepareField([tone], control), point)
    expect(full.after.rms).toBeLessThan(1e-12)
    expect(full.reductionDb).toBeNull()
    const capped = prepareField([tone], { ...control, maxAmplitude: 0.5 })
    expect(capped.controlScale).toBeCloseTo(0.5, 12)
    expect(sampleField(capped, point).reductionDb).toBeCloseTo(6.02, 2)
    const off = prepareField([tone], { ...control, maxAmplitude: 0 })
    expect(sampleField(off, point).reductionDb).toBe(0)
  })

  it('여러 주파수에서도 각 대역을 상쇄하고 전체 출력 상한을 지킨다', () => {
    const sources = [tone, { ...tone, frequencyHz: 250, phaseRad: 2, amplitude: 2 }]
    const full = prepareField(sources, control)
    expect(sampleField(full, point).after.rms).toBeLessThan(1e-12)
    const limited = prepareField(sources, { ...control, maxAmplitude: 1 })
    expect(limited.bands.reduce((sum, b) => sum + (b.control?.amplitude ?? 0), 0)).toBeCloseTo(1, 12)
    expect(sampleField(limited, point).after.rms).toBeGreaterThan(0)
  })

  it('목표점 밖의 증가와 감소를 모두 전체 격자 수로 나눈다', () => {
    const result = sampleGrid(prepareField([tone], control), grid)
    const { samples } = result
    const increases = samples.filter(s => s.reductionDb !== null && s.reductionDb <= -3)
    const decreases = samples.filter(s => s.reductionDb !== null && s.reductionDb >= 3)
    expect(increases.length).toBeGreaterThan(0)
    expect(decreases.length).toBeGreaterThan(0)
    expect(result.increasedRatio).toBe(increases.length / samples.length)
    expect(result.reducedRatio).toBe(decreases.length / samples.length)
    expect(result.unavailable).toBeGreaterThan(0)
    expect(samples.find(s => s.point.x === 1.5 && s.point.z === 0)?.reductionDb).toBeLessThan(-3)
  })

  it('가장 짧은 파장의 1/6을 넘는 간격만 경고한다', () => {
    const field = prepareField([tone, { ...tone, frequencyHz: 1000 }])
    const coarse = sampleGrid(field, grid)
    expect(coarse.underResolved).toBe(true)
    const step = wavelength(1000) / 6
    expect(coarse.maxStepM).toBeCloseTo(step, 12)
    const fine = sampleGrid(field, { columns: 2, rows: 2, bounds: { minX: 0, minZ: 0, maxX: step, maxZ: step } })
    expect(fine.underResolved).toBe(false)
  })

  it('50석 전체와 9,000점에서 제어 전후와 흐름을 계산하고 시간을 잰다', () => {
    const seat = seatLayout('A01')
    const start = performance.now()
    const field = prepareField(seatSources({ mode: 'all' }, 42),
      { target: seat.ears.center, speaker: seat.speaker.position })
    const result = sampleGrid(field)
    const ms = performance.now() - start
    console.info(`50석 × ${result.samples.length}점 계산 ${ms.toFixed(1)} ms`)
    expect(result.samples).toHaveLength(9000)
    expect(result.underResolved).toBe(true)
    expect(result.samples.every(s => Number.isFinite(s.before.rms) && Number.isFinite(s.after.rms))).toBe(true)
    expect(sampleField(field, seat.ears.center).after.rms).toBeLessThan(1e-12)
  })
})

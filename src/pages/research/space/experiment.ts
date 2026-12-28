import { SEAT_IDS, type SeatId } from '@/contracts'
import {
  prepareField, ROOM_GRID, sampleField, sampleGrid, seatSources, type Field, type Placement,
  type SeatSource, type Tone,
} from '@/domain/acoustics'
import { addWave, emptyWave } from '@/domain/acoustics/propagation'
import { seatLayout, SEAT_LAYOUTS, type FloorPoint } from '@/domain/seats'

export const frequencies = [100, 250, 500, 1000]
export const initial = {
  target: 'B02' as SeatId, neighbor: 'B03' as SeatId, speaker: 'B02' as SeatId,
  seed: 42, representatives: ['A05', 'C03', 'F08'] as SeatId[], count: 3,
  frequency: 250, limit: 0.18, edits: {} as Partial<Record<SeatId, Partial<Tone>>>,
}
export type Settings = typeof initial
export interface Request {
  settings: Settings
  placement: Placement
  mobile: boolean
}

export function neighbors(target: SeatId) {
  const point = seatLayout(target)
  const distance = (p: FloorPoint) => Math.hypot(p.x - point.x, p.z - point.z)
  return SEAT_LAYOUTS.filter(s => s.id !== target).sort((a, b) => distance(a) - distance(b)).slice(0, 4)
}

// 전체 좌석의 난수를 같은 순서로 뽑아 음원 수가 달라져도 공통 좌석의 조건을 유지한다.
export function sourcesFor(settings: Settings, placement: Placement) {
  const { frequency, seed, edits } = settings
  return seatSources(placement, seed, Object.fromEntries(SEAT_IDS.map(id => [
    id, { ...(frequency ? { frequencyHz: frequency } : {}), ...edits[id] },
  ])))
}

function control(settings: Settings) {
  return {
    target: seatLayout(settings.target).ears.center,
    speaker: seatLayout(settings.speaker).speaker.position,
    maxAmplitude: settings.limit,
  }
}

function compare(settings: Settings, sources: SeatSource[]) {
  const { target, neighbor, representatives } = settings
  function row(label: string, group: SeatSource[], speaker = settings.speaker) {
    const field = prepareField(group, control({ ...settings, speaker }))
    return {
      label,
      target: sampleField(field, seatLayout(target).ears.center),
      neighbor: sampleField(field, seatLayout(neighbor).ears.center),
    }
  }
  // 한 묶음에서는 한 조건만 바꾸고 나머지는 현재 실험과 똑같이 둔다.
  return [
    { title: '모든 음원의 주파수', rows: frequencies.map(frequencyHz =>
      row(frequencyHz + ' Hz', sources.map(s => ({ ...s, frequencyHz })))) },
    { title: '대표 순서와 전체 음원', rows: [1, 3, 50].map(count =>
      row(count + '개', sourcesFor(settings, count === 50 ? { mode: 'all' } :
        { mode: 'representative', seatIds: representatives.slice(0, count) }))) },
    { title: '스피커를 놓은 책상', rows: [...new Set([target, neighbor, representatives[0], settings.speaker])]
      .map(id => row(id, sources, id)) },
  ]
}

export type Reading = ReturnType<typeof sampleField>
export const times = Array.from({ length: 241 }, (_, i) => i / 12000)

// 음원 하나씩 계산한 파형과 모든 음원을 함께 계산한 파형을 같은 시각에 비교한다.
function traces(sources: SeatSource[], field: Field, point: FloorPoint) {
  const sum = times.map(time => sampleField(field, point, time))
  return {
    individual: sources.map(source => {
      const single = prepareField([source])
      return times.map(time => sampleField(single, point, time).before.pressure)
    }),
    before: sum.map(s => s.before.pressure),
    after: sum.map(s => s.after.pressure),
  }
}

// 시간마다 거리를 다시 구하지 않도록 주파수별로 실수부와 허수부를 한 번만 저장한다.
function coefficients(field: Field, samples: Reading[]) {
  return field.bands.map(band => {
    const values = new Float32Array(samples.length * 4)
    samples.forEach(({ point }, i) => {
      const wave = emptyWave()
      for (const source of band.sources) addWave(wave, point, source, band.k)
      values[4 * i] = wave.re
      values[4 * i + 1] = wave.im
      if (band.control) addWave(wave, point, band.control, band.k)
      values[4 * i + 2] = wave.re
      values[4 * i + 3] = wave.im
    })
    return { frequencyHz: band.frequencyHz, values }
  })
}

export function calculate({ settings, placement, mobile }: Request) {
  const started = performance.now()
  const sources = sourcesFor(settings, placement)
  const field = prepareField(sources, control(settings))
  // 1 kHz의 파장(0.343 m)이 두 칸보다 짧으면 이동 방향이 거꾸로 보일 수 있다.
  const high = field.bands.some(b => b.frequencyHz === 1000)
  const grid = mobile
    ? { ...ROOM_GRID, columns: high ? 109 : 73, rows: high ? 69 : 46 }
    : ROOM_GRID
  const { samples, ...stats } = sampleGrid(field, grid)
  // 큰 객체를 통째로 복사하지 않고 각 격자의 숫자만 보낸다. NaN은 계산 불가다.
  const changes = new Float64Array(samples.length)
  const directions = new Float32Array(samples.length * 4)
  samples.forEach(({ reductionDb, before, after }, i) => {
    changes[i] = reductionDb ?? NaN
    directions[4 * i] = before.direction?.x ?? 0
    directions[4 * i + 1] = before.direction?.z ?? 0
    directions[4 * i + 2] = after.direction?.x ?? 0
    directions[4 * i + 3] = after.direction?.z ?? 0
  })
  const observe = (id: SeatId) => {
    const point = seatLayout(id).ears.center
    return { id, reading: sampleField(field, point), waves: traces(sources, field, point) }
  }
  return {
    settings, sources, field, stats, changes, directions, bands: coefficients(field, samples),
    target: observe(settings.target), neighbor: observe(settings.neighbor),
    seats: SEAT_LAYOUTS.map(seat => ({ id: seat.id, reading: sampleField(field, seat.ears.center) })),
    comparisons: compare(settings, sources), elapsed: performance.now() - started,
  }
}
export type Experiment = ReturnType<typeof calculate>

export function db(value: number | null) {
  if (value === null || !Number.isFinite(value)) return '계산 불가'
  return (value >= 0.005 ? '+' : '') + (Math.abs(value) < 0.005 ? 0 : value).toFixed(2)
}
export function percent(ratio: number) {
  return (ratio * 100).toFixed(1) + '%'
}

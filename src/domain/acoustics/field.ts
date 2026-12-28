import type { FloorPoint } from '../seats'
import { addWave, checkPoint, emptyWave, transferFunction, type Wave } from './propagation'
import type { PointSource } from './sources'
import { checkTone, reductionDb, RMS_FLOOR, TAU, wavelength } from './waves'

// 공기 밀도 예시 값(kg/m³). 압력이 상대값이므로 세기도 상대값이다.
export const AIR_DENSITY = 1.2

export interface Control {
  readonly target: FloorPoint
  readonly speaker: FloorPoint
  /** 생략하면 무제한이다. 여러 주파수의 최대 진폭 합에 적용한다. */
  readonly maxAmplitude?: number
}

export interface Band {
  readonly frequencyHz: number
  readonly wavelengthM: number
  readonly k: number
  readonly sources: readonly PointSource[]
  readonly control: PointSource | null
}

export interface Field {
  readonly source: 'simulated'
  /** mixed는 같은 주파수끼리 복소 합산한 뒤 주파수 간 에너지를 더한 경우다. */
  readonly combination: 'silent' | 'coherent' | 'energy' | 'mixed'
  readonly bands: readonly Band[]
  readonly controlScale: number
}

function incidentWave(band: Band, point: FloorPoint) {
  const wave = emptyWave()
  for (const source of band.sources) addWave(wave, point, source, band.k)
  return wave
}

// C = -P/H에서 크기는 나누고 위상은 뺀다. 목표점에서만 정확히 반대가 된다.
function cancellation(band: Band, control: Control): PointSource {
  const p = incidentWave(band, control.target)
  const h = transferFunction(control.target, control.speaker, band.frequencyHz)
  return {
    position: control.speaker,
    frequencyHz: band.frequencyHz,
    amplitude: Math.hypot(p.re, p.im) / Math.hypot(h.re, h.im),
    phaseRad: Math.atan2(-p.im, -p.re) - Math.atan2(h.im, h.re),
  }
}

// 한 번 준비한 제어 신호를 목표점, 이웃 좌석, 격자 전체에서 똑같이 사용한다.
export function prepareField(sources: readonly PointSource[], control?: Control): Field {
  const limit = control?.maxAmplitude ?? Infinity
  if (!(limit >= 0)) throw new RangeError('최대 진폭은 0 이상이어야 합니다.')
  if (control) {
    checkPoint(control.target)
    checkPoint(control.speaker)
  }

  const groups = new Map<number, PointSource[]>()
  for (const source of sources) {
    checkTone(source)
    checkPoint(source.position)
    if (!source.amplitude) continue
    const group = groups.get(source.frequencyHz) ?? []
    group.push(source)
    groups.set(source.frequencyHz, group)
  }
  const bands: Band[] = []
  let peakSum = 0
  for (const [frequencyHz, group] of groups) {
    const wavelengthM = wavelength(frequencyHz)
    const band = { frequencyHz, wavelengthM, k: TAU / wavelengthM, sources: group, control: null }
    const signal = control ? cancellation(band, control) : null
    peakSum += signal?.amplitude ?? 0
    bands.push({ ...band, control: signal })
  }

  // 각 주파수의 마루가 동시에 와도 스피커 한 대의 상한을 넘지 않도록 같은 비율로 줄인다.
  const controlScale = peakSum > limit ? limit / peakSum : 1
  const combination = bands.length === 0 ? 'silent' : bands.length === 1 ? 'coherent'
    : bands.some(band => band.sources.length > 1) ? 'mixed' : 'energy'
  return {
    source: 'simulated',
    combination,
    controlScale,
    bands: controlScale === 1 ? bands : bands.map(band => ({
      ...band,
      control: band.control && { ...band.control, amplitude: band.control.amplitude * controlScale },
    })),
  }
}

function totals() {
  return { energy: 0, pressure: 0, ix: 0, iz: 0 }
}

type Totals = ReturnType<typeof totals>

function accumulate(sum: Totals, p: Wave, omega: number, timeSeconds: number) {
  // 순간 압력은 Re(P e^(iωt)), 주파수별 평균 제곱은 |P|²/2다.
  sum.pressure += p.re * Math.cos(omega * timeSeconds) - p.im * Math.sin(omega * timeSeconds)
  sum.energy += (p.re * p.re + p.im * p.im) / 2

  // v = i∇P/(ωρ)를 I = Re(P v*)/2에 넣어 얻은 두 성분을 주파수별로 더한다.
  const factor = 0.5 / (omega * AIR_DENSITY)
  sum.ix += (p.im * p.dxRe - p.re * p.dxIm) * factor
  sum.iz += (p.im * p.dzRe - p.re * p.dzIm) * factor
}

function reading({ energy, pressure, ix, iz }: Totals) {
  const rms = Math.sqrt(energy)
  const length = Math.hypot(ix, iz)
  // 무음이나 서로 반대인 흐름이 균형을 이룬 점에는 화살표를 그리지 않는다.
  const direction = rms <= RMS_FLOOR || length <= Number.EPSILON * energy
    ? null : { x: ix / length, z: iz / length }
  return { rms, pressure, intensity: { x: ix, z: iz }, direction }
}

export function sampleField(field: Field, point: FloorPoint, timeSeconds = 0) {
  checkPoint(point)
  if (!Number.isFinite(timeSeconds)) throw new RangeError('시각을 확인하세요.')
  const incident = totals()
  const combined = totals()
  for (const band of field.bands) {
    const omega = TAU * band.frequencyHz
    const wave = incidentWave(band, point)
    accumulate(incident, wave, omega, timeSeconds)
    if (band.control) addWave(wave, point, band.control, band.k)
    accumulate(combined, wave, omega, timeSeconds)
  }
  const before = reading(incident)
  const after = reading(combined)
  return {
    source: field.source, point, before, after,
    reductionDb: reductionDb(before.rms, after.rms),
  }
}

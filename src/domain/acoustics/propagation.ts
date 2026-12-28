import type { FloorPoint } from '../seats'
import type { PointSource } from './sources'
import { checkTone, TAU, wavelength } from './waves'

// 구면파를 같은 높이에서 자른 직접파 모델이다. 기준 거리와 최소 거리는 예시 값이다.
export const REFERENCE_DISTANCE_M = 1
export const MIN_DISTANCE_M = 0.1

export interface Complex {
  readonly re: number
  readonly im: number
}

export function checkPoint(point: FloorPoint) {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.z)) throw new RangeError('좌표를 확인하세요.')
}

function polar(amplitude: number, angle: number): Complex {
  return { re: amplitude * Math.cos(angle), im: amplitude * Math.sin(angle) }
}

// e^(iωt) 기준이다. 거리에 따른 시간 지연은 -kr에 한 번만 넣는다.
function directWave(r: number, k: number, amplitude: number, phase: number): Complex {
  const gain = REFERENCE_DISTANCE_M / Math.max(r, MIN_DISTANCE_M)
  return polar(amplitude * gain, phase - k * r)
}

export function transferFunction(point: FloorPoint, source: FloorPoint, frequencyHz: number): Complex {
  checkPoint(point)
  checkPoint(source)
  const r = Math.hypot(point.x - source.x, point.z - source.z)
  return directWave(r, TAU / wavelength(frequencyHz), 1, 0)
}

// 각 음원의 같은 위상(압력 마루)을 잇는 원이다. 한 주기마다 반지름이 λ만큼 커진다.
export function wavefrontRadii(source: PointSource, timeSeconds: number, maxRadiusM: number): number[] {
  checkTone(source)
  if (maxRadiusM < 0 || !Number.isFinite(maxRadiusM) || !Number.isFinite(timeSeconds)) {
    throw new RangeError('반지름과 시각을 확인하세요.')
  }
  if (source.amplitude === 0) return []
  const lambda = wavelength(source.frequencyHz)
  const cycles = timeSeconds * source.frequencyHz + source.phaseRad / TAU
  const first = (cycles - Math.floor(cycles)) * lambda
  const count = Math.floor((maxRadiusM - first) / lambda) + 1
  return Array.from({ length: count }, (_, i) => first + i * lambda)
}

// 한 주파수에서 복소 압력과 x, z 방향 기울기를 함께 더한다.
export function emptyWave() {
  return { re: 0, im: 0, dxRe: 0, dxIm: 0, dzRe: 0, dzIm: 0 }
}
export type Wave = ReturnType<typeof emptyWave>

export function addWave(sum: Wave, point: FloorPoint, source: PointSource, k: number) {
  const dx = point.x - source.position.x
  const dz = point.z - source.position.z
  const r = Math.sqrt(dx * dx + dz * dz)
  const { re, im } = directWave(r, k, source.amplitude, source.phaseRad)
  sum.re += re
  sum.im += im
  // 음원 중심에는 바깥 방향이 없다. 중심에서도 압력은 위에서 더했다.
  if (r === 0) return

  // 반지름 방향 미분은 (-1/r - ik)P다. 최소 거리 안에서는 진폭이 고정된다.
  const slope = r > MIN_DISTANCE_M ? -1 / r : 0
  const radialRe = (slope * re + k * im) / r
  const radialIm = (slope * im - k * re) / r
  sum.dxRe += radialRe * dx
  sum.dxIm += radialIm * dx
  sum.dzRe += radialRe * dz
  sum.dzIm += radialIm * dz
}

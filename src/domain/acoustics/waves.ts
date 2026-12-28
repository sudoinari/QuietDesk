// 길이는 m, 시간은 초, 각도는 라디안이다. 압력은 상대값이다.
export const SOUND_SPEED = 343
export const TAU = 2 * Math.PI
// 거의 0인 상대 RMS를 기준으로 삼으면 반올림 오차도 큰 dB로 보인다.
export const RMS_FLOOR = 1e-12

export function wavelength(frequencyHz: number): number {
  if (!(frequencyHz > 0) || !Number.isFinite(frequencyHz)) throw new RangeError('주파수는 양수여야 합니다.')
  return SOUND_SPEED / frequencyHz
}

export function propagationDelay(distanceM: number): number {
  if (distanceM < 0 || !Number.isFinite(distanceM)) throw new RangeError('거리를 확인하세요.')
  return distanceM / SOUND_SPEED
}

// 양수는 감소, 음수는 증가, null은 계산 불가다. 완전 상쇄도 분모가 0이다.
export function reductionDb(beforeRms: number, afterRms: number): number | null {
  if (!Number.isFinite(beforeRms) || !Number.isFinite(afterRms)
    || beforeRms <= RMS_FLOOR || afterRms <= RMS_FLOOR) return null
  return 20 * (Math.log10(beforeRms) - Math.log10(afterRms))
}

export interface Tone {
  readonly frequencyHz: number
  readonly amplitude: number
  readonly phaseRad: number
}

export function checkTone(tone: Tone): void {
  wavelength(tone.frequencyHz)
  if (tone.amplitude < 0 || !Number.isFinite(tone.amplitude) || !Number.isFinite(tone.phaseRad)) {
    throw new RangeError('상대 진폭과 위상을 확인하세요.')
  }
}

export interface Interference extends Tone {
  readonly controlAmplitude: number
  readonly delaySeconds?: number
  readonly phaseErrorRad?: number
}

// sin(각도 + π) = -sin(각도)이므로 역위상을 부호로 나타낸다.
export function simulate1D(input: Interference, timeSeconds: number) {
  checkTone(input)
  const { amplitude: a, controlAmplitude: b, delaySeconds = 0, phaseErrorRad = 0 } = input
  if (b < 0 || delaySeconds < 0 || ![b, delaySeconds, phaseErrorRad, timeSeconds].every(Number.isFinite)) {
    throw new RangeError('제어 진폭, 지연, 위상 오차와 시각을 확인하세요.')
  }
  const omega = TAU * input.frequencyHz
  const angle = omega * timeSeconds + input.phaseRad
  const error = phaseErrorRad - omega * delaySeconds
  const x = a * Math.sin(angle)
  const y = -b * Math.sin(angle + error)

  // 한 주기 RMS는 합성 진폭/√2다. 거의 상쇄될 때도 정확하도록 반각 공식을 쓴다.
  const beforeRms = a / Math.SQRT2
  const afterRms = Math.hypot(a - b, 2 * Math.sqrt(a * b) * Math.sin(error / 2)) / Math.SQRT2
  return { source: 'simulated' as const, x, y, z: x + y, beforeRms, afterRms, reductionDb: reductionDb(beforeRms, afterRms) }
}

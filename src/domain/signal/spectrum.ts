import type { FrequencyPeak } from '@/contracts'
import { meanSquareToDbfs } from './level'

export type BandId = 'low' | 'mid' | 'high'

/** 대역의 경계(Hz). 시작은 포함하고 끝은 제외한다. 끝이 null이면 잴 수 있는 가장 높은 주파수까지다. */
export const FREQUENCY_BANDS = [
  { id: 'low', label: '저주파', fromHz: 20, toHz: 250 },
  { id: 'mid', label: '중간 주파수', fromHz: 250, toHz: 2000 },
  { id: 'high', label: '고주파', fromHz: 2000, toHz: null },
] as const satisfies readonly { id: BandId; label: string; fromHz: number; toHz: number | null }[]

export interface BandEnergy {
  readonly id: BandId
  /** 이 대역의 제곱 평균. 세 대역은 서로 더할 수 있다. */
  readonly meanSquare: number
  readonly dbfs: number | null
  /** 세 대역의 합에서 차지하는 비율(0~1). 소리가 없으면 0이다. */
  readonly share: number
}

export const MAX_PEAKS = 3
/** Hann 창에서는 단일음 하나가 양옆 2칸까지 번진다. 그 안의 봉우리는 같은 소리로 본다. */
const LOBE_BINS = 2
/** 가장 센 봉우리보다 40dB 넘게 작은 봉우리는 버린다. */
const MIN_RELATIVE_POWER = 1e-4
/** 봉우리는 전체 칸의 중앙값보다 12dB 이상 커야 한다. 고른 잡음을 단일음으로 고르지 않기 위해서다. */
const MIN_POWER_OVER_MEDIAN = 10 ** 1.2

/** 세 점을 지나는 포물선의 꼭짓점으로 두 칸 사이에 있는 봉우리의 위치를 어림한다. */
function refinePeakBin(power: Float64Array, k: number): number {
  if (power[k - 1] <= 0 || power[k + 1] <= 0) return k
  const left = Math.log(power[k - 1])
  const center = Math.log(power[k])
  const right = Math.log(power[k + 1])
  return k + (0.5 * (left - right)) / (left - 2 * center + right)
}

/** 센 순서로 최대 3개를 고른다. 뚜렷한 봉우리가 없으면 3개보다 적거나 없다. */
export function findPeaks(power: Float64Array, resolutionHz: number): FrequencyPeak[] {
  const median = Float64Array.from(power).sort()[Math.floor(power.length / 2)]

  const candidates: number[] = []
  for (let k = 1; k < power.length - 1; k += 1) {
    const isLocalMax = power[k] > power[k - 1] && power[k] >= power[k + 1]
    const isAudible = k * resolutionHz >= FREQUENCY_BANDS[0].fromHz
    if (isLocalMax && isAudible && power[k] > median * MIN_POWER_OVER_MEDIAN) candidates.push(k)
  }
  candidates.sort((a, b) => power[b] - power[a])

  const chosen: number[] = []
  for (const k of candidates) {
    if (chosen.length === MAX_PEAKS || power[k] < power[candidates[0]] * MIN_RELATIVE_POWER) break
    if (chosen.every((other) => Math.abs(other - k) > LOBE_BINS)) chosen.push(k)
  }

  return chosen.flatMap((k) => {
    // 번진 칸까지 더해야 그 소리의 원래 세기가 된다. 진폭 1 사인파면 -3.01dBFS다.
    let meanSquare = 0
    for (let i = Math.max(0, k - LOBE_BINS); i <= Math.min(power.length - 1, k + LOBE_BINS); i += 1) {
      meanSquare += power[i]
    }
    const levelDbfs = meanSquareToDbfs(meanSquare)
    return levelDbfs === null ? [] : [{ frequencyHz: refinePeakBin(power, k) * resolutionHz, levelDbfs }]
  })
}

/** 20Hz보다 낮은 칸은 어느 대역에도 넣지 않는다. */
export function measureBands(power: Float64Array, resolutionHz: number): BandEnergy[] {
  const sums = FREQUENCY_BANDS.map(({ fromHz, toHz }) => {
    let sum = 0
    for (let k = 0; k < power.length; k += 1) {
      const hz = k * resolutionHz
      if (hz >= fromHz && (toHz === null || hz < toHz)) sum += power[k]
    }
    return sum
  })
  const total = sums.reduce((a, b) => a + b, 0)
  return FREQUENCY_BANDS.map(({ id }, i) => ({
    id,
    meanSquare: sums[i],
    dbfs: meanSquareToDbfs(sums[i]),
    share: total > 0 ? sums[i] / total : 0,
  }))
}

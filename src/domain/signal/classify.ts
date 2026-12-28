import { NOISE_KIND_LABEL, type NoiseKind } from '@/contracts'
import { FREQUENCY_BANDS } from './spectrum'
import { SUDDEN_RISE_DB } from './suddenEvents'

// 소리의 모양만 나눈다. 대화인지, 어떤 기기인지는 알아내지 않는다.
// 아래 값은 이 시제품에서 정한 기준이며, 표준이나 실측으로 검증한 값이 아니다.
export const CLASSIFY_RULES = {
  /** 이보다 짧으면 판별하지 않는다. */
  minSeconds: 1,
  /** 포화 샘플이 이 비율 이상이면 파형이 찌그러져 판별하지 않는다. */
  maxClippedRatio: 0.01,
  /** 충격성: 갑자기 커진 구간이 전체 시간의 이 비율 이하인데 */
  impulsiveMaxTimeShare: 0.2,
  /** 전체 에너지의 이 비율 이상을 차지한다. */
  impulsiveMinEnergyShare: 0.5,
  /** 불규칙: 0.1초 구간별 음량의 표준편차(dB) */
  irregularMinStdDevDb: 5,
  /** 지속 저주파: 저주파 대역의 에너지 비율 */
  steadyLowMinShare: 0.7,
} as const

export interface NoiseKindCriterion {
  readonly kind: NoiseKind
  readonly label: string
  readonly rule: string
}

const percent = (ratio: number) => `${Math.round(ratio * 100)}%`
const LOW_BAND = `${FREQUENCY_BANDS[0].fromHz}~${FREQUENCY_BANDS[0].toHz}Hz`

/** 화면에 공개하는 기준. 위에서부터 차례로 확인하고 처음 맞는 유형으로 정한다. */
export const NOISE_KIND_CRITERIA: readonly NoiseKindCriterion[] = [
  {
    kind: 'undetermined',
    label: NOISE_KIND_LABEL.undetermined,
    rule: `${CLASSIFY_RULES.minSeconds}초보다 짧거나, 무음이거나, 포화 샘플이 ${percent(CLASSIFY_RULES.maxClippedRatio)} 이상이다.`,
  },
  {
    kind: 'impulsive',
    label: NOISE_KIND_LABEL.impulsive,
    rule: `직전 1초보다 ${SUDDEN_RISE_DB}dB 이상 커진 구간이 전체 시간의 ${percent(CLASSIFY_RULES.impulsiveMaxTimeShare)} 이하이면서 에너지의 ${percent(CLASSIFY_RULES.impulsiveMinEnergyShare)} 이상을 차지한다.`,
  },
  {
    kind: 'irregular',
    label: NOISE_KIND_LABEL.irregular,
    rule: `0.1초마다 잰 음량의 표준편차가 ${CLASSIFY_RULES.irregularMinStdDevDb}dB 이상이다.`,
  },
  {
    kind: 'steady-low',
    label: NOISE_KIND_LABEL['steady-low'],
    rule: `음량이 고르고 ${LOW_BAND}가 에너지의 ${percent(CLASSIFY_RULES.steadyLowMinShare)} 이상을 차지한다.`,
  },
  {
    kind: 'mixed',
    label: NOISE_KIND_LABEL.mixed,
    rule: `음량은 고르지만 ${LOW_BAND}가 에너지의 ${percent(CLASSIFY_RULES.steadyLowMinShare)}에 못 미친다. 중간이나 높은 단일음도 여기에 들어간다.`,
  },
]

export interface NoiseFeatures {
  readonly seconds: number
  /** FFT를 한 번 이상 계산했는지 */
  readonly hasSpectrum: boolean
  readonly silent: boolean
  readonly clippedSampleRatio: number
  /** 갑자기 커진 구간이 차지하는 시간과 에너지의 비율(0~1) */
  readonly suddenTimeShare: number
  readonly suddenEnergyShare: number
  readonly levelStdDevDb: number
  readonly lowBandShare: number
}

export function classifyNoise(features: NoiseFeatures): NoiseKind {
  const rules = CLASSIFY_RULES
  if (
    features.seconds < rules.minSeconds ||
    !features.hasSpectrum ||
    features.silent ||
    features.clippedSampleRatio >= rules.maxClippedRatio
  ) {
    return 'undetermined'
  }
  if (
    features.suddenTimeShare <= rules.impulsiveMaxTimeShare &&
    features.suddenEnergyShare >= rules.impulsiveMinEnergyShare
  ) {
    return 'impulsive'
  }
  if (features.levelStdDevDb >= rules.irregularMinStdDevDb) return 'irregular'
  return features.lowBandShare >= rules.steadyLowMinShare ? 'steady-low' : 'mixed'
}

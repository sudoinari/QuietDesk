import type { MeasurementId, MemberId, UtcMs } from './common'
import type { DataSource } from './provenance'
import type { SeatId } from './seat'

/** 소리의 모양만 나눈다. 대화나 특정 기기를 알아낸다는 뜻이 아니다. */
export type NoiseKind = 'steady-low' | 'mixed' | 'impulsive' | 'irregular' | 'undetermined'

export const NOISE_KIND_LABEL: Readonly<Record<NoiseKind, string>> = {
  'steady-low': '지속 저주파',
  mixed: '혼합',
  impulsive: '충격성',
  irregular: '불규칙',
  undetermined: '판별 부족',
}

export interface FrequencyPeak {
  readonly frequencyHz: number
  readonly levelDbfs: number
}

/** 브라우저가 실제로 적용한 마이크 설정. 알 수 없으면 null이다. */
export interface MicProcessing {
  readonly autoGainControl: boolean | null
  readonly echoCancellation: boolean | null
  readonly noiseSuppression: boolean | null
}

/**
 * 측정 요약. 원본 음성을 담는 칸은 일부러 만들지 않았다.
 * 보정하지 않은 상대값(dBFS)이며 실제 음압(dB SPL)이 아니다.
 */
export interface MeasurementSummary {
  readonly id: MeasurementId
  readonly memberId: MemberId
  readonly seatId: SeatId
  readonly source: Extract<DataSource, 'measured' | 'synthetic'>
  readonly startedAt: UtcMs
  readonly durationMs: number
  /** 기기끼리 섞어 비교하지 않으려고 적는 종류. 예: '노트북 내장 마이크'. 개인을 알 수 있는 이름은 넣지 않는다. */
  readonly deviceGroup: string
  readonly sampleRateHz: number
  readonly sampleCount: number
  readonly processing: MicProcessing
  /** 무음이면 로그를 계산할 수 없어 null이다. */
  readonly averageDbfs: number | null
  readonly maxDbfs: number | null
  readonly minDbfs: number | null
  /** 짧은 구간별 음량의 표준편차(dB). 클수록 들쭉날쭉하다. */
  readonly levelStdDevDb: number | null
  readonly clippedSampleRatio: number
  readonly suddenEventCount: number
  readonly peaks: readonly FrequencyPeak[]
  readonly noiseKind: NoiseKind
  /** 창문 열림, 냉방 작동 같은 측정 조건. */
  readonly conditionNote: string
}

/** 저장 전 측정 요약. 번호와 회원은 저장소가 붙인다. */
export type MeasurementDraft = Omit<MeasurementSummary, 'id' | 'memberId' | 'source'> & {
  readonly source: 'measured'
}

/** 소음 지도에 쓰는 익명 요약. 누가 쟀는지 알 수 없다. */
export type SharedMeasurement = Omit<MeasurementSummary, 'memberId'>

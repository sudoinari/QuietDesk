// 저장할 측정 요약을 만든다. 정해 둔 집계값만 한 칸씩 옮겨 담아 원본이나 스펙트럼이 섞이지 않게 한다.
import { fail, ok, type MeasurementDraft, type MicProcessing, type Result, type SeatId, type UtcMs } from '@/contracts'
import type { SignalSnapshot } from '@/domain/signal'

/** 직접 쓰게 하면 이름 같은 개인정보가 들어갈 수 있어 고르게만 한다. */
export const DEVICE_GROUPS = ['노트북 내장 마이크', '스마트폰 마이크', '태블릿 마이크', '외장 마이크'] as const
export const CONDITIONS = ['창문 열림', '냉방 작동', '난방 작동', '환풍기 작동'] as const
/** 이보다 짧은 측정은 비교에 쓸 수 없어 저장하지 않는다. */
export const MIN_SAVE_MS = 1000

/** 끝난 측정 한 번. */
export interface MicResult {
  readonly startedAt: UtcMs
  readonly processing: MicProcessing
  readonly snapshot: SignalSnapshot
}

export interface DraftInput {
  readonly seatId: SeatId
  readonly deviceGroup: string
  readonly conditions: readonly string[]
}

export function toMeasurementDraft(
  { startedAt, processing, snapshot }: MicResult,
  { seatId, deviceGroup, conditions }: DraftInput,
): Result<MeasurementDraft> {
  if (snapshot.durationMs < MIN_SAVE_MS) return fail('invalid-input', '1초 이상 측정해야 저장할 수 있어요.')
  if (!(DEVICE_GROUPS as readonly string[]).includes(deviceGroup)) {
    return fail('invalid-input', '어떤 마이크로 쟀는지 골라 주세요.')
  }
  return ok({
    seatId,
    source: 'measured',
    startedAt,
    durationMs: snapshot.durationMs,
    deviceGroup,
    sampleRateHz: Math.round(snapshot.sampleRateHz),
    sampleCount: snapshot.sampleCount,
    processing,
    averageDbfs: snapshot.averageDbfs,
    maxDbfs: snapshot.maxDbfs,
    minDbfs: snapshot.minDbfs,
    levelStdDevDb: snapshot.levelStdDevDb,
    clippedSampleRatio: snapshot.clippedSampleRatio,
    suddenEventCount: snapshot.suddenEventCount,
    peaks: snapshot.peaks.map(({ frequencyHz, levelDbfs }) => ({ frequencyHz, levelDbfs })),
    noiseKind: snapshot.noiseKind,
    conditionNote: CONDITIONS.filter((condition) => conditions.includes(condition)).join(', '),
  })
}

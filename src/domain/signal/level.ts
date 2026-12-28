// 음량 계산. 입력은 -1~1로 정규화된 샘플이고 결과는 dBFS(기기 최댓값 기준 상대값)다.
// 마이크를 보정하지 않았으므로 실제 음압(dB SPL)이 아니다.

/** 절댓값이 이 이상이면 기기가 담을 수 있는 최댓값에 닿은 포화 샘플로 센다. */
export const CLIPPING_THRESHOLD = 0.999
/** 이보다 작으면 무음으로 본다. 16비트 녹음의 가장 작은 눈금(약 -90dBFS)보다도 작은 값이다. */
export const SILENCE_FLOOR_DBFS = -100

/** 평균을 나중에 합칠 수 있게 제곱의 합과 샘플 수를 따로 들고 있는다. */
export interface PowerSum {
  readonly sumSquares: number
  readonly sampleCount: number
}

/** 무음은 로그를 계산할 수 없으므로 숫자 대신 'silent'로 알린다. 'empty'는 아직 샘플이 없는 상태다. */
export type LevelReading =
  | { readonly state: 'level'; readonly dbfs: number; readonly sampleCount: number }
  | { readonly state: 'silent'; readonly dbfs: null; readonly sampleCount: number }
  | { readonly state: 'empty'; readonly dbfs: null; readonly sampleCount: 0 }

export function measurePower(samples: Float32Array): PowerSum {
  let sumSquares = 0
  for (const sample of samples) sumSquares += sample * sample
  return { sumSquares, sampleCount: samples.length }
}

/** 샘플 수가 다른 구간도 제곱의 합끼리 더하면 올바르게 합쳐진다. dB끼리 평균 내면 틀린다. */
export function mergePower(parts: Iterable<PowerSum>): PowerSum {
  let sumSquares = 0
  let sampleCount = 0
  for (const part of parts) {
    sumSquares += part.sumSquares
    sampleCount += part.sampleCount
  }
  return { sumSquares, sampleCount }
}

/** RMS = sqrt(제곱 평균) */
export function rmsOf({ sumSquares, sampleCount }: PowerSum): number {
  return sampleCount === 0 ? 0 : Math.sqrt(sumSquares / sampleCount)
}

/** 제곱 평균을 dBFS로 바꾼다. 20log10(RMS)와 10log10(제곱 평균)은 같은 값이다. 무음은 null이다. */
export function meanSquareToDbfs(meanSquare: number): number | null {
  if (meanSquare <= 0) return null
  const dbfs = 10 * Math.log10(meanSquare)
  return dbfs < SILENCE_FLOOR_DBFS ? null : dbfs
}

export function readLevel({ sumSquares, sampleCount }: PowerSum): LevelReading {
  if (sampleCount === 0) return { state: 'empty', dbfs: null, sampleCount: 0 }
  const dbfs = meanSquareToDbfs(sumSquares / sampleCount)
  return dbfs === null ? { state: 'silent', dbfs, sampleCount } : { state: 'level', dbfs, sampleCount }
}

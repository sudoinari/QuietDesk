/** 직전 1초의 중앙값보다 이만큼(dB) 커지면 갑자기 커진 소리로 센다. */
export const SUDDEN_RISE_DB = 10
/** 비교 기준으로 쓰는 직전 구간 수. 0.1초 구간 10개 = 1초 */
const HISTORY_BLOCKS = 10
/** 기준이 이보다 짧으면 판단하지 않는다. */
const MIN_HISTORY_BLOCKS = 3

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

/**
 * 갑자기 커진 소리를 센다. 이어지는 동안은 한 번으로 센다.
 * 1초 동안 이어지면 주변 소리 자체가 바뀐 것으로 보고 새 기준으로 삼는다.
 */
export class SuddenEventDetector {
  count = 0
  /** 갑자기 커진 소리에 속한 구간 수와 제곱의 합 */
  blockCount = 0
  sumSquares = 0

  private history: number[] = []
  private current: number[] = []

  /** 0.1초 구간 하나의 음량(dBFS)과 제곱의 합을 차례로 넣는다. */
  push(levelDb: number, sumSquares: number): void {
    const isSudden =
      this.history.length >= MIN_HISTORY_BLOCKS && levelDb >= median(this.history) + SUDDEN_RISE_DB

    if (!isSudden) {
      this.current = []
      this.history.push(levelDb)
      if (this.history.length > HISTORY_BLOCKS) this.history.shift()
      return
    }

    if (this.current.length === 0) this.count += 1
    this.current.push(levelDb)
    this.blockCount += 1
    this.sumSquares += sumSquares
    if (this.current.length === HISTORY_BLOCKS) {
      this.history = this.current
      this.current = []
    }
  }
}

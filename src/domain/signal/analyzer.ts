import type { MeasurementSummary } from '@/contracts'
import { classifyNoise } from './classify'
import { createSpectrumKernel, frequencyResolutionHz, type ComputePath, type FftSize, type SpectrumKernel } from './fft'
import {
  CLIPPING_THRESHOLD,
  mergePower,
  readLevel,
  SILENCE_FLOOR_DBFS,
  type LevelReading,
  type PowerSum,
} from './level'
import { findPeaks, measureBands, type BandEnergy } from './spectrum'
import { SuddenEventDetector } from './suddenEvents'

/** 음량 변화를 보는 짧은 구간의 길이(초) */
export const BLOCK_SECONDS = 0.1
const SHORT_WINDOW_SECONDS = 10
const LONG_WINDOW_SECONDS = 60
export const DEFAULT_FFT_SIZE: FftSize = 4096

/** 측정 요약에 그대로 옮겨 담을 수 있게 계약과 같은 이름을 쓴다. */
type SummaryFields = Pick<
  MeasurementSummary,
  | 'durationMs'
  | 'sampleRateHz'
  | 'sampleCount'
  | 'averageDbfs'
  | 'maxDbfs'
  | 'minDbfs'
  | 'levelStdDevDb'
  | 'clippedSampleRatio'
  | 'suddenEventCount'
  | 'peaks'
  | 'noiseKind'
>

export interface SignalSnapshot extends SummaryFields {
  /** 실제로 쓴 FFT 구현 */
  readonly computePath: ComputePath
  readonly fftSize: number
  readonly frequencyResolutionHz: number
  /** 가장 최근에 끝난 0.1초 구간의 음량 */
  readonly current: LevelReading
  /** 최근 10초와 60초의 평균. 아직 덜 모였으면 sampleCount만큼만 평균 낸 값이다. */
  readonly last10s: LevelReading
  readonly last60s: LevelReading
  /** 시작부터 지금까지의 평균 */
  readonly overall: LevelReading
  readonly bands: readonly BandEnergy[]
  /** 시작부터 평균 낸 파워 스펙트럼과 가장 최근 한 조각. FFT 길이만큼 모이기 전에는 null이다. */
  readonly averagePower: Float64Array | null
  readonly latestPower: Float64Array | null
}

export interface AnalyzerOptions {
  readonly sampleRateHz: number
  readonly fftSize?: FftSize
}

const blocksIn = (seconds: number) => Math.round(seconds / BLOCK_SECONDS)

/**
 * 샘플을 조금씩 받아 음량과 주파수를 계산한다.
 * 원본은 FFT 한 조각만큼만 잠깐 두고 덮어쓴다. 오래 측정해도 메모리가 늘지 않는다.
 */
export class SignalAnalyzer {
  private readonly sampleRateHz: number
  private readonly kernel: SpectrumKernel

  private sampleCount = 0
  private clippedCount = 0

  // 0.1초 구간의 음량. 최근 60초만 남긴다.
  private readonly blockSize: number
  private blockSum = 0
  private blockFill = 0
  private finishedSum = 0
  private readonly recentBlocks: PowerSum[] = []
  private readonly events = new SuddenEventDetector()

  // 구간별 음량의 통계. 값을 모두 저장하지 않고 평균과 편차를 하나씩 갱신한다. (Welford 방법)
  private blockCount = 0
  private levelMean = 0
  private levelSquaredDiff = 0
  private maxDbfs: number | null = null
  private minDbfs: number | null = null

  // FFT 조각. 절반씩 겹쳐 가며 계산해 창의 끝에서 줄어든 소리도 놓치지 않는다.
  private readonly frame: Float32Array
  private frameFill = 0
  private frameCount = 0
  private readonly powerSum: Float64Array
  private latestPower: Float64Array | null = null

  constructor({ sampleRateHz, fftSize = DEFAULT_FFT_SIZE }: AnalyzerOptions) {
    if (!Number.isFinite(sampleRateHz) || sampleRateHz < 1000) {
      throw new RangeError('샘플링 주파수는 1000Hz 이상이어야 합니다.')
    }
    this.sampleRateHz = sampleRateHz
    this.kernel = createSpectrumKernel(fftSize)
    this.blockSize = Math.round(sampleRateHz * BLOCK_SECONDS)
    this.frame = new Float32Array(fftSize)
    this.powerSum = new Float64Array(fftSize / 2 + 1)
  }

  /** 정규화된(-1~1) 샘플을 이어 붙인다. 한 번에 주는 개수는 결과에 영향을 주지 않는다. */
  push(samples: Float32Array): void {
    // 잘못된 값 하나가 평균 전체를 망치므로 계산을 시작하기 전에 거절한다.
    if (!samples.every((sample) => Number.isFinite(sample))) {
      throw new RangeError('샘플에 숫자가 아닌 값이 있습니다.')
    }

    for (const sample of samples) {
      this.sampleCount += 1
      if (Math.abs(sample) >= CLIPPING_THRESHOLD) this.clippedCount += 1

      this.blockSum += sample * sample
      this.blockFill += 1
      if (this.blockFill === this.blockSize) this.finishBlock()

      this.frame[this.frameFill] = sample
      this.frameFill += 1
      if (this.frameFill === this.frame.length) this.finishFrame()
    }
  }

  snapshot(): SignalSnapshot {
    const { sampleCount, frameCount, blockCount, events } = this
    const seconds = sampleCount / this.sampleRateHz
    const resolutionHz = frequencyResolutionHz(this.sampleRateHz, this.kernel.size)
    const overall = readLevel({ sumSquares: this.finishedSum + this.blockSum, sampleCount })
    const clippedSampleRatio = sampleCount > 0 ? this.clippedCount / sampleCount : 0
    // 소리가 있는 구간이 하나도 없으면 편차도 뜻이 없다.
    const levelStdDevDb =
      this.maxDbfs !== null && blockCount >= 2 ? Math.sqrt(this.levelSquaredDiff / blockCount) : null
    const averagePower = frameCount > 0 ? this.powerSum.map((sum) => sum / frameCount) : null
    const bands = averagePower ? measureBands(averagePower, resolutionHz) : []

    return {
      computePath: this.kernel.path,
      fftSize: this.kernel.size,
      frequencyResolutionHz: resolutionHz,
      durationMs: Math.round(seconds * 1000),
      sampleRateHz: this.sampleRateHz,
      sampleCount,
      current: this.recentLevel(BLOCK_SECONDS),
      last10s: this.recentLevel(SHORT_WINDOW_SECONDS),
      last60s: this.recentLevel(LONG_WINDOW_SECONDS),
      overall,
      averageDbfs: overall.dbfs,
      maxDbfs: this.maxDbfs,
      minDbfs: this.minDbfs,
      levelStdDevDb,
      clippedSampleRatio,
      suddenEventCount: events.count,
      peaks: averagePower ? findPeaks(averagePower, resolutionHz) : [],
      bands,
      averagePower,
      latestPower: this.latestPower,
      noiseKind: classifyNoise({
        seconds,
        hasSpectrum: averagePower !== null,
        silent: overall.state !== 'level',
        clippedSampleRatio,
        suddenTimeShare: blockCount > 0 ? events.blockCount / blockCount : 0,
        suddenEnergyShare: this.finishedSum > 0 ? events.sumSquares / this.finishedSum : 0,
        levelStdDevDb: levelStdDevDb ?? 0,
        lowBandShare: bands.find((band) => band.id === 'low')?.share ?? 0,
      }),
    }
  }

  private recentLevel(seconds: number): LevelReading {
    return readLevel(mergePower(this.recentBlocks.slice(-blocksIn(seconds))))
  }

  private finishBlock(): void {
    const block: PowerSum = { sumSquares: this.blockSum, sampleCount: this.blockSize }
    this.finishedSum += this.blockSum
    this.blockSum = 0
    this.blockFill = 0

    this.recentBlocks.push(block)
    if (this.recentBlocks.length > blocksIn(LONG_WINDOW_SECONDS)) this.recentBlocks.shift()

    const { dbfs } = readLevel(block)
    if (dbfs !== null) {
      this.maxDbfs = Math.max(this.maxDbfs ?? dbfs, dbfs)
      this.minDbfs = Math.min(this.minDbfs ?? dbfs, dbfs)
    }

    // 소리가 켜졌다 꺼지는 변화도 편차에 들어가도록, 무음 구간은 바닥값(-100)으로 놓는다.
    const level = dbfs ?? SILENCE_FLOOR_DBFS
    this.events.push(level, block.sumSquares)
    this.blockCount += 1
    const diff = level - this.levelMean
    this.levelMean += diff / this.blockCount
    this.levelSquaredDiff += diff * (level - this.levelMean)
  }

  private finishFrame(): void {
    const power = this.kernel.powerSpectrum(this.frame)
    for (let k = 0; k < power.length; k += 1) this.powerSum[k] += power[k]
    this.latestPower = power
    this.frameCount += 1
    // 뒤쪽 절반을 앞으로 옮겨 다음 조각과 겹치게 한다.
    const half = this.frame.length / 2
    this.frame.copyWithin(0, half)
    this.frameFill = half
  }
}

/** 이미 다 모인 샘플(합성 예시 등)을 한 번에 계산한다. */
export function analyzeSamples(samples: Float32Array, options: AnalyzerOptions): SignalSnapshot {
  const analyzer = new SignalAnalyzer(options)
  analyzer.push(samples)
  return analyzer.snapshot()
}

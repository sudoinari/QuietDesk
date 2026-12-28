import { describe, expect, it } from 'vitest'
import { PEAK_LIMIT, SOUND_KINDS, TARGET_RMS, renderNoise, type SoundKind } from './noise'

const SAMPLE_RATE = 24_000
const SEGMENT = 2048

/** 만드는 쪽 FFT와 따로 짠 검사용 FFT. 성분마다의 에너지를 돌려준다. */
function power(input: readonly number[]): number[] {
  const transform = (re: number[], im: number[]): [number[], number[]] => {
    const n = re.length
    if (n === 1) return [re, im]
    const pick = (list: number[], odd: number) => list.filter((_, i) => i % 2 === odd)
    const [evenRe, evenIm] = transform(pick(re, 0), pick(im, 0))
    const [oddRe, oddIm] = transform(pick(re, 1), pick(im, 1))
    const outRe = new Array<number>(n)
    const outIm = new Array<number>(n)
    for (let k = 0; k < n / 2; k += 1) {
      const angle = (-2 * Math.PI * k) / n
      const tRe = Math.cos(angle) * oddRe[k] - Math.sin(angle) * oddIm[k]
      const tIm = Math.cos(angle) * oddIm[k] + Math.sin(angle) * oddRe[k]
      outRe[k] = evenRe[k] + tRe
      outIm[k] = evenIm[k] + tIm
      outRe[k + n / 2] = evenRe[k] - tRe
      outIm[k + n / 2] = evenIm[k] - tIm
    }
    return [outRe, outIm]
  }
  const [re, im] = transform([...input], input.map(() => 0))
  return re.slice(0, input.length / 2).map((value, k) => value ** 2 + im[k] ** 2)
}

/** 옥타브(125Hz~8kHz)마다 평균 에너지를 구해, 옥타브당 몇 dB 변하는지 직선으로 맞춘다. */
function slopePerOctave(samples: Float32Array): number {
  const total = new Array<number>(SEGMENT / 2).fill(0)
  for (let start = 0; start + SEGMENT <= samples.length; start += SEGMENT) {
    // Hann 창으로 구간 양 끝을 부드럽게 만든다.
    const windowed = Array.from(
      samples.subarray(start, start + SEGMENT),
      (value, i) => value * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SEGMENT)),
    )
    power(windowed).forEach((value, k) => (total[k] += value))
  }
  const points = [125, 250, 500, 1000, 2000, 4000].map((low, octave) => {
    const from = Math.round((low * SEGMENT) / SAMPLE_RATE)
    const to = Math.round((low * 2 * SEGMENT) / SAMPLE_RATE)
    const mean = total.slice(from, to).reduce((sum, value) => sum + value, 0) / (to - from)
    return { x: octave, y: 10 * Math.log10(mean) }
  })
  const meanX = points.reduce((sum, p) => sum + p.x, 0) / points.length
  const meanY = points.reduce((sum, p) => sum + p.y, 0) / points.length
  return (
    points.reduce((sum, p) => sum + (p.x - meanX) * (p.y - meanY), 0) /
    points.reduce((sum, p) => sum + (p.x - meanX) ** 2, 0)
  )
}

const rendered = new Map<SoundKind, Float32Array>(SOUND_KINDS.map((kind) => [kind, renderNoise(kind, SAMPLE_RATE)]))
const samplesOf = (kind: SoundKind) => rendered.get(kind) as Float32Array

describe('소음의 주파수 기울기', () => {
  it.each([
    ['white', 0],
    ['pink', -3],
    ['brown', -6],
  ] as const)('%s는 옥타브당 약 %idB다', (kind, expected) => {
    expect(Math.abs(slopePerOctave(samplesOf(kind)) - expected)).toBeLessThan(0.5)
  })
})

describe.each(SOUND_KINDS)('%s 합성', (kind) => {
  it('10초 이상이고 DC가 없으며 크기가 한도 안이다', () => {
    const samples = samplesOf(kind)
    let sum = 0
    let squares = 0
    let peak = 0
    for (const value of samples) {
      sum += value
      squares += value * value
      peak = Math.max(peak, Math.abs(value))
    }
    expect(samples.length).toBeGreaterThanOrEqual(SAMPLE_RATE * 10)
    expect(Math.abs(sum / samples.length)).toBeLessThan(1e-6)
    expect(peak).toBeLessThanOrEqual(PEAK_LIMIT + 1e-6)
    expect(Math.sqrt(squares / samples.length)).toBeLessThanOrEqual(TARGET_RMS + 1e-6)
    expect(Math.sqrt(squares / samples.length)).toBeGreaterThan(TARGET_RMS / 2)
  })

  it('끝에서 처음으로 이어지는 차이가 안쪽의 가장 큰 차이를 넘지 않는다', () => {
    const samples = samplesOf(kind)
    let largest = 0
    for (let i = 1; i < samples.length; i += 1) largest = Math.max(largest, Math.abs(samples[i] - samples[i - 1]))
    expect(Math.abs(samples[0] - samples[samples.length - 1])).toBeLessThanOrEqual(largest)
  })
})

it('48kHz에서 한 바퀴를 만드는 시간을 잰다', () => {
  for (const kind of SOUND_KINDS) {
    const started = performance.now()
    const samples = renderNoise(kind, 48_000)
    console.log(`${kind} 생성 ${(performance.now() - started).toFixed(0)} ms`)
    expect(samples.length).toBe(2 ** 19)
  }
})

it('같은 시드는 같은 소리를, 다른 시드는 다른 소리를 만든다', () => {
  const first = renderNoise('rain', 4000, 7)
  expect(renderNoise('rain', 4000, 7)).toEqual(first)
  expect(renderNoise('rain', 4000, 8)).not.toEqual(first)
})

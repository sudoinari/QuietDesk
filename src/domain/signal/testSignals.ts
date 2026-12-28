// 검증에 쓰는 합성 신호. 실제로 녹음한 소리가 아니다.

interface Shape {
  readonly amplitude: number
  readonly seconds: number
  readonly rate: number
}

export function sine({ hz, amplitude, seconds, rate }: Shape & { readonly hz: number }): Float32Array {
  return Float32Array.from(
    { length: Math.round(seconds * rate) },
    (_, n) => amplitude * Math.sin((2 * Math.PI * hz * n) / rate),
  )
}

/** 시드가 같으면 항상 같은 잡음이 나온다. (mulberry32 난수) */
export function whiteNoise({ amplitude, seconds, rate, seed }: Shape & { readonly seed: number }): Float32Array {
  let state = seed
  return Float32Array.from({ length: Math.round(seconds * rate) }, () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return amplitude * (((t ^ (t >>> 14)) >>> 0) / 2 ** 31 - 1)
  })
}

/** 정한 시각마다 5ms 동안 빠르게 작아지는 짧은 충격음 */
export function impulses({
  atSeconds,
  amplitude,
  seconds,
  rate,
}: Shape & { readonly atSeconds: readonly number[] }): Float32Array {
  const samples = new Float32Array(Math.round(seconds * rate))
  const length = Math.round(0.005 * rate)
  for (const at of atSeconds) {
    const start = Math.round(at * rate)
    for (let n = 0; n < length && start + n < samples.length; n += 1) {
      samples[start + n] = amplitude * Math.exp((-4 * n) / length) * (n % 2 === 0 ? 1 : -1)
    }
  }
  return samples
}

/** 길이가 같은 신호를 겹쳐 더한다. */
export function mix(...signals: readonly Float32Array[]): Float32Array {
  return signals[0].map((_, n) => signals.reduce((sum, signal) => sum + signal[n], 0))
}

/** 신호를 차례로 이어 붙인다. */
export function concat(...signals: readonly Float32Array[]): Float32Array {
  const joined = new Float32Array(signals.reduce((sum, signal) => sum + signal.length, 0))
  let offset = 0
  for (const signal of signals) {
    joined.set(signal, offset)
    offset += signal.length
  }
  return joined
}

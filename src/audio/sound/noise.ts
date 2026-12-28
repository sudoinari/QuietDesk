// 집중 사운드를 숫자 배열로 만든다. 브라우저 기능을 쓰지 않아 Node에서도 검사할 수 있다.
//
// 만드는 방법: 주파수마다 세기를 정하고, 위상은 시드 난수로 뽑은 뒤, 거꾸로 FFT한다.
// 모든 성분이 배열 길이 안에서 딱 맞게 끝나므로, 끝과 처음을 이어 반복해도 이음매가 없다.

export type SoundKind = 'white' | 'pink' | 'brown' | 'rain'

export const SOUND_KINDS: readonly SoundKind[] = ['white', 'pink', 'brown', 'rain']

export const SOUND_LABELS: Readonly<Record<SoundKind, string>> = {
  white: '백색 소음',
  pink: '핑크 소음',
  brown: '브라운 소음',
  rain: '빗소리(합성음)',
}

/** 한 번 반복하는 길이는 최소 이만큼이다(초). */
const MIN_LOOP_SECONDS = 10
/** 종류를 바꿔도 크기가 튀지 않게 맞추는 제곱평균 크기. 1이 최대 출력이다. */
export const TARGET_RMS = 0.12
/** 어떤 샘플도 이 크기를 넘지 않는다. */
export const PEAK_LIMIT = 0.95
/** 이보다 낮은 주파수는 만들지 않는다. 거의 들리지 않으면서 출력 범위만 차지한다. */
const LOW_CUT_HZ = 20
export const DEFAULT_SEED = 2026

/** 시드가 같으면 항상 같은 순서로 0 이상 1 미만의 수를 준다(mulberry32). */
function createRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 반복 길이(샘플 수). FFT를 쓰려고 2의 거듭제곱으로 올린다. */
function loopLength(sampleRate: number): number {
  let length = 2
  while (length < sampleRate * MIN_LOOP_SECONDS) length *= 2
  return length
}

/** 주파수 성분(re, im)을 시간 파형으로 바꾼다. 길이는 2의 거듭제곱이고 결과는 같은 배열에 담긴다. */
function inverseFft(re: Float64Array, im: Float64Array): void {
  const n = re.length
  // 1) 번호의 비트를 거꾸로 한 자리로 옮긴다.
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      const realI = re[i]
      const imagI = im[i]
      re[i] = re[j]
      im[i] = im[j]
      re[j] = realI
      im[j] = imagI
    }
  }
  // 2) 작은 묶음부터 두 개씩 합쳐 간다.
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2
    const stepRe = Math.cos((2 * Math.PI) / size)
    const stepIm = Math.sin((2 * Math.PI) / size)
    for (let start = 0; start < n; start += size) {
      let wRe = 1
      let wIm = 0
      for (let k = 0; k < half; k += 1) {
        const a = start + k
        const b = a + half
        const tRe = re[b] * wRe - im[b] * wIm
        const tIm = re[b] * wIm + im[b] * wRe
        re[b] = re[a] - tRe
        im[b] = im[a] - tIm
        re[a] += tRe
        im[a] += tIm
        const nextRe = wRe * stepRe - wIm * stepIm
        wIm = wRe * stepIm + wIm * stepRe
        wRe = nextRe
      }
    }
  }
}

/** amplitude(주파수)만큼의 세기를 가진 반복 잡음. 0Hz(DC)는 비워 둔다. */
function spectralNoise(
  length: number,
  sampleRate: number,
  amplitude: (hz: number) => number,
  random: () => number,
): Float64Array {
  const re = new Float64Array(length)
  const im = new Float64Array(length)
  for (let k = 1; k < length / 2; k += 1) {
    const hz = (k * sampleRate) / length
    if (hz < LOW_CUT_HZ) continue
    const size = amplitude(hz)
    const phase = 2 * Math.PI * random()
    re[k] = size * Math.cos(phase)
    im[k] = size * Math.sin(phase)
    // 결과가 실수가 되도록 반대쪽에 짝(켤레)을 둔다.
    re[length - k] = re[k]
    im[length - k] = -im[k]
  }
  inverseFft(re, im)
  return re
}

/** 제곱평균 크기를 1로 맞춘다. */
function toUnitRms(data: Float64Array): void {
  let sum = 0
  for (const value of data) sum += value * value
  const rms = Math.sqrt(sum / data.length)
  if (rms === 0) return
  for (let i = 0; i < data.length; i += 1) data[i] /= rms
}

/** 빗소리 합성음: 잔잔한 쏴 소리 위에 짧게 튀는 물방울 소리를 뿌린다. 녹음이 아니다. */
function rain(length: number, sampleRate: number, random: () => number): Float64Array {
  const data = spectralNoise(length, sampleRate, (hz) => hz / (hz + 800) / Math.sqrt(1 + (hz / 3000) ** 2), random)
  toUnitRms(data)

  const dropsPerSecond = 40
  const drops = Math.round((length / sampleRate) * dropsPerSecond)
  for (let drop = 0; drop < drops; drop += 1) {
    const start = Math.floor(random() * length)
    const hz = Math.min(1500 + random() * 4500, sampleRate * 0.45)
    const size = Math.floor(sampleRate * (0.004 + random() * 0.02))
    const loudness = 0.8 + 3 * random() ** 3
    for (let i = 0; i < size; i += 1) {
      // 처음 0.5ms 동안 커지고, 점점 작아져 정확히 0으로 끝난다.
      const attack = Math.min(1, i / (sampleRate * 0.0005))
      const envelope = attack * Math.exp((-5 * i) / size) * (1 - i / size)
      // 배열 끝을 넘으면 처음으로 돌아가므로 반복해도 끊기지 않는다.
      data[(start + i) % length] += loudness * envelope * Math.sin((2 * Math.PI * hz * i) / sampleRate)
    }
  }
  return data
}

/** DC(평균값)를 없애고 크기를 맞춘다. */
function finish(data: Float64Array): Float32Array<ArrayBuffer> {
  let total = 0
  for (const value of data) total += value
  const mean = total / data.length
  for (let i = 0; i < data.length; i += 1) data[i] -= mean
  toUnitRms(data)

  let peak = 0
  for (const value of data) peak = Math.max(peak, Math.abs(value))
  const scale = Math.min(TARGET_RMS, PEAK_LIMIT / peak)

  const samples = new Float32Array(data.length)
  for (let i = 0; i < data.length; i += 1) samples[i] = data[i] * scale
  return samples
}

/** 반복 재생할 소리 한 바퀴를 만든다. 같은 종류, 샘플링 주파수, 시드면 항상 같다. */
export function renderNoise(kind: SoundKind, sampleRate: number, seed = DEFAULT_SEED): Float32Array<ArrayBuffer> {
  const length = loopLength(sampleRate)
  const random = createRandom(seed)
  switch (kind) {
    // 백색: 모든 주파수의 세기가 같다.
    case 'white':
      return finish(spectralNoise(length, sampleRate, () => 1, random))
    // 핑크: 에너지가 1/f라서 옥타브마다 약 3dB 작아진다.
    case 'pink':
      return finish(spectralNoise(length, sampleRate, (hz) => 1 / Math.sqrt(hz), random))
    // 브라운: 에너지가 1/f²라서 옥타브마다 약 6dB 작아진다.
    case 'brown':
      return finish(spectralNoise(length, sampleRate, (hz) => 1 / hz, random))
    case 'rain':
      return finish(rain(length, sampleRate, random))
  }
}

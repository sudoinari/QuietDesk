// FFT의 TypeScript 구현. native/fft/fft.cpp와 같은 순서, 같은 식을 쓴다.

/** 실제로 계산한 경로. 화면에는 이 값으로만 표시한다. */
export type ComputePath = 'typescript' | 'wasm-cpp'

export const COMPUTE_PATH_LABEL: Readonly<Record<ComputePath, string>> = {
  typescript: 'TypeScript',
  'wasm-cpp': 'C++ WebAssembly',
}

export const FFT_SIZES = [2048, 4096, 8192] as const
export type FftSize = (typeof FFT_SIZES)[number]

export interface SpectrumKernel {
  readonly path: ComputePath
  readonly size: number
  /**
   * 샘플 size개를 받아 단측 파워 스펙트럼 size/2+1칸을 새로 만들어 준다.
   * k번 칸의 주파수는 k * 샘플링 주파수 / size이고, 모든 칸의 합은 제곱 평균과 같은 크기다.
   */
  powerSpectrum(samples: Float32Array): Float64Array
}

/** 한 칸의 너비(Hz) = fs / N. N이 크면 촘촘히 나뉘지만 그만큼 긴 소리가 필요하다. */
export function frequencyResolutionHz(sampleRateHz: number, size: number): number {
  return sampleRateHz / size
}

/**
 * 지금 쓸 수 있는 계산 경로를 고른다.
 * emcc가 없어 WebAssembly를 빌드하지 않았으므로 항상 TypeScript다.
 */
export function createSpectrumKernel(size: number): SpectrumKernel {
  return createTypeScriptKernel(size)
}

function createTypeScriptKernel(size: number): SpectrumKernel {
  if (!Number.isInteger(size) || size < 4 || !Number.isInteger(Math.log2(size))) {
    throw new RangeError('FFT 길이는 4 이상의 2의 거듭제곱이어야 합니다.')
  }

  // Hann 창: 조각의 양 끝을 0으로 줄여, 잘린 자리 때문에 생기는 가짜 주파수를 줄인다.
  const hann = new Float64Array(size)
  let windowPower = 0
  for (let n = 0; n < size; n += 1) {
    hann[n] = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / size)
    windowPower += hann[n] * hann[n]
  }
  // 창 때문에 줄어든 에너지를 되돌리는 배율이다.
  const scale = 1 / (size * windowPower)

  const half = size / 2
  const cos = new Float64Array(half)
  const sin = new Float64Array(half)
  for (let k = 0; k < half; k += 1) {
    cos[k] = Math.cos((2 * Math.PI * k) / size)
    sin[k] = Math.sin((2 * Math.PI * k) / size)
  }

  // 번호의 이진수를 뒤집은 자리표. 예: 길이 8에서 1(001)은 4(100)로 간다.
  const reversed = new Uint32Array(size)
  for (let n = 1; n < size; n += 1) reversed[n] = (reversed[n >> 1] >> 1) | (n & 1 ? half : 0)

  const re = new Float64Array(size)
  const im = new Float64Array(size)

  /** 길이 2, 4, 8, ... 순서로 작은 결과 두 개를 합쳐 큰 결과를 만든다. (radix-2 FFT) */
  function transform(): void {
    for (let length = 2; length <= size; length *= 2) {
      const halfLength = length / 2
      const step = size / length
      for (let start = 0; start < size; start += length) {
        for (let offset = 0; offset < halfLength; offset += 1) {
          const c = cos[offset * step]
          const s = sin[offset * step]
          const a = start + offset
          const b = a + halfLength
          // 뒤쪽 값에 e^(-i각도)를 곱한 뒤 앞쪽 값에 더하고 뺀다.
          const turnedRe = re[b] * c + im[b] * s
          const turnedIm = im[b] * c - re[b] * s
          re[b] = re[a] - turnedRe
          im[b] = im[a] - turnedIm
          re[a] += turnedRe
          im[a] += turnedIm
        }
      }
    }
  }

  return {
    path: 'typescript',
    size,
    powerSpectrum(samples) {
      if (samples.length !== size) throw new RangeError(`샘플 ${size}개가 필요합니다.`)

      // DC 제거: 평균을 빼서 0Hz 성분이 낮은 소리를 가리지 않게 한다.
      let sum = 0
      for (const sample of samples) sum += sample
      const mean = sum / size
      for (let n = 0; n < size; n += 1) {
        re[reversed[n]] = (samples[n] - mean) * hann[n]
        im[reversed[n]] = 0
      }
      transform()

      // 실수 신호는 뒤쪽 절반이 앞쪽의 거울상이다. 앞쪽만 남기고 두 배로 센다. (단측)
      const power = new Float64Array(half + 1)
      for (let k = 0; k <= half; k += 1) {
        const sides = k === 0 || k === half ? 1 : 2
        power[k] = sides * (re[k] * re[k] + im[k] * im[k]) * scale
      }
      return power
    },
  }
}

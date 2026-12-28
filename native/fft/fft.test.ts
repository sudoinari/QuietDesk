import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createSpectrumKernel, FFT_SIZES } from '@/domain/signal'
import { impulses, mix, sine, whiteNoise } from '@/domain/signal/testSignals'

const SOURCE_DIR = fileURLToPath(new URL('.', import.meta.url))
const FLAGS = ['-std=c++17', '-O2', '-Wall', '-Wextra', '-Wpedantic', '-Werror']
const hasCompiler = spawnSync('g++', ['--version']).status === 0

// g++가 없는 컴퓨터에서는 통과가 아니라 '건너뜀'으로 표시된다.
describe.skipIf(!hasCompiler)('C++ FFT (g++ 빌드)', () => {
  let outputDir = ''

  /** 임시 폴더에 빌드한다. 저장소에는 실행 파일을 남기지 않는다. */
  function build(source: string): string {
    const output = join(outputDir, source.replace('.cpp', ''))
    execFileSync('g++', [...FLAGS, join(SOURCE_DIR, 'fft.cpp'), join(SOURCE_DIR, source), '-o', output])
    return output
  }

  beforeAll(() => {
    outputDir = mkdtempSync(join(tmpdir(), 'quietdesk-fft-'))
  })
  afterAll(() => {
    rmSync(outputDir, { recursive: true, force: true })
  })

  it('C++ 단위 검증을 모두 통과한다', { timeout: 60_000 }, () => {
    const result = spawnSync(build('fft_test.cpp'), { encoding: 'utf8' })
    expect(result.stdout).not.toContain('FAIL')
    expect(result.status).toBe(0)
  })

  it('TypeScript 결과와 같다', { timeout: 60_000 }, () => {
    const program = build('compare_cli.cpp')
    const rate = 48_000
    let worst = 0

    for (const size of FFT_SIZES) {
      const seconds = size / rate
      const signals = [
        sine({ hz: 100, amplitude: 1, seconds, rate }),
        sine({ hz: 997, amplitude: 0.25, seconds, rate }),
        whiteNoise({ amplitude: 1, seconds, rate, seed: 1 }),
        mix(
          whiteNoise({ amplitude: 0.01, seconds, rate, seed: 2 }),
          impulses({ atSeconds: [seconds / 2], amplitude: 0.9, seconds, rate }),
        ),
        new Float32Array(size),
      ]
      const kernel = createSpectrumKernel(size)
      for (const samples of signals) {
        expect(samples).toHaveLength(size)
        const output = execFileSync(program, [String(size)], { input: new Uint8Array(samples.buffer) })
        const native = new Float64Array(new Uint8Array(output).buffer)
        const typescript = kernel.powerSpectrum(samples)
        expect(native).toHaveLength(typescript.length)
        for (let k = 0; k < native.length; k += 1) worst = Math.max(worst, Math.abs(native[k] - typescript[k]))
      }
    }

    console.info(`C++과 TypeScript 파워 스펙트럼의 최대 차이: ${worst.toExponential(3)}`)
    expect(worst).toBeLessThan(1e-14)
  })
})

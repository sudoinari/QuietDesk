import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { systemClock, type AudioStopReason } from '@/contracts'
import { createAudioOccupancy } from '@/audio/occupancy'
import { sine } from '@/domain/signal/testSignals'
import { toMeasurementDraft } from './draft'
import { CHUNK_SIZE, COLLECTOR_NAME, COLLECTOR_SOURCE } from './environment'
import { createFakeMic } from './fakeMic'
import { createMicMeter, REFRESH_MS, STALL_MS } from './meter'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

const RATE = 8000
/** 1000Hz, 진폭 0.5인 합성 신호 2초. 실제 녹음이 아니다. */
const TONE = sine({ hz: 1000, amplitude: 0.5, seconds: 2, rate: RATE })

function setup(options: Parameters<typeof createFakeMic>[0] = {}) {
  const mic = createFakeMic(options)
  const occupancy = createAudioOccupancy()
  let onVisibility: () => void = () => {}
  const page = {
    visibilityState: 'visible' as DocumentVisibilityState,
    addEventListener: (_type: string, listener: unknown) => {
      onVisibility = listener as () => void
    },
    removeEventListener: () => {
      onVisibility = () => {}
    },
  }
  const meter = createMicMeter({ occupancy, clock: systemClock, environment: mic.environment, page })
  const hideTab = () => {
    page.visibilityState = 'hidden'
    onVisibility()
  }
  return { mic, occupancy, meter, hideTab }
}

/** 마이크, 오디오 장치, 노드, 점유가 모두 풀렸는지 본다. */
function expectReleased({ mic, occupancy }: ReturnType<typeof setup>) {
  expect(mic.liveTracks()).toBe(0)
  expect(mic.contexts.every((context) => context.closed)).toBe(true)
  expect(mic.collectors.every((node) => !node.connected && node.port.onmessage === null)).toBe(true)
  expect(mic.sources.every((source) => source.target === null)).toBe(true)
  expect(occupancy.current()).toBeNull()
}

async function listening(options: Parameters<typeof createFakeMic>[0] = {}) {
  const env = setup(options)
  await env.meter.start()
  env.mic.emit(TONE)
  vi.advanceTimersByTime(REFRESH_MS)
  return env
}

describe('시작', () => {
  it('start를 부르기 전에는 마이크를 요청하지 않는다', () => {
    const { mic, occupancy, meter } = setup()
    expect(mic.requests).toHaveLength(0)
    expect(mic.contexts).toHaveLength(0)
    expect(occupancy.current()).toBeNull()
    expect(meter.getState().status).toBe('idle')
  })

  it('자동 처리를 끄도록 요청하고 실제 적용값과 샘플링 주파수를 남긴다', async () => {
    const { mic, occupancy, meter } = setup({
      sampleRate: 48000,
      settings: { autoGainControl: true, echoCancellation: 'all' },
    })
    await meter.start()
    expect(mic.requests[0].audio).toMatchObject({
      autoGainControl: false,
      echoCancellation: false,
      noiseSuppression: false,
    })
    expect(meter.getState()).toMatchObject({
      status: 'listening',
      sampleRateHz: 48000,
      processing: { autoGainControl: true, echoCancellation: true, noiseSuppression: null },
    })
    expect(occupancy.current()).toBe('microphone')
    // 마이크는 수집 노드에만 연결한다. 스피커로 가는 연결은 없다.
    expect(mic.sources[0].target).toBe(mic.collectors[0])
  })

  it('음량, 피크, 소음 유형, 파형을 정해 둔 간격으로 알린다', async () => {
    const { mic, meter } = setup()
    await meter.start()
    mic.emit(TONE)
    // 수집만 하고 아직 화면 갱신 시각이 아니다.
    expect(meter.getState().snapshot).toBeNull()
    vi.advanceTimersByTime(REFRESH_MS)

    const { snapshot, waveform } = meter.getState()
    expect(snapshot?.current.dbfs).toBeCloseTo(-9.03, 1)
    expect(snapshot?.durationMs).toBe(2000)
    expect(snapshot?.peaks[0].frequencyHz).toBeCloseTo(1000, 0)
    expect(snapshot?.noiseKind).toBe('mixed')
    expect(snapshot?.clippedSampleRatio).toBe(0)
    expect(waveform).not.toBeNull()
  })

  it('두 번 눌러도 마이크는 하나만 켠다', async () => {
    const { mic, meter } = setup()
    await Promise.all([meter.start(), meter.start()])
    await meter.start()
    expect(mic.requests).toHaveLength(1)
    expect(mic.tracks).toHaveLength(1)
  })

  it('다른 측정기나 소리 재생이 점유 중이면 켜지 않는다', async () => {
    const first = setup()
    await first.meter.start()
    const second = createMicMeter({
      occupancy: first.occupancy,
      clock: systemClock,
      environment: first.mic.environment,
      page: null,
    })
    await second.start()
    expect(second.getState().problem).toBe('busy')

    const playing = setup()
    playing.occupancy.acquire('playback', () => {})
    await playing.meter.start()
    expect(playing.meter.getState().problem).toBe('playback')
    expect(playing.mic.requests).toHaveLength(0)
  })
})

describe('실패 안내', () => {
  it.each([
    ['NotAllowedError', 'denied'],
    ['NotFoundError', 'no-device'],
    ['NotReadableError', 'unreadable'],
    ['UnknownError', 'failed'],
  ])('%s는 %s로 알리고 자원을 돌려준다', async (name, problem) => {
    const env = setup()
    env.mic.reject(name)
    await env.meter.start()
    expect(env.meter.getState()).toMatchObject({ status: 'idle', problem })
    expectReleased(env)
  })

  it('지원하지 않으면 알리고 점유를 돌려준다', async () => {
    const occupancy = createAudioOccupancy()
    const meter = createMicMeter({ occupancy, clock: systemClock, environment: () => null, page: null })
    await meter.start()
    expect(meter.getState().problem).toBe('unsupported')
    expect(occupancy.current()).toBeNull()
  })

  it('중간에 빠지면 끄고, 그때까지의 결과는 남긴다', async () => {
    const env = await listening()
    env.mic.tracks[0].onended?.()
    expect(env.meter.getState()).toMatchObject({ status: 'idle', problem: 'disconnected', waveform: null })
    expect(env.meter.getState().snapshot?.durationMs).toBe(2000)
    expectReleased(env)
  })

  it('샘플이 끊기면 연결이 끊긴 것으로 본다', async () => {
    const env = await listening()
    vi.advanceTimersByTime(STALL_MS + REFRESH_MS)
    expect(env.meter.getState()).toMatchObject({ status: 'idle', problem: 'disconnected' })
    expectReleased(env)
  })
})

describe('정지', () => {
  it('직접 멈추면 자원을 해제하고 마지막 샘플까지 계산한 결과를 남긴다', async () => {
    const env = await listening()
    env.mic.emit(TONE)
    env.meter.stop()
    expect(env.meter.getState()).toMatchObject({ status: 'idle', stopReason: 'user', waveform: null })
    expect(env.meter.getState().snapshot?.durationMs).toBe(4000)
    expectReleased(env)
  })

  it.each<AudioStopReason>(['outing', 'checkout', 'expired', 'signed-out', 'seat-moved', 'page-left'])(
    '%s이면 바로 끄고 결과를 버린다',
    async (reason) => {
      const env = await listening()
      env.occupancy.stopAll(reason)
      expect(env.meter.getState()).toMatchObject({
        status: 'idle',
        stopReason: reason,
        snapshot: null,
        waveform: null,
      })
      expectReleased(env)
    },
  )

  it('멈춘 뒤에 권한이 끝나도 남아 있던 결과를 버린다', async () => {
    const { meter } = await listening()
    meter.stop()
    meter.stop('signed-out')
    expect(meter.getState()).toMatchObject({ snapshot: null, processing: null, stopReason: 'signed-out' })
  })

  it('허용 창이 떠 있는 동안 권한이 끝나면 늦게 켜진 마이크를 바로 끈다', async () => {
    const env = setup()
    const grant = env.mic.holdPermission()
    const starting = env.meter.start()
    expect(env.meter.getState().status).toBe('starting')
    env.occupancy.stopAll('expired')
    grant()
    await starting
    expect(env.mic.tracks).toHaveLength(1)
    expect(env.meter.getState()).toMatchObject({ status: 'idle', stopReason: 'expired' })
    expectReleased(env)
  })

  it('탭이 가려지면 끄고 다시 켜지 않는다', async () => {
    const env = await listening()
    env.hideTab()
    expect(env.meter.getState().stopReason).toBe('tab-hidden')
    expect(env.mic.requests).toHaveLength(1)
    expectReleased(env)
  })
})

describe('저장할 요약', () => {
  const input = { seatId: 'F16', deviceGroup: '노트북 내장 마이크', conditions: ['냉방 작동', '창문 열림'] } as const

  async function result() {
    const { meter } = await listening()
    meter.stop()
    const { startedAt, processing, snapshot } = meter.getState()
    return { startedAt: startedAt!, processing: processing!, snapshot: snapshot! }
  }

  it('계약에 있는 집계값만 담는다', async () => {
    const draft = toMeasurementDraft(await result(), input)
    if (!draft.ok) throw new Error(draft.error.message)
    expect(Object.keys(draft.value).sort()).toEqual(
      [
        'averageDbfs', 'clippedSampleRatio', 'conditionNote', 'deviceGroup', 'durationMs', 'levelStdDevDb',
        'maxDbfs', 'minDbfs', 'noiseKind', 'peaks', 'processing', 'sampleCount', 'sampleRateHz', 'seatId',
        'source', 'startedAt', 'suddenEventCount',
      ], // prettier-ignore
    )
    expect(draft.value).toMatchObject({ source: 'measured', conditionNote: '창문 열림, 냉방 작동' })
    // 원본이나 스펙트럼 같은 긴 배열이 없다.
    expect(JSON.stringify(draft.value).length).toBeLessThan(1000)
  })

  it('너무 짧거나 마이크 종류를 고르지 않으면 만들지 않는다', async () => {
    const measured = await result()
    const short = { ...measured, snapshot: { ...measured.snapshot, durationMs: 999 } }
    expect(toMeasurementDraft(short, input).ok).toBe(false)
    expect(toMeasurementDraft(measured, { ...input, deviceGroup: '' }).ok).toBe(false)
  })
})

describe('수집 코드', () => {
  it('128개씩 받아 고정 크기 조각이 찰 때마다 넘긴다', () => {
    const sent: Float32Array[] = []
    class FakeProcessor {
      port = { postMessage: (chunk: Float32Array) => sent.push(chunk.slice()) }
    }
    type Collector = FakeProcessor & { process(inputs: Float32Array[][]): boolean }
    let registered: [string, new () => Collector] | null = null
    new Function('AudioWorkletProcessor', 'registerProcessor', COLLECTOR_SOURCE)(
      FakeProcessor,
      (name: string, processor: new () => Collector) => {
        registered = [name, processor]
      },
    )
    const [name, Processor] = registered!
    const collector = new Processor()
    const blocks = CHUNK_SIZE / 128

    for (let i = 0; i < blocks * 2; i += 1) {
      expect(collector.process([[new Float32Array(128).fill(i)]])).toBe(true)
    }
    // 입력이 끊겨도 오류 없이 넘어간다.
    expect(collector.process([[]])).toBe(true)

    expect(name).toBe(COLLECTOR_NAME)
    expect(sent).toHaveLength(2)
    expect(sent[0]).toHaveLength(CHUNK_SIZE)
    expect(sent[1][0]).toBe(blocks)
    expect(sent[1].at(-1)).toBe(blocks * 2 - 1)
  })
})

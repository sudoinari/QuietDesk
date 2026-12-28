// 마이크 측정기. 화면과 분리되어 있어 React 없이도 검사할 수 있다.
//
// 지키는 것
// - start를 부르기 전에는 마이크를 켜지 않는다. 화면은 '마이크 연결'을 눌렀을 때만 부른다.
// - 장치를 켜기 전에 오디오 점유를 얻는다. 소리 재생과 동시에 켜지지 않는다.
// - 마이크 소리는 계산에만 쓴다. 스피커에 연결하지 않고, 원본을 저장하거나 보내지 않는다.
// - 멈추면 트랙, 노드, 장치, 점유를 바로 해제하고 자동으로 다시 켜지 않는다.
import type {
  AudioLease,
  AudioOccupancy,
  AudioStopReason,
  Clock,
  MicProcessing,
  Unsubscribe,
  UtcMs,
} from '@/contracts'
import { SignalAnalyzer, type SignalSnapshot } from '@/domain/signal'
import { browserMicEnvironment, MIC_CONSTRAINTS, type MicEnvironment } from './environment'

export type MicProblem =
  | 'denied' // 사용자가 거부했거나 브라우저 설정에서 막힘
  | 'no-device' // 마이크가 없음
  | 'unsupported' // 브라우저가 지원하지 않거나 https가 아님
  | 'disconnected' // 측정하는 중에 빠지거나 소리가 끊김
  | 'unreadable' // 장치는 있지만 열 수 없음(다른 프로그램이 쓰는 중 등)
  | 'playback' // 소리를 재생하는 중
  | 'busy' // 다른 곳에서 이미 마이크를 쓰는 중
  | 'failed' // 그 밖의 실패

export type MicStopReason = AudioStopReason | 'user' | 'no-permission'

/** 권한은 그대로이고 잠깐 멈춘 경우. 이때만 결과를 남기고, 그 밖에는 결과까지 버린다. */
const KEEPS_RESULT: readonly MicStopReason[] = ['user', 'tab-hidden']

/** 화면 숫자를 바꾸는 간격. 수집은 이 간격과 상관없이 계속된다. */
export const REFRESH_MS = 200
/** 이 시간 동안 샘플이 하나도 오지 않으면 연결이 끊긴 것으로 본다. */
export const STALL_MS = 5000

export interface MicState {
  readonly status: 'idle' | 'starting' | 'listening'
  /** 브라우저가 실제로 적용한 설정. 연결하기 전에는 null이다. */
  readonly processing: MicProcessing | null
  readonly sampleRateHz: number | null
  readonly startedAt: UtcMs | null
  /** 음량, 피크, 소음 유형 같은 계산 결과. 샘플이 들어오기 전에는 null이다. */
  readonly snapshot: SignalSnapshot | null
  /** 화면에 파형을 그릴 때만 쓰는 가장 최근 조각. 측정을 멈추면 지운다. */
  readonly waveform: Float32Array | null
  readonly stopReason: MicStopReason | null
  readonly problem: MicProblem | null
}

const EMPTY: MicState = {
  status: 'idle',
  processing: null,
  sampleRateHz: null,
  startedAt: null,
  snapshot: null,
  waveform: null,
  stopReason: null,
  problem: null,
}

/** 탭이 가려졌는지 알려 주는 것. 브라우저에서는 document다. */
type PageVisibility = Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>

export interface MicMeterOptions {
  readonly occupancy: AudioOccupancy
  readonly clock: Clock
  /** 테스트에서 가짜 장치를 넣는다. 지원하지 않으면 null을 돌려준다. */
  readonly environment?: () => MicEnvironment | null
  readonly page?: PageVisibility | null
  readonly refreshMs?: number
}

export interface MicMeter {
  getState(): MicState
  subscribe(listener: () => void): Unsubscribe
  /** 반드시 사용자가 누른 순간에 부른다. 이미 연결 중이거나 측정 중이면 아무것도 하지 않는다. */
  start(): Promise<void>
  stop(reason?: MicStopReason): void
}

/** 켜져 있는 측정 한 번이 붙잡고 있는 자원. */
interface Run {
  readonly lease: AudioLease
  context: AudioContext | null
  stream: MediaStream | null
  source: MediaStreamAudioSourceNode | null
  collector: AudioWorkletNode | null
  analyzer: SignalAnalyzer | null
  latest: Float32Array | null
  lastSampleAt: UtcMs
  timer: ReturnType<typeof setInterval> | undefined
}

function stopTracks(stream: MediaStream): void {
  for (const track of stream.getTracks()) {
    track.onended = null
    track.stop()
  }
}

/** 새 브라우저는 반향 제거 방식을 글자로 알려 주기도 한다. 글자가 있으면 켜진 것이다. */
function appliedSetting(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value
  return typeof value === 'string' ? true : null
}

/** 브라우저가 알려 준 오류 이름을 안내할 종류로 바꾼다. */
function problemOf(error: unknown): MicProblem {
  switch ((error as { name?: unknown } | null)?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'denied'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'no-device'
    case 'NotReadableError':
    case 'AbortError':
      return 'unreadable'
    default:
      return 'failed'
  }
}

export function createMicMeter({
  occupancy,
  clock,
  environment = browserMicEnvironment,
  page = typeof document === 'undefined' ? null : document,
  refreshMs = REFRESH_MS,
}: MicMeterOptions): MicMeter {
  let state = EMPTY
  let run: Run | null = null
  const listeners = new Set<() => void>()

  function update(patch: Partial<MicState>) {
    state = { ...state, ...patch }
    listeners.forEach((listener) => listener())
  }

  const onVisibility = () => {
    if (page?.visibilityState === 'hidden') stop('tab-hidden')
  }

  /** 마이크를 가장 먼저 끄고 나머지 자원과 점유를 돌려준다. */
  function release(target: Run) {
    clearInterval(target.timer)
    page?.removeEventListener('visibilitychange', onVisibility)
    if (target.stream) stopTracks(target.stream)
    if (target.collector) {
      target.collector.port.onmessage = null
      target.collector.disconnect()
    }
    target.source?.disconnect()
    // 분석기와 파형에는 원본 조각이 잠깐 남아 있으므로 함께 놓아준다.
    target.analyzer = null
    target.latest = null
    void target.context?.close().catch(() => {})
    target.lease.release()
  }

  /** 측정을 끝낸다. keep이면 마지막 샘플까지 계산한 결과를 남긴다. */
  function finish(keep: boolean, stopReason: MicStopReason | null, problem: MicProblem | null) {
    const target = run
    if (!target) return
    run = null
    const last = keep ? target.analyzer?.snapshot() : undefined
    release(target)
    const result = last && last.sampleCount > 0 ? { snapshot: last } : { ...EMPTY }
    update({ ...result, status: 'idle', waveform: null, stopReason, problem })
  }

  function stop(reason: MicStopReason = 'user') {
    const keep = KEEPS_RESULT.includes(reason)
    if (run) finish(keep, reason, null)
    // 이미 멈춘 뒤에 권한이 끝나면 남아 있던 결과를 버린다.
    else if (!keep && state.snapshot) update({ ...EMPTY, stopReason: reason })
  }

  async function start(): Promise<void> {
    if (run) return

    const held = occupancy.acquire('microphone', stop)
    if (!held.ok) {
      update({ stopReason: null, problem: held.heldBy === 'playback' ? 'playback' : 'busy' })
      return
    }
    const mine: Run = {
      lease: held.lease,
      context: null,
      stream: null,
      source: null,
      collector: null,
      analyzer: null,
      latest: null,
      lastSampleAt: clock.now(),
      timer: undefined,
    }
    run = mine
    update({ ...EMPTY, status: 'starting' })
    page?.addEventListener('visibilitychange', onVisibility)

    try {
      const devices = environment()
      if (!devices) return finish(false, null, 'unsupported')
      // Safari는 사용자가 누른 순간에 만든 오디오 장치만 켜 준다. 그래서 허용을 기다리기 전에 만든다.
      const context = devices.createContext()
      mine.context = context
      void context.resume().catch(() => {})

      const stream = await devices.getUserMedia(MIC_CONSTRAINTS)
      // 허용 창이 떠 있는 동안 멈췄다면 방금 켜진 마이크를 바로 끈다.
      if (run !== mine) return stopTracks(stream)
      mine.stream = stream
      const [track] = stream.getAudioTracks()
      if (!track) return finish(false, null, 'no-device')
      track.onended = () => {
        if (run === mine) finish(true, null, 'disconnected')
      }

      await devices.loadCollector(context)
      if (run !== mine) return

      const analyzer = new SignalAnalyzer({ sampleRateHz: context.sampleRate })
      const source = context.createMediaStreamSource(stream)
      const collector = devices.createCollector(context)
      mine.analyzer = analyzer
      mine.source = source
      mine.collector = collector
      // 수집: 조각이 올 때마다 분석기에 넣기만 한다.
      collector.port.onmessage = (event: MessageEvent<Float32Array>) => {
        if (run !== mine) return
        try {
          analyzer.push(event.data)
        } catch {
          return finish(false, null, 'failed')
        }
        mine.latest = event.data
        mine.lastSampleAt = clock.now()
      }
      source.connect(collector)
      mine.lastSampleAt = clock.now()
      // 화면 갱신: 정해 둔 간격으로만 결과를 계산해 알린다.
      mine.timer = setInterval(() => {
        if (clock.now() - mine.lastSampleAt > STALL_MS) return finish(true, null, 'disconnected')
        if (mine.latest) update({ snapshot: analyzer.snapshot(), waveform: mine.latest })
      }, refreshMs)

      const settings: Partial<Record<keyof MicProcessing, unknown>> = track.getSettings()
      update({
        status: 'listening',
        startedAt: clock.now(),
        sampleRateHz: context.sampleRate,
        processing: {
          autoGainControl: appliedSetting(settings.autoGainControl),
          echoCancellation: appliedSetting(settings.echoCancellation),
          noiseSuppression: appliedSetting(settings.noiseSuppression),
        },
      })
    } catch (error) {
      if (run === mine) finish(false, null, problemOf(error))
    }
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    start,
    stop,
  }
}

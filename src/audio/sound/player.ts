// 집중 사운드 재생기. 화면과 분리되어 있어 React 없이도 검사할 수 있다.
//
// 지키는 것
// - 누르기 전에는 AudioContext를 만들지 않는다.
// - 소리를 켜기 전에 오디오 점유를 얻는다. 마이크와 동시에 켜지지 않는다.
// - 사용자가 바꾸거나 멈추면 짧게 줄이고, 외출·퇴실·탭 숨김 같은 일에는 바로 끊는다.
// - 멈춘 뒤에는 노드를 해제하고, 자동으로 다시 켜지 않는다.
import {
  MAX_USE_MINUTES,
  PREVIEW_MAX_SECONDS,
  type AudioLease,
  type AudioOccupancy,
  type AudioStopReason,
  type Clock,
  type Unsubscribe,
} from '@/contracts'
import { DEFAULT_SEED, renderNoise, type SoundKind } from './noise'

/** 미리듣기는 최대 10초, 연속 재생은 권한이 있는 회원만 쓴다. 권한 판정은 부르는 쪽이 한다. */
export type PlayMode = 'preview' | 'continuous'

export type SoundStopReason = AudioStopReason | 'user' | 'preview-end' | 'timer-end' | 'no-permission'

export type SoundProblem =
  | 'microphone' // 마이크를 쓰는 중
  | 'busy' // 다른 곳에서 이미 재생 중
  | 'unsupported' // Web Audio API가 없음
  | 'failed' // 그 밖의 재생 실패

export interface SoundState {
  readonly status: 'idle' | 'playing' | 'paused'
  readonly mode: PlayMode | null
  readonly kind: SoundKind
  /** 0~1. 실제 음압(dB)이 아니라 출력 크기의 비율이다. */
  readonly volume: number
  readonly muted: boolean
  /** 연속 재생의 타이머(분). 없으면 null. */
  readonly timerMinutes: number | null
  readonly stopReason: SoundStopReason | null
  readonly problem: SoundProblem | null
}

export const FADE_SECONDS = 0.15
/** 처음 음량은 낮게 둔다. */
export const DEFAULT_VOLUME = 0.2
/** 출력 상한의 처음 값. 최대보다 5dB 낮다(진폭 약 0.56배). */
export const DEFAULT_CEILING = 10 ** (-5 / 20)
export const TIMER_PRESETS = [25, 50, 90] as const
export const MAX_TIMER_MINUTES = MAX_USE_MINUTES

const FADE_MS = FADE_SECONDS * 1000
/** 사용자 조작으로 생긴 정지는 짧게 줄이며 멈춘다. 나머지는 바로 끊는다. */
const GENTLE_STOPS: readonly SoundStopReason[] = ['user', 'preview-end', 'timer-end']

/** 탭이 가려졌는지 알려 주는 것. 브라우저에서는 document다. */
type PageVisibility = Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>

export interface SoundPlayerOptions {
  readonly occupancy: AudioOccupancy
  readonly clock: Clock
  /** 테스트에서 가짜 오디오 장치를 넣는다. 지원하지 않으면 null. */
  readonly createContext?: () => AudioContext | null
  readonly page?: PageVisibility | null
  readonly seed?: number
}

export interface SoundPlayer {
  getState(): SoundState
  subscribe(listener: () => void): Unsubscribe
  /** 멈출 때까지 남은 시간(ms). 재생 중이 아니거나 제한이 없으면 null. */
  remainingMs(): number | null
  /** 반드시 사용자가 누른 순간에 부른다. 일시정지 상태면 이어서 재생한다. */
  play(mode: PlayMode): void
  pause(): void
  stop(reason?: SoundStopReason): void
  setKind(kind: SoundKind): void
  setVolume(volume: number): void
  setMuted(muted: boolean): void
  /** 출력 상한(0~1). 연령 버튼 같은 바깥 설정이 바꾼다. */
  setCeiling(ceiling: number): void
  /** 1~720분의 정수나 null(타이머 없음). 다른 값은 거절하고 false를 준다. */
  setTimer(minutes: number | null): boolean
}

/** 소리 하나를 내는 노드 묶음. */
interface Voice {
  readonly source: AudioBufferSourceNode
  readonly gain: GainNode
}

function browserContext(): AudioContext | null {
  return typeof AudioContext === 'undefined' ? null : new AudioContext()
}

function dispose({ source, gain }: Voice): void {
  source.stop()
  source.disconnect()
  gain.disconnect()
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

export function createSoundPlayer({
  occupancy,
  clock,
  createContext = browserContext,
  page = typeof document === 'undefined' ? null : document,
  seed = DEFAULT_SEED,
}: SoundPlayerOptions): SoundPlayer {
  let state: SoundState = {
    status: 'idle',
    mode: null,
    kind: 'pink',
    volume: DEFAULT_VOLUME,
    muted: false,
    timerMinutes: null,
    stopReason: null,
    problem: null,
  }
  const listeners = new Set<() => void>()
  const samples = new Map<string, Float32Array<ArrayBuffer>>() // 한 번 만든 소리는 다시 쓴다
  /** 줄어드는 중인 소리를 당장 정리하는 함수. */
  const fading = new Set<() => void>()
  let ceiling = DEFAULT_CEILING
  let lease: AudioLease | null = null
  let context: AudioContext | null = null
  let voice: Voice | null = null
  let playedMs = 0 // 이번 재생 전까지 들은 시간
  let runningSince: number | null = null
  let endTimer: ReturnType<typeof setTimeout> | undefined

  function update(patch: Partial<SoundState>) {
    state = { ...state, ...patch }
    listeners.forEach((listener) => listener())
  }

  const level = () => (state.muted ? 0 : state.volume * ceiling)
  const elapsedMs = () => playedMs + (runningSince === null ? 0 : clock.now() - runningSince)

  function remainingMs(): number | null {
    if (state.mode === null) return null
    const minutes = state.timerMinutes
    const limit = state.mode === 'preview' ? PREVIEW_MAX_SECONDS * 1000 : minutes === null ? null : minutes * 60_000
    return limit === null ? null : Math.max(0, limit - elapsedMs())
  }

  function samplesFor(sampleRate: number) {
    const key = `${state.kind}:${sampleRate}`
    const cached = samples.get(key) ?? renderNoise(state.kind, sampleRate, seed)
    samples.set(key, cached)
    return cached
  }

  /** 지금 종류의 소리를 0에서부터 키우며 반복 재생한다. */
  function startVoice(target: AudioContext): Voice {
    const data = samplesFor(target.sampleRate)
    const buffer = target.createBuffer(1, data.length, target.sampleRate)
    buffer.copyToChannel(data, 0)

    const source = target.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const gain = target.createGain()
    gain.gain.setValueAtTime(0, target.currentTime)
    gain.gain.linearRampToValueAtTime(level(), target.currentTime + FADE_SECONDS)
    source.connect(gain)
    gain.connect(target.destination)
    source.start(0, (elapsedMs() / 1000) % (data.length / target.sampleRate))
    return { source, gain }
  }

  /** 소리를 짧게 줄인 뒤 노드를 해제한다. */
  function fadeAway(old: Voice, target: AudioContext, after?: () => void) {
    const now = target.currentTime
    old.gain.gain.cancelScheduledValues(now)
    old.gain.gain.setValueAtTime(old.gain.gain.value, now)
    old.gain.gain.linearRampToValueAtTime(0, now + FADE_SECONDS)
    old.source.stop(now + FADE_SECONDS)

    const release = () => {
      clearTimeout(timer)
      fading.delete(release)
      dispose(old)
      after?.()
    }
    const timer = setTimeout(release, FADE_MS)
    fading.add(release)
  }

  const flush = () => fading.forEach((release) => release())

  /** 제한 시간(미리듣기 10초, 타이머)이 있으면 끝나는 때를 예약한다. */
  function scheduleEnd() {
    clearTimeout(endTimer)
    const left = remainingMs()
    if (left === null || !voice || !context) return
    // 화면 타이머가 늦게 불려도 소리는 끊기도록 오디오 시계에도 예약한다.
    voice.source.stop(context.currentTime + left / 1000)
    const reason = state.mode === 'preview' ? 'preview-end' : 'timer-end'
    endTimer = setTimeout(() => stop(reason), Math.max(0, left - FADE_MS))
  }

  /** 재생 중인 소리를 새 소리로 바꾼다. 앞 소리는 줄어들며 사라진다. */
  function replaceVoice() {
    if (state.status !== 'playing' || !context || !voice) return
    // 빠르게 여러 번 바꿔도 줄어드는 소리가 쌓이지 않는다.
    flush()
    fadeAway(voice, context)
    voice = startVoice(context)
    scheduleEnd()
  }

  const onVisibility = () => {
    if (page?.visibilityState === 'hidden') stop('tab-hidden')
  }

  /** 타이머, 노드, 장치, 점유를 모두 돌려준다. */
  function releaseAll(immediate: boolean) {
    clearTimeout(endTimer)
    page?.removeEventListener('visibilitychange', onVisibility)
    const oldContext = context
    const oldVoice = voice
    context = null
    voice = null
    flush()

    const close = () => void oldContext?.close()
    if (!immediate && oldVoice && oldContext) fadeAway(oldVoice, oldContext, close)
    else {
      if (oldVoice) dispose(oldVoice)
      close()
    }

    lease?.release()
    lease = null
    playedMs = 0
    runningSince = null
  }

  function stop(reason: SoundStopReason = 'user') {
    const immediate = !GENTLE_STOPS.includes(reason)
    if (state.status === 'idle') {
      if (immediate) flush()
      return
    }
    releaseAll(immediate)
    update({ status: 'idle', mode: null, stopReason: reason, problem: null })
  }

  function fail(problem: SoundProblem) {
    releaseAll(true)
    update({ status: 'idle', mode: null, stopReason: null, problem })
  }

  function play(mode: PlayMode): void {
    if (state.status === 'playing') return

    if (state.status === 'idle') {
      const result = occupancy.acquire('playback', stop)
      if (!result.ok) {
        update({ stopReason: null, problem: result.heldBy === 'microphone' ? 'microphone' : 'busy' })
        return
      }
      lease = result.lease
    }

    try {
      context ??= createContext()
      if (!context) return fail('unsupported')
      // 브라우저가 소리를 잠가 두었으면 사용자가 누른 지금 푼다.
      const opened = context
      void opened.resume().catch(() => {
        // 그사이에 이미 멈췄다면 그 정지 이유를 덮어쓰지 않는다.
        if (context === opened) fail('failed')
      })
      // 미리듣기와 연속 재생은 시간을 따로 센다.
      if (mode !== state.mode) playedMs = 0
      voice = startVoice(context)
    } catch {
      return fail('failed')
    }

    runningSince = clock.now()
    update({ status: 'playing', mode, stopReason: null, problem: null })
    page?.addEventListener('visibilitychange', onVisibility)
    scheduleEnd()
  }

  function applyLevel() {
    if (!voice || !context) return
    const now = context.currentTime
    voice.gain.gain.cancelScheduledValues(now)
    voice.gain.gain.setValueAtTime(voice.gain.gain.value, now)
    voice.gain.gain.linearRampToValueAtTime(level(), now + 0.05)
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    remainingMs,
    play,
    stop,

    pause() {
      if (state.status !== 'playing' || !context || !voice) return
      // 점유는 그대로 둔다. 그래야 외출, 퇴실 같은 정지가 일시정지 상태에도 닿는다.
      playedMs = elapsedMs()
      runningSince = null
      clearTimeout(endTimer)
      flush()
      fadeAway(voice, context)
      voice = null
      update({ status: 'paused' })
    },

    setKind(kind) {
      if (kind === state.kind) return
      update({ kind })
      replaceVoice()
    },

    setVolume(volume) {
      if (!Number.isFinite(volume)) return
      update({ volume: clamp01(volume) })
      applyLevel()
    },

    setMuted(muted) {
      update({ muted })
      applyLevel()
    },

    setCeiling(next) {
      if (!Number.isFinite(next)) return
      ceiling = clamp01(next)
      applyLevel()
    },

    setTimer(minutes) {
      const valid = minutes === null || (Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_TIMER_MINUTES)
      if (!valid) return false
      update({ timerMinutes: minutes })
      // 연속 재생 중이면 새 타이머를 지금부터 센다. 미리듣기의 10초는 바뀌지 않는다.
      if (state.mode === 'continuous') {
        playedMs = 0
        if (state.status === 'playing') {
          runningSince = clock.now()
          replaceVoice()
        }
      }
      return true
    },
  }
}

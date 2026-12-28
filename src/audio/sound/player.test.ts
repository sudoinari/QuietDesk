import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { systemClock, type AudioStopReason } from '@/contracts'
import { createAudioOccupancy } from '@/audio/occupancy'
import { createFakeAudio } from './fakeAudio'
import { DEFAULT_CEILING, DEFAULT_VOLUME, createSoundPlayer } from './player'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

function setup() {
  const audio = createFakeAudio()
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
  const player = createSoundPlayer({ occupancy, clock: systemClock, createContext: audio.create, page })
  const hideTab = () => {
    page.visibilityState = 'hidden'
    onVisibility()
  }
  return { audio, occupancy, player, hideTab }
}

describe('재생 시작', () => {
  it('누르기 전에는 장치를 만들지 않고, 처음 음량은 낮다', () => {
    const { audio, occupancy, player } = setup()
    expect(audio.contexts).toHaveLength(0)
    expect(occupancy.current()).toBeNull()

    player.play('preview')
    expect(audio.activeGraphs()).toBe(1)
    expect(audio.sources[0].loop).toBe(true)
    expect(occupancy.current()).toBe('playback')
    expect(audio.level()).toBeCloseTo(DEFAULT_VOLUME * DEFAULT_CEILING)
  })

  it('마이크를 쓰는 중이면 켜지 않는다', () => {
    const { audio, occupancy, player } = setup()
    occupancy.acquire('microphone', () => {})
    player.play('continuous')
    expect(player.getState()).toMatchObject({ status: 'idle', problem: 'microphone' })
    expect(audio.contexts).toHaveLength(0)
  })

  it('Web Audio가 없으면 알리고 점유를 돌려준다', () => {
    const occupancy = createAudioOccupancy()
    const player = createSoundPlayer({ occupancy, clock: systemClock, createContext: () => null, page: null })
    player.play('preview')
    expect(player.getState()).toMatchObject({ status: 'idle', problem: 'unsupported' })
    expect(occupancy.current()).toBeNull()
  })
})

describe('미리듣기 10초', () => {
  it('10초에 멈추고 노드와 장치를 해제한다', () => {
    const { audio, occupancy, player } = setup()
    player.play('preview')
    expect(audio.sources[0].stopAt).toBe(10)

    vi.advanceTimersByTime(9_800)
    expect(player.getState().status).toBe('playing')
    vi.advanceTimersByTime(200)

    expect(player.getState()).toMatchObject({ status: 'idle', stopReason: 'preview-end' })
    expect(audio.activeGraphs()).toBe(0)
    expect(audio.contexts[0].closed).toBe(true)
    expect(occupancy.current()).toBeNull()
  })

  it('일시정지와 종류 바꾸기로 10초가 늘지 않는다', () => {
    const { audio, player } = setup()
    player.play('preview')
    vi.advanceTimersByTime(4_000)
    player.pause()
    vi.advanceTimersByTime(60_000)
    expect(audio.activeGraphs()).toBe(0)
    expect(player.remainingMs()).toBe(6_000)

    player.play('preview')
    player.setKind('white')
    player.setTimer(90)
    vi.advanceTimersByTime(6_000)
    expect(player.getState()).toMatchObject({ status: 'idle', stopReason: 'preview-end' })
  })
})

describe('연속 재생과 타이머', () => {
  it('타이머가 없으면 계속 재생하고, 25분 타이머는 25분에 멈춘다', () => {
    const { player } = setup()
    player.play('continuous')
    vi.advanceTimersByTime(2 * 60 * 60_000)
    expect(player.getState().status).toBe('playing')
    expect(player.remainingMs()).toBeNull()

    expect(player.setTimer(25)).toBe(true)
    vi.advanceTimersByTime(25 * 60_000 - 1_000)
    expect(player.remainingMs()).toBe(1_000)
    vi.advanceTimersByTime(1_000)
    expect(player.getState()).toMatchObject({ status: 'idle', stopReason: 'timer-end' })
  })

  it('일시정지한 시간은 타이머에서 빼지 않는다', () => {
    const { player } = setup()
    player.setTimer(1)
    player.play('continuous')
    vi.advanceTimersByTime(40_000)
    player.pause()
    vi.advanceTimersByTime(300_000)
    player.play('continuous')
    expect(player.remainingMs()).toBe(20_000)
  })

  it('1~720분의 정수가 아니면 거절한다', () => {
    const { player } = setup()
    for (const value of [0, -5, 1.5, 721, Number.NaN]) expect(player.setTimer(value)).toBe(false)
    expect(player.getState().timerMinutes).toBeNull()
    expect(player.setTimer(720)).toBe(true)
  })
})

describe('바꾸기와 음량', () => {
  it('연달아 바꿔도 활성 그래프가 하나다', () => {
    const { audio, player } = setup()
    player.play('continuous')
    for (const kind of ['white', 'brown', 'rain', 'pink', 'white'] as const) player.setKind(kind)
    // 줄어드는 소리 하나와 새 소리 하나를 넘지 않는다.
    expect(audio.activeGraphs()).toBe(2)
    vi.advanceTimersByTime(200)
    expect(audio.activeGraphs()).toBe(1)
    expect(audio.contexts).toHaveLength(1)
  })

  it('음소거, 음량, 상한이 출력 크기에 반영된다', () => {
    const { audio, player } = setup()
    player.play('continuous')
    player.setVolume(1)
    player.setCeiling(1)
    expect(audio.level()).toBe(1)
    player.setMuted(true)
    expect(audio.level()).toBe(0)
    player.setMuted(false)
    player.setVolume(5)
    expect(player.getState().volume).toBe(1)
  })

  it('사용자가 멈추면 짧게 줄인 뒤 해제하고, 바로 다시 켤 수 있다', () => {
    const { audio, player } = setup()
    player.play('continuous')
    player.stop()
    expect(audio.activeGraphs()).toBe(1)
    player.play('continuous')
    vi.advanceTimersByTime(200)
    expect(audio.activeGraphs()).toBe(1)
    expect(audio.contexts.map((context) => context.closed)).toEqual([true, false])
  })
})

describe('바로 멈춰야 하는 일', () => {
  const reasons: AudioStopReason[] = ['outing', 'checkout', 'expired', 'signed-out', 'seat-moved', 'page-left']

  it.each(reasons)('%s: 곧바로 해제하고 다시 켜지 않는다', (reason) => {
    const { audio, occupancy, player } = setup()
    player.play('continuous')
    occupancy.stopAll(reason)

    expect(player.getState()).toMatchObject({ status: 'idle', stopReason: reason })
    expect(audio.activeGraphs()).toBe(0)
    expect(audio.contexts[0].closed).toBe(true)
    vi.advanceTimersByTime(60 * 60_000)
    expect(audio.sources).toHaveLength(1)
  })

  it('탭이 가려지면 멈춘다. 일시정지 상태도 끝난다', () => {
    const { audio, occupancy, player, hideTab } = setup()
    player.play('continuous')
    player.pause()
    hideTab()
    expect(player.getState()).toMatchObject({ status: 'idle', stopReason: 'tab-hidden' })
    expect(audio.activeGraphs()).toBe(0)
    expect(occupancy.current()).toBeNull()
  })
})

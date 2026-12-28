import { describe, expect, it, vi } from 'vitest'
import { createAudioOccupancy } from './occupancy'

describe('오디오 점유', () => {
  it('소리가 재생 중이면 마이크를 켤 수 없고, 멈추면 켤 수 있다', () => {
    const audio = createAudioOccupancy()
    const playback = audio.acquire('playback', vi.fn())
    if (!playback.ok) throw new Error('첫 점유는 성공해야 한다')

    expect(audio.acquire('microphone', vi.fn())).toEqual({ ok: false, heldBy: 'playback' })
    playback.lease.release()
    expect(audio.acquire('microphone', vi.fn()).ok).toBe(true)
  })

  it('같은 용도를 두 번 시작할 수 없다', () => {
    const audio = createAudioOccupancy()
    audio.acquire('microphone', vi.fn())
    expect(audio.acquire('microphone', vi.fn()).ok).toBe(false)
  })

  it('stopAll은 이유를 한 번만 알리고 점유를 비운다', () => {
    const audio = createAudioOccupancy()
    const onStop = vi.fn()
    const result = audio.acquire('microphone', onStop)
    audio.stopAll('outing')
    audio.stopAll('checkout')

    expect(onStop).toHaveBeenCalledTimes(1)
    expect(onStop).toHaveBeenCalledWith('outing')
    expect(audio.current()).toBeNull()
    expect(result.ok && result.lease.isActive()).toBe(false)
  })

  it('예전 표를 늦게 돌려줘도 새 점유가 풀리지 않는다', () => {
    const audio = createAudioOccupancy()
    const old = audio.acquire('playback', vi.fn())
    audio.stopAll('page-left')
    audio.acquire('microphone', vi.fn())
    if (old.ok) old.lease.release()
    expect(audio.current()).toBe('microphone')
  })
})

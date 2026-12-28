// 고른 자리에서 들릴 소리를 가상으로 만들어, 스피커를 켰을 때와 껐을 때를 비교해 듣는다.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useServices } from '@/app/services'
import type { AudioLease, SeatId } from '@/contracts'
import { Button } from '@/ui'
import { NOISES, playNoises, type NoiseId } from './seatNoise'

/** 귀에 부담이 없도록 전체 크기를 낮게 둔다. */
const MASTER = 0.35

export function SeatSounds({ seat, speaker, onSpeaker }: { seat: SeatId; speaker: boolean; onSpeaker: (on: boolean) => void }) {
  const { audio } = useServices()
  const player = useRef<ReturnType<typeof playNoises> | null>(null)
  const lease = useRef<AudioLease | null>(null)
  const [playing, setPlaying] = useState(false)
  const [off, setOff] = useState<ReadonlySet<NoiseId>>(new Set())
  const [problem, setProblem] = useState<string | null>(null)

  const stop = useCallback(() => {
    player.current?.close()
    player.current = null
    lease.current?.release()
    lease.current = null
    setPlaying(false)
  }, [])
  useEffect(() => stop, [stop])
  useEffect(() => {
    player.current?.setLevels(speaker, off)
  }, [speaker, off, playing])

  function start() {
    if (typeof AudioContext === 'undefined') return setProblem('이 브라우저에서는 소리를 만들 수 없어요.')
    const acquired = audio.acquire('playback', stop)
    if (!acquired.ok) return setProblem('마이크 측정이나 다른 소리를 먼저 꺼 주세요.')
    lease.current = acquired.lease
    player.current = playNoises(new AudioContext(), MASTER)
    setProblem(null)
    setPlaying(true)
  }

  const toggle = (id: NoiseId) => setOff((now) => {
    const next = new Set(now)
    if (!next.delete(id)) next.add(id)
    return next
  })

  return (
    <section aria-label="자리에서 들리는 소리" className="seat-sounds">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-bold">{seat}에서 들리는 소리</h3>
        <Button variant={playing ? 'secondary' : 'primary'} onClick={playing ? stop : start}>
          {playing ? '소리 끄기' : '소리 들어 보기'}
        </Button>
      </div>
      <button type="button" role="switch" aria-checked={speaker} className="seat-speaker" onClick={() => onSpeaker(!speaker)}>
        <span aria-hidden="true" className="seat-speaker-knob" />
        QuietDesk 스피커 {speaker ? '켜짐' : '꺼짐'}
      </button>
      <ul className="seat-noises">
        {NOISES.map((noise) => {
          const audible = !off.has(noise.id)
          const size = audible ? noise.level * (speaker ? noise.remain : 1) : 0
          return (
            <li key={noise.id}>
              <button type="button" aria-pressed={audible} onClick={() => toggle(noise.id)}>
                <span>{noise.name}<small> · {noise.where}</small></span>
                <span aria-hidden="true" className="seat-meter" data-playing={playing}>
                  <i style={{ width: `${size * 100}%` }} />
                </span>
                <small>{speaker ? `약 ${Math.round((1 - noise.remain) * 100)}% 감소` : audible ? '그대로' : '끔'}</small>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="text-sm text-muted">
        일정하고 낮은 소리는 많이 줄고, 펜처럼 갑자기 나는 소리는 상대적으로 덜 줄어요.
        이어폰을 끼면 방향이 더 잘 느껴져요.
      </p>
      {problem && <p role="alert" className="font-semibold text-danger">{problem}</p>}
    </section>
  )
}

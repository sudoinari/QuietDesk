// 미리듣기는 회원의 연속 재생과 분리한다. 두 기능과 마이크는 같은 오디오 점유 규칙을 따른다.
import { useEffect, useId, useState, useSyncExternalStore } from 'react'
import { useServices } from '@/app/services'
import { SOUND_KINDS, SOUND_LABELS, useFocusSound, type FocusSoundOptions } from '@/audio/sound'
import { PREVIEW_MAX_SECONDS } from '@/contracts'
import { Button } from '@/ui'

// 배경음의 종류를 구분하는 선 그림이다. 실제 신호를 나타내는 그래프는 아니다.
const icons = {
  white: 'M2 12h2m2-5v10m3-13v16m3-12v8m3-13v18m3-14v10m2-5h2',
  pink: 'M3 7v10M6 3v18M9 6v12m3-9v6m3-8v10m3-7v4m3-3v2',
  brown: 'M2 9q5-6 10 0t10 0M2 15q5-6 10 0t10 0',
  rain: 'M6 15a4 4 0 1 1 0-8 6 6 0 0 1 11.5 1A3.5 3.5 0 1 1 18 15M9 14l-2 5m6-5-3 8m7-8-2 5',
}

const problems = {
  microphone: '측정을 중지한 뒤 들어 보세요.',
  busy: '집중 사운드를 정지한 뒤 들어 보세요.',
  unsupported: '이 브라우저에서는 배경음을 만들 수 없어요.',
  failed: '소리를 켜지 못했어요. 다시 눌러 주세요.',
}

export function Preview(props: FocusSoundOptions) {
  const name = useId()
  const { audio } = useServices()
  const occupied = useSyncExternalStore(audio.subscribe, audio.current)
  const { player, state } = useFocusSound(props)
  const playing = state.status === 'playing'
  const idle = state.status === 'idle'
  const blocked = idle && occupied !== null

  // 남은 시간만 갱신한다. 실제 10초 제한과 일시정지 시간은 공용 재생기가 관리한다.
  const [, tick] = useState(0)
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => tick((n) => n + 1), 250)
    return () => window.clearInterval(timer)
  }, [playing])

  const remaining = player.remainingMs()
  const volume = Math.round(state.volume * 100)
  const status = blocked
    ? problems[occupied === 'microphone' ? 'microphone' : 'busy']
    : state.problem
      ? problems[state.problem]
      : playing
        ? '미리듣기 중이에요.'
        : !idle
          ? '일시정지했어요.'
          : state.stopReason === 'preview-end'
            ? '미리듣기가 끝났어요.'
            : state.stopReason ? '미리듣기를 멈췄어요.' : ''

  return (
    <div className="min-w-0 space-y-4">
      <fieldset>
        <legend className="mb-3 font-semibold">배경음 선택</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SOUND_KINDS.map((kind) => (
            <label key={kind} className="exp-sound">
              <input
                className="sr-only"
                type="radio"
                name={name}
                checked={state.kind === kind}
                onChange={() => player.setKind(kind)}
              />
              <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
                <path d={icons[kind]} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none" />
              </svg>
              {SOUND_LABELS[kind]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={blocked} onClick={playing ? player.pause : () => player.play('preview')}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
            <path d={playing ? 'M3 2h4v12H3zm6 0h4v12H9z' : 'M3 1l12 7-12 7z'} />
          </svg>
          {playing ? '일시정지' : idle ? `${PREVIEW_MAX_SECONDS}초 미리듣기` : '이어서 듣기'}
        </Button>
        <Button variant="secondary" disabled={idle} onClick={() => player.stop()}>정지</Button>
        {remaining !== null && <span className="text-sm tabular-nums">남은 시간 {Math.ceil(remaining / 1000)}초</span>}
      </div>
      <div className="flex items-center gap-3">
        <label className="flex min-w-0 flex-1 items-center gap-3">
          <span className="font-semibold whitespace-nowrap">음량</span>
          <input
            className="h-11 min-w-0 flex-1 accent-brand"
            type="range"
            min={0}
            max={100}
            value={volume}
            aria-valuetext={`${volume}%`}
            onChange={(event) => player.setVolume(Number(event.target.value) / 100)}
          />
          <span aria-hidden="true" className="w-11 text-right tabular-nums">{volume}%</span>
        </label>
        <Button variant="plain" aria-pressed={state.muted} onClick={() => player.setMuted(!state.muted)}>
          음소거
        </Button>
      </div>
      <p role="status" className="text-sm text-muted">
        {status} {state.muted && '음소거 상태예요.'}
      </p>
    </div>
  )
}

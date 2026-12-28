// 집중 사운드 조작 화면. 체험 화면이 그대로 가져다 쓴다.
import { useEffect, useId, useState, type FormEvent } from 'react'
import { PREVIEW_MAX_SECONDS, type DenyReason } from '@/contracts'
import { SOUND_KINDS, SOUND_LABELS } from './noise'
import { MAX_TIMER_MINUTES, TIMER_PRESETS, type SoundPlayer, type SoundProblem, type SoundState, type SoundStopReason } from './player'
import { useFocusSound, type FocusSoundOptions } from './useFocusSound'

const DENY_TEXT: Readonly<Record<DenyReason, string>> = {
  'signed-out': '로그인하고 입실한 뒤 스피커를 빌리면 이어서 들을 수 있어요.',
  'not-checked-in': '입실하고 스피커를 빌리면 이어서 들을 수 있어요.',
  away: '외출 중에는 미리듣기만 할 수 있어요.',
  'no-speaker': '스피커를 빌리면 이어서 들을 수 있어요.',
  'not-admin': '',
}

const STOP_TEXT: Readonly<Record<SoundStopReason, string>> = {
  user: '정지했어요.',
  'preview-end': '미리듣기가 끝났어요.',
  'timer-end': '타이머가 끝나 소리를 멈췄어요.',
  outing: '외출을 시작해 소리를 멈췄어요.',
  checkout: '퇴실해 소리를 멈췄어요.',
  expired: '이용 시간이나 복귀 마감이 지나 소리를 멈췄어요.',
  'signed-out': '계정이 바뀌어 소리를 멈췄어요.',
  'seat-moved': '좌석을 옮겨 소리를 멈췄어요.',
  'page-left': '화면을 벗어나 소리를 멈췄어요.',
  'tab-hidden': '화면이 가려져 소리를 멈췄어요. 다시 들으려면 재생을 눌러 주세요.',
  'no-permission': '이용 상태가 바뀌어 소리를 멈췄어요.',
}

const PROBLEM_TEXT: Readonly<Record<SoundProblem, string>> = {
  microphone: '마이크를 쓰는 중이에요. 마이크를 끈 뒤 재생해 주세요.',
  busy: '다른 곳에서 소리를 재생하고 있어요.',
  unsupported: '이 브라우저에서는 소리를 만들 수 없어요.',
  failed: '소리를 켜지 못했어요. 다시 눌러 주세요.',
}

function statusText({ status, mode, stopReason, problem, muted }: SoundState): string {
  if (problem) return PROBLEM_TEXT[problem]
  if (status === 'paused') return '일시정지했어요.'
  if (status === 'playing') {
    const playing = mode === 'preview' ? '미리듣기 중이에요.' : '재생 중이에요.'
    return muted ? `${playing} 음소거 상태예요.` : playing
  }
  return stopReason ? STOP_TEXT[stopReason] : '재생을 누르기 전에는 소리가 나지 않아요.'
}

/** 남은 시간을 1:05:00 또는 24:59 모양으로 바꾼다. */
function formatRemaining(ms: number): string {
  const total = Math.ceil(ms / 1000)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = String(total % 60).padStart(2, '0')
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`
}

/** 재생 중에는 0.5초마다 다시 읽는다. 화면 읽기 프로그램이 매초 읽지 않게 알림 영역 밖에 둔다. */
function Remaining({ player, playing }: { player: SoundPlayer; playing: boolean }) {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!playing) return undefined
    const timer = window.setInterval(() => setTick((tick) => tick + 1), 500)
    return () => window.clearInterval(timer)
  }, [playing])

  const left = player.remainingMs()
  return left === null ? null : <p className="tabular-nums">남은 시간 {formatRemaining(left)}</p>
}

const choice = 'flex min-h-11 items-center gap-2'

function TimerField({ player, minutes }: { player: SoundPlayer; minutes: number | null }) {
  const name = useId()
  // 직접 넣은 시간이 남아 있으면 '직접 입력'이 선택된 채로 연다.
  const [custom, setCustom] = useState(() => minutes !== null && !(TIMER_PRESETS as readonly number[]).includes(minutes))
  const [draft, setDraft] = useState('')
  const [invalid, setInvalid] = useState(false)

  const choose = (value: number | null) => {
    setCustom(false)
    setInvalid(false)
    player.setTimer(value)
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setInvalid(!player.setTimer(draft.trim() === '' ? Number.NaN : Number(draft)))
  }

  return (
    <fieldset>
      <legend className="font-semibold">타이머</legend>
      <div className="flex flex-wrap gap-x-5">
        {[null, ...TIMER_PRESETS].map((value) => (
          <label key={value ?? 'none'} className={choice}>
            <input
              type="radio"
              name={name}
              className="size-4 accent-brand"
              checked={!custom && minutes === value}
              onChange={() => choose(value)}
            />
            {value === null ? '없음' : `${value}분`}
          </label>
        ))}
        <label className={choice}>
          <input type="radio" name={name} className="size-4 accent-brand" checked={custom} onChange={() => setCustom(true)} />
          직접 입력
        </label>
      </div>
      {custom && (
        <form noValidate onSubmit={submit} className="flex flex-wrap items-center gap-3">
          <label className={choice}>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_TIMER_MINUTES}
              value={draft}
              aria-invalid={invalid}
              onChange={(event) => setDraft(event.target.value)}
              className="min-h-11 w-28 rounded-md border border-line bg-white px-3"
            />
            분
          </label>
          <button type="submit" className="min-h-11 rounded-md border border-line px-4 font-semibold">
            타이머 설정
          </button>
          {invalid && (
            <p role="alert" className="w-full text-sm">
              1분부터 {MAX_TIMER_MINUTES}분까지 정수로 입력해 주세요.
            </p>
          )}
          {!invalid && minutes !== null && <p className="w-full text-sm">{minutes}분 타이머예요.</p>}
        </form>
      )}
    </fieldset>
  )
}

export function SoundPanel(props: FocusSoundOptions) {
  const { player, state, play, denyReason } = useFocusSound(props)
  const headingId = useId()
  const kindName = useId()
  const playing = state.status === 'playing'
  const playLabel = denyReason === null ? '재생' : `${PREVIEW_MAX_SECONDS}초 미리듣기`
  const secondary =
    'min-h-11 rounded-md border border-line px-4 font-semibold aria-disabled:opacity-40 aria-pressed:bg-wood'

  return (
    <section aria-labelledby={headingId} className="space-y-5">
      <div>
        <h2 id={headingId} className="text-2xl font-bold">
          집중 사운드
        </h2>
        <p className="mt-1 text-muted">
          {denyReason === null
            ? '입실한 동안 이어서 들을 수 있어요.'
            : `지금은 ${PREVIEW_MAX_SECONDS}초 미리듣기예요. ${DENY_TEXT[denyReason]}`}
        </p>
      </div>

      <fieldset>
        <legend className="font-semibold">소리 종류</legend>
        <div className="flex flex-wrap gap-x-5">
          {SOUND_KINDS.map((kind) => (
            <label key={kind} className={choice}>
              <input
                type="radio"
                name={kindName}
                className="size-4 accent-brand"
                checked={state.kind === kind}
                onChange={() => player.setKind(kind)}
              />
              {SOUND_LABELS[kind]}
            </label>
          ))}
        </div>
      </fieldset>

      {/* 누른 버튼이 비활성화되면 키보드 포커스를 잃으므로, 재생 버튼 하나가 일시정지를 겸한다. */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={playing ? player.pause : play}
          className="min-h-11 min-w-36 rounded-md bg-brand px-6 font-semibold text-white"
        >
          {playing ? '일시정지' : playLabel}
        </button>
        <button type="button" aria-disabled={state.status === 'idle'} onClick={() => player.stop()} className={secondary}>
          정지
        </button>
        <button type="button" aria-pressed={state.muted} onClick={() => player.setMuted(!state.muted)} className={secondary}>
          음소거
        </button>
      </div>

      <label className="flex min-h-11 max-w-md items-center gap-3">
        <span className="font-semibold">음량</span>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(state.volume * 100)}
          aria-valuetext={`${Math.round(state.volume * 100)}%`}
          onChange={(event) => player.setVolume(Number(event.target.value) / 100)}
          className="min-w-0 flex-1 accent-brand"
        />
        <span aria-hidden="true" className="w-12 text-right tabular-nums">
          {Math.round(state.volume * 100)}%
        </span>
      </label>

      {denyReason === null && <TimerField player={player} minutes={state.timerMinutes} />}

      <div>
        <p role="status">{statusText(state)}</p>
        <Remaining player={player} playing={playing} />
      </div>

      <p className="text-sm text-muted">
        브라우저에서 만든 합성음이에요. 빗소리도 녹음이 아니에요. 음량 %는 실제 귀에 닿는 음압(dB)이 아니에요.
      </p>
    </section>
  )
}

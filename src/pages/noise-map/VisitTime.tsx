import { useState } from 'react'
import { useSearchParams } from 'react-router'
import {
  MAX_USE_MINUTES, MIN_USE_MINUTES, MS_PER_MINUTE, START_GRACE_MINUTES, USE_STEP_MINUTES,
  type TimeRange, type UsageSession, type UtcMs,
} from '@/contracts'
import { formatKstDate, formatKstTime, formatMinutes } from '@/lib/format'
import { startSlots } from '@/pages/booking/availability'

// 브라우저가 해외 시간대여도 입력한 시각은 한국 시각으로 읽는다.
function localInput(at: UtcMs) {
  return new Date(at + 9 * 60 * MS_PER_MINUTE).toISOString().slice(0, 16)
}

const durations = Array.from(
  { length: (MAX_USE_MINUTES - MIN_USE_MINUTES) / USE_STEP_MINUTES + 1 },
  (_, i) => MIN_USE_MINUTES + i * USE_STEP_MINUTES,
)

export function useVisitTime(now: UtcMs, session: UsageSession | undefined) {
  const [params] = useSearchParams()
  const [start, setStart] = useState<string | null>(() => {
    const at = Number(params.get('startAt'))
    return at > 0 && at < Date.UTC(10000, 0) ? localInput(at) : null
  })
  const [minutes, setMinutes] = useState(() => {
    const length = (Number(params.get('endAt')) - Number(params.get('startAt'))) / MS_PER_MINUTE
    return durations.includes(length) ? length : MIN_USE_MINUTES
  })
  const value = start ?? localInput(now)
  const startAt = Date.parse(value + ':00+09:00')
  // 예약 화면이 받는 마지막 시각(48시간 뒤, 예시 값)까지만 추천한다. 더 늦으면 예약 화면이 '지금 바로'로 바꾸기 때문이다.
  const latest = startSlots(now).at(-1) ?? now
  const valid = Number.isFinite(startAt) && startAt >= now - START_GRACE_MINUTES * MS_PER_MINUTE && startAt <= latest
  // 입실한 사람은 예약 입력과 관계없이 지금부터 종료 시각까지의 빈자리를 찾는다.
  const range: TimeRange | null = session
    ? (now < session.endsAt ? { startAt: now, endAt: session.endsAt } : null)
    : (valid ? { startAt, endAt: startAt + minutes * MS_PER_MINUTE } : null)
  return { range, session, value, max: localInput(latest), setStart, minutes, setMinutes }
}

export function VisitTime({ visit }: { visit: ReturnType<typeof useVisitTime> }) {
  const { range, session, value, max, setStart, minutes, setMinutes } = visit
  return (
    <div className="noise-time">
      {session ? (
        <strong>내 좌석 {session.seatId} · {session.state === 'away' ? '외출 중' : '지금부터'}</strong>
      ) : (
        <>
          <label>예약 시작
            <input className="qd-input" type="datetime-local" value={value} max={max}
              aria-invalid={!range} aria-describedby={range ? undefined : 'visit-problem'}
              onChange={(event) => setStart(event.target.value)} />
          </label>
          <label>이용 시간
            <select className="qd-input" value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>
              {durations.map((n) => <option key={n} value={n}>{formatMinutes(n)}</option>)}
            </select>
          </label>
          <button type="button" className="min-h-11 font-semibold text-brand" onClick={() => setStart(null)}>
            지금부터
          </button>
        </>
      )}
      {range ? (
        <p className="text-sm text-muted">{formatKstDate(range.endAt)} {formatKstTime(range.endAt)} 종료 · 한국 시간</p>
      ) : (
        <p id="visit-problem" className="text-sm text-danger" role="alert">
          {session ? '이용 시간이 끝났어요.' : '지금부터 48시간 안의 시작 시각을 골라 주세요.'}
        </p>
      )}
    </div>
  )
}

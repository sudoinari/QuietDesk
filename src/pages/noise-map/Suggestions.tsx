import { useState } from 'react'
import { PATHS } from '@/app/routes'
import { SEAT_ZONE_LABEL, type SeatId, type TimeRange, type UsageSession } from '@/contracts'
import { MIN_GAP_DB, MIN_RECORDS, type Recommendation } from '@/domain/recommend'
import { seatLayout } from '@/domain/seats'
import { formatKstTime } from '@/lib/format'
import { Button, ButtonLink } from '@/ui'

interface SuggestionsProps {
  result: Recommendation
  range: TimeRange
  session?: UsageSession
  busy: boolean
  onMove: (id: SeatId) => void
}

// 이동 검토와 확정은 분리한다. 검토 중 후보가 사라지면 확정 버튼도 함께 사라진다.
function MoveChoice({ id, session, busy, onMove }: Pick<SuggestionsProps, 'busy' | 'onMove'> & {
  id: SeatId
  session: UsageSession
}) {
  const [review, setReview] = useState(false)
  if (!review) {
    return <Button variant="secondary" disabled={busy} onClick={() => setReview(true)}>{id} 이동 검토</Button>
  }
  return (
    <div>
      <p className="mb-2">{session.seatId} → {id} · {formatKstTime(session.endsAt)} 종료</p>
      <p className="mb-3 text-sm">추가 결제 없이 이동해요. 마이크와 재생 중인 소리는 멈춰요.</p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => onMove(id)}>{id} 이동 확정</Button>
        <Button variant="plain" disabled={busy} onClick={() => setReview(false)}>취소</Button>
      </div>
    </div>
  )
}

export function Suggestions({ result, range, session, busy, onMove }: SuggestionsProps) {
  if (result.reason === 'full') return <p>이용 시간 내내 비어 있는 자리가 없어요.</p>
  if (result.reason === 'unconfirmed') return <p>같은 기기로 잰 내 기록을 선택하면 비교할 수 있어요.</p>
  if (result.reason === 'insufficient') return (
    <p>표본이 부족해 추천을 보류해요. {session ? '현재 자리와 빈자리에' : '빈자리 두 곳에'} 각각 {MIN_RECORDS}회 이상 비교할 실측이 필요해요.</p>
  )
  if (result.reason !== 'ready') return <p>실측 차이가 분명하지 않아 추천을 보류해요.</p>
  const { reference } = result
  return (
    <>
      <p>{session ? '현재 자리' : '빈자리 중 가운데 값'} {reference.seatId} ({reference.averageDbfs.toFixed(1)} dBFS)과 비교했어요.</p>
      <ul>
        {result.picks.map((seat) => (
          <li key={seat.seatId} className="mt-4 grid justify-items-start gap-2 border-t border-line pt-4">
            <strong>{seat.seatId} · {SEAT_ZONE_LABEL[seatLayout(seat.seatId).zone]}</strong>
            <p>실측 {seat.count}회 평균 {seat.averageDbfs.toFixed(1)} dBFS<br />
              기준보다 {(reference.averageDbfs - seat.averageDbfs).toFixed(1)} dB 낮고 이용 시간 내내 비어 있어요.</p>
            {session ? (
              <MoveChoice id={seat.seatId} session={session} busy={busy} onMove={onMove} />
            ) : (
              <ButtonLink to={`${PATHS.booking}?seatId=${seat.seatId}&startAt=${range.startAt}&endAt=${range.endAt}`}>
                {seat.seatId} 예약 화면으로
              </ButtonLink>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

export function Criteria() {
  return (
    <details className="mt-3 text-sm text-muted">
      <summary>추천 기준 · 예시 값</summary>
      <p>기기 종류, 표본율, 마이크 설정과 주변 조건이 같은 기록 중 직접 확인한 실측만 써요.
        무음, 포화 또는 변동성을 알 수 없는 기록이 섞인 자리는 제외해요.</p>
      <p className="mt-2">자리마다 {MIN_RECORDS}회 이상 측정해야 해요. 예약 전에는 비교 가능한 빈자리의 가운데 값(짝수면 큰 쪽),
        이용 중에는 지금 자리가 기준이에요.</p>
      <p className="mt-2">평균이 {MIN_GAP_DB} dB 이상 낮고 각 측정의 평균 ± 표준편차 범위가 기준과 겹치지 않는 자리 중 최대 3곳을 골라요.
        과거 실측으로 이용할 때의 음량을 보장할 수는 없어요.</p>
    </details>
  )
}

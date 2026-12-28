// 예약할 때 바로 보이는 자리 추천. 출입구와 안내판에서 먼 빈자리를 구역별로 하나씩 고른다.
// 실제로 잰 소음이 아니라 배치를 보고 어림한 예시 값이다. 실측 비교는 소음 지도에서 한다.
import { Link } from 'react-router'
import { PATHS } from '@/app/routes'
import { SEAT_ZONE_LABEL, type SeatId } from '@/contracts'
import { SEAT_LAYOUTS, STANDING_VIEWS } from '@/domain/seats'
import type { SeatMark } from './status'

const NOISY = STANDING_VIEWS.filter((view) => view.id === 'entrance' || view.id === 'lounge')

/** 시끄러워지기 쉬운 곳까지의 가장 가까운 거리(m). 클수록 조용할 것으로 본다. */
const RANKED = SEAT_LAYOUTS.map((seat) => ({
  id: seat.id,
  zone: seat.zone,
  away: Math.min(...NOISY.map((view) => Math.hypot(seat.x - view.position.x, seat.z - view.position.z))),
})).sort((a, b) => b.away - a.away)

export function quietPicks(markOf: (seat: SeatId) => SeatMark, count = 3) {
  const zones = new Set<string>()
  return RANKED.filter((seat) => {
    const mark = markOf(seat.id)
    if (zones.size >= count || zones.has(seat.zone) || (mark !== 'available' && mark !== 'selected')) return false
    zones.add(seat.zone)
    return true
  })
}

export function QuietPicks({ markOf, onPick }: { markOf: (seat: SeatId) => SeatMark; onPick: (seat: SeatId) => void }) {
  const picks = quietPicks(markOf)
  if (picks.length === 0) return null
  return (
    <section aria-label="조용한 자리 추천" className="quiet-picks">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-lg font-bold">조용한 자리 추천</h2>
        <Link to={PATHS.noiseMap} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline">
          소음 지도 보기
        </Link>
      </div>
      <ul>
        {picks.map((seat, i) => (
          <li key={seat.id}>
            <button type="button" aria-label={`추천 ${seat.id} 고르기`} aria-pressed={markOf(seat.id) === 'selected'}
              onClick={() => onPick(seat.id)}>
              <small>{i + 1}위 · {SEAT_ZONE_LABEL[seat.zone]}</small>
              <strong>{seat.id}</strong>
              <small>출입구·안내판에서 {seat.away.toFixed(1)}m</small>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

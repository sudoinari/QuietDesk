import { DATA_SOURCE_LABEL, SEAT_ZONE_LABEL, type SeatId, type SeatZone } from '@/contracts'
import type { NoiseLayer, SeatNoise } from '@/domain/recommend'
import { SEAT_LAYOUTS, seatLayout, seatsInZone } from '@/domain/seats'
import { formatKstDate, formatKstTime } from '@/lib/format'

// 공통 좌표를 북쪽부터, 한 줄에서는 서쪽부터 읽는다. 작은 화면에서도 마주 보는 자리는 유지한다.
const zones = (['focus', 'window', 'standard', 'library'] satisfies SeatZone[]).map((zone) => {
  const seats = seatsInZone(zone).toSorted((a, b) => a.z - b.z || a.x - b.x)
  return { zone, seats, columns: new Set(seats.map((seat) => seat.x)).size }
})

function status(id: SeatId, { layer, current, free }: MapProps) {
  if (id === current) return '내 좌석'
  // 예시 층은 지어낸 값이라 빈자리 여부를 붙이지 않는다.
  if (layer.kind === 'example') return '예시 값'
  if (!free) return '이용 가능 여부 미확인'
  return free.has(id) ? '빈자리' : '시간 겹침'
}

function levelText(seat: SeatNoise) {
  return seat.averageDbfs === null ? '계산 불가' : seat.averageDbfs.toFixed(1) + ' dBFS'
}

interface MapProps {
  layer: NoiseLayer
  free: ReadonlySet<SeatId> | null
  current: SeatId | null
  selected: SeatId
}

export function SeatMap({ onSelect, ...map }: MapProps & { onSelect: (id: SeatId) => void }) {
  const { layer, free, current, selected } = map
  const label = DATA_SOURCE_LABEL[layer.source]
  return (
    <section aria-label={label + ' 좌석 지도'} className="min-w-0">
      <div className="noise-map-title">
        <h2>{label} {layer.seats.size} <span>/ {SEAT_LAYOUTS.length}석</span></h2>
        {free && <p>이용 시간 내내 빈자리 <b>{free.size}석</b></p>}
      </div>
      <div className="noise-floor">
        {zones.map(({ zone, seats, columns }) => (
          <div key={zone} className={`noise-zone noise-${zone}`}>
            <h3>{SEAT_ZONE_LABEL[zone]}</h3>
            <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
              {seats.map(({ id }) => {
                const seat = layer.seats.get(id)
                const busy = free && !free.has(id) && current !== id
                const detail = seat ? (layer.kind === 'latest' ? `기록 ${seat.recorded}회` : levelText(seat)) : '기록 없음'
                return (
                  <button key={id} type="button" className="noise-seat" aria-pressed={selected === id}
                    aria-label={`${id} ${SEAT_ZONE_LABEL[zone]}, ${label} ${detail}, ${status(id, map)}`}
                    data-tone={seat ? layer.kind : 'empty'} onClick={() => onSelect(id)}>
                    {id}
                    {busy && <span aria-hidden="true" className="noise-mark">×</span>}
                    {current === id && <span aria-hidden="true" className="noise-mark">●</span>}
                    {seat && <small>{layer.kind === 'latest' ? `${seat.recorded}회` : seat.averageDbfs?.toFixed(0) ?? '–'}</small>}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="noise-legend">
        <span><i data-tone={layer.kind} />{layer.kind === 'latest' ? '실측 횟수' : label + ' (dBFS)'}</span>
        <span><i data-tone="empty" />기록 없음</span>
        {free && <span>× 시간 겹침</span>}
        {current && <span>● 내 좌석</span>}
      </div>
    </section>
  )
}

export function SeatDetail(map: MapProps) {
  const { layer, selected } = map
  const seat = layer.seats.get(selected)
  const label = DATA_SOURCE_LABEL[layer.source]
  return (
    <section aria-label="선택 좌석" aria-live="polite" className="noise-detail">
      <p className="text-sm font-semibold text-muted">{SEAT_ZONE_LABEL[seatLayout(selected).zone]} · {status(selected, map)}</p>
      <h2>{selected}</h2>
      {!seat ? <p>이 자리에는 {layer.kind === 'confirmed' ? '선택한 조건의 ' : ''}{label} 기록이 없어요.</p> : (
        <>
          {/* 여러 건을 합치는 것은 같은 기기로 확인한 기록뿐이다. 나머지는 가장 최근 한 건의 값이다. */}
          <p className="font-semibold">{label} · {layer.kind === 'confirmed' ? '평균' : '최근 한 건'} {levelText(seat)}</p>
          <dl>
            <div><dt>최근 측정</dt><dd>{formatKstDate(seat.latestAt)} {formatKstTime(seat.latestAt)}</dd></div>
            <div><dt>측정 횟수</dt><dd>{seat.recorded}회</dd></div>
            <div><dt>표본 수</dt><dd>{seat.sampleCount.toLocaleString('ko-KR')}개</dd></div>
            <div><dt>변동성 · 최대 표준편차</dt><dd>{seat.maxStdDevDb === null ? '미확인' : seat.maxStdDevDb.toFixed(1) + ' dB'}</dd></div>
            <div><dt>돌발음</dt><dd>분당 {seat.eventsPerMinute.toFixed(1)}회</dd></div>
          </dl>
          <p className="text-sm text-muted">
            {layer.kind === 'latest' && '기기를 확인할 수 없어 수치는 최근 한 건만 표시해요. '}
            {layer.kind === 'example' && '모든 시각과 수치는 예시 값이에요. '}
            dBFS는 기기 최댓값을 기준으로 한 상대 음량이에요.
          </p>
        </>
      )}
    </section>
  )
}

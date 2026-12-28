import { SEAT_ZONE_LABEL, type SeatId } from '@/contracts'
import { SeatPlan, VIEWS, type MapZone } from '../SeatPlan'
import { Legend, MARKS, StatusIcon, type SeatMark } from './status'

export type { MapZone }
const ZONES = Object.keys(VIEWS) as MapZone[]

interface SeatMapProps {
  readonly zone: MapZone
  readonly onZone: (zone: MapZone) => void
  readonly markOf: (seat: SeatId) => SeatMark
  readonly onPick: (seat: SeatId) => void
  readonly moving?: boolean
}

export function SeatMap({ zone, onZone, markOf, onPick, moving = false }: SeatMapProps) {
  const view = VIEWS[zone]
  const legend: SeatMark[] = ['available', 'selected', 'reserved', 'in-use', 'away', 'fixed']
  if (moving) legend.splice(2, 0, 'current')

  return (
    <div>
      <div role="group" aria-label="지도 구역" className="mb-3 flex flex-wrap justify-between gap-x-1 border-b border-line sm:justify-start sm:gap-x-5">
        {ZONES.map((id) => (
          <button key={id} type="button" aria-pressed={zone === id} onClick={() => onZone(id)}
            className={`min-h-11 border-b-2 border-transparent text-sm font-semibold text-muted hover:text-brand aria-pressed:border-brand aria-pressed:text-brand-dark sm:px-1 sm:text-base ${id === 'all' ? 'hidden md:block' : ''}`}>
            {VIEWS[id].name}
          </button>
        ))}
      </div>
      <div role="group" aria-label={`2D 좌석 지도, ${view.name}`}>
        <SeatPlan zone={zone}>{(seat, style) => {
          const mark = markOf(seat.id)
          const blocked = mark !== 'available' && mark !== 'selected'
          return (
            <button
              key={seat.id}
              type="button"
              aria-label={`${seat.id} ${SEAT_ZONE_LABEL[seat.zone]} ${MARKS[mark].label}`}
              aria-pressed={mark === 'selected'}
              aria-disabled={blocked || undefined}
              title={`${seat.id} · ${MARKS[mark].label}`}
              onClick={() => onPick(seat.id)}
              className={`qd-seat ${MARKS[mark].className}`}
              style={style}
            >
              <span>{seat.id}</span>
              <span className="flex items-center justify-center gap-px text-[.9em] lg:text-[.8em] font-semibold">
                <StatusIcon mark={mark} />
                {MARKS[mark].short}
              </span>
            </button>
          )
        }}</SeatPlan>
      </div>
      <Legend marks={legend} />
    </div>
  )
}

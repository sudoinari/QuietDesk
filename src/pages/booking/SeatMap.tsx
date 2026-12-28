// 2D 지도와 착석 시점이 같은 의자 좌표를 쓴다. 단위는 미터다.
import { SEAT_ZONE_LABEL, type SeatId, type SeatZone } from '@/contracts'
import {
  FACILITIES, OPENINGS, ROOM, SEAT_LAYOUTS, SEAT_PANELS, WALLS, WORKTOPS, type FloorRect,
} from '@/domain/seats'
import { Legend, MARKS, StatusIcon, type SeatMark } from './status'

export type MapZone = 'all' | SeatZone

// 좁은 화면에서는 한 구역을 확대하고 세로로도 충분한 터치 공간을 둔다.
const VIEWS = {
  all: { x: -0.2, z: -0.2, w: ROOM.width + 0.4, h: ROOM.depth + 0.4, name: '전체', minHeight: 0 },
  standard: { x: 5.22, z: 1.85, w: 9.36, h: 4.25, name: '일반석', minHeight: 11 },
  focus: { x: -0.2, z: -0.2, w: 5.25, h: 8.2, name: '집중석', minHeight: 0 },
  window: { x: 11.2, z: -0.2, w: 7, h: 1.85, name: '창가석', minHeight: 5.5 },
  library: { x: 14.5, z: 1.8, w: 3.1, h: 4.9, name: '라이브러리', minHeight: 0 },
}
const ZONES = Object.keys(VIEWS) as MapZone[]

const BUTTON_SIZE: Readonly<Record<SeatZone, readonly [number, number]>> = {
  standard: [1.23, 1.08],
  focus: [1.09, 1.08],
  library: [1.15, 0.84],
  window: [1.02, 1.02],
}

// 1m가 수십 픽셀인 지도라 글자 간격도 지도 단위로 맞춘다.
const AREA_LABELS = [
  { text: '집중석', x: 2.4, z: 7.77 },
  { text: '일반석', x: 9.9, z: 1.42 },
  { text: '창가석', x: 14.7, z: 1.8 },
  { text: '오픈 라이브러리', x: 16.05, z: 7.27 },
  { text: '창고', x: 0.95, z: 9.9 },
  { text: '화장실', x: 3.6, z: 8.85 },
  { text: '↑ 입구', x: 8.1, z: 10.82 },
  { text: '휴게 라운지', x: 14.25, z: 9.57 },
]

const svgRect = (area: FloorRect) => ({
  x: area.minX,
  y: area.minZ,
  width: area.maxX - area.minX,
  height: area.maxZ - area.minZ,
})

function FloorPlan({ zone }: { zone: MapZone }) {
  const { x, z, w, h } = VIEWS[zone]
  return (
    <svg viewBox={`${x} ${z} ${w} ${h}`} preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
      <defs>
        <pattern id="desk-grain" width=".48" height=".16" patternUnits="userSpaceOnUse">
          <rect width=".48" height=".16" fill="#ead1a8" />
          <path d="M0 .01H.48M0 .12L.48 .13" stroke="#f6e2c0" strokeWidth=".025" />
        </pattern>
      </defs>
      {WORKTOPS.map((top) => <rect key={top.id} {...svgRect(top.area)} rx=".04" fill="url(#desk-grain)" />)}
      {SEAT_PANELS.map((panel) => <rect key={panel.id} {...svgRect(panel.box)} fill="#b89565" />)}
      {FACILITIES.map(({ id, kind, box }) => {
        const wood = ['bookshelf', 'lounge-table', 'counter', 'locker-bank'].includes(kind)
        return <rect key={id} {...svgRect(box)} rx={kind === 'plant' ? '.2' : '.055'}
          fill={wood ? '#ceb385' : kind === 'plant' ? '#649976' : '#cdd6ce'} />
      })}
      {WALLS.map((wall) => <rect key={wall.id} {...svgRect(wall.box)} fill={wall.material === 'glass' ? '#a6cacc' : '#968e7f'} />)}
      {OPENINGS.filter((item) => item.kind === 'window').map((item) => (
        <rect key={item.id} {...svgRect(item.box)} fill="#89bdcf" />
      ))}
      {zone === 'all' && AREA_LABELS.map((label) => (
        <text key={label.text} x={label.x} y={label.z} textAnchor="middle" fontSize=".34" letterSpacing="0" fontWeight="600" fill="#57574e">
          {label.text}
        </text>
      ))}
    </svg>
  )
}

interface SeatMapProps {
  readonly zone: MapZone
  readonly onZone: (zone: MapZone) => void
  readonly markOf: (seat: SeatId) => SeatMark
  readonly onPick: (seat: SeatId) => void
  readonly moving?: boolean
}

export function SeatMap({ zone, onZone, markOf, onPick, moving = false }: SeatMapProps) {
  const view = VIEWS[zone]
  const percent = (value: number, total: number) => `${(value / total) * 100}%`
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
      <div role="group" aria-label={`2D 좌석 지도, ${view.name}`} className="qd-plan"
        style={{ aspectRatio: `${view.w} / ${view.h}`, minHeight: `${view.minHeight}rem`, maxWidth: `${(33 * view.w) / view.h}rem` }}>
        <FloorPlan zone={zone} />
        {SEAT_LAYOUTS.filter((seat) => zone === 'all' || seat.zone === zone).map((seat) => {
          const mark = markOf(seat.id)
          const [width, height] = BUTTON_SIZE[seat.zone]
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
              style={{
                left: percent(seat.x - width / 2 - view.x, view.w),
                top: percent(seat.z - height / 2 - view.z, view.h),
                width: percent(width, view.w),
                height: percent(height, view.h),
              }}
            >
              <span>{seat.id}</span>
              <span className="flex items-center justify-center gap-px text-[.9em] lg:text-[.8em] font-semibold">
                <StatusIcon mark={mark} />
                {MARKS[mark].short}
              </span>
            </button>
          )
        })}
      </div>
      <Legend marks={legend} />
    </div>
  )
}

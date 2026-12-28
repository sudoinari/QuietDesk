import { useId, type CSSProperties, type ReactNode } from 'react'
import type { SeatZone } from '@/contracts'
import {
  FACILITIES, LOCKERS, OPENINGS, ROOM, SEAT_LAYOUTS, SEAT_PANELS, WALLS, WORKTOPS,
  type FacilityKind, type FloorRect, type SeatLayout,
} from '@/domain/seats'

export type MapZone = 'all' | SeatZone

// 2D 예약, 이동, 소음 지도에서 같은 도면을 잘라 쓴다. 작은 화면에서도 번호와 상태를 함께 표시한다.
export const VIEWS = {
  all: { x: -.2, z: -.2, w: ROOM.width + .4, h: ROOM.depth + .4, name: '전체', minWidth: 30, minHeight: 54 },
  standard: { x: 4.7, z: 1.95, w: 3, h: 7, name: '일반석', minWidth: 0, minHeight: 30 },
  focus: { x: -.2, z: -.2, w: 9.4, h: 10.65, name: '집중석', minWidth: 29, minHeight: 33 },
  window: { x: 7.25, z: 1.8, w: 2.55, h: 9.05, name: '창가석', minWidth: 0, minHeight: 23 },
  library: { x: 1.62, z: 2.3, w: 3, h: 6.05, name: '라이브러리', minWidth: 0, minHeight: 21 },
}

const BUTTON_SIZE: Readonly<Record<SeatZone, readonly [number, number]>> = {
  standard: [1.08, .665],
  focus: [.92, .92],
  library: [1.08, .82],
  window: [1.08, 1.08],
}

const FACILITY_COLORS: Record<FacilityKind, string> = {
  'supervisor-desk': '#b98c61', 'solo-desk': '#c79a6c', 'supervisor-chair': '#535959', 'solo-chair': '#676e71',
  partition: '#78878b', 'blue-bin': '#28558d', 'gray-bin': '#808789', 'mop-bucket': '#197663',
  radiator: '#cbcabe', plant: '#628260', 'locker-bank': '#563824',
}

const AREA_LABELS = [
  { text: '집중석', x: 4.8, z: 1.86 },
  { text: '일반석', x: 6.2, z: 9.15 },
  { text: '창가석', x: 8.62, z: 1.8 },
  { text: '오픈 라이브러리', x: 3.12, z: 4.98 },
  { text: '감독석', x: 1.28, z: 12.4 },
  { text: '↑ 입구', x: 4.05, z: 12.34 },
  { text: '안내판', x: 7, z: 10.72 },
]

const svgRect = (area: FloorRect) => ({
  x: area.minX,
  y: area.minZ,
  width: area.maxX - area.minX,
  height: area.maxZ - area.minZ,
})

function FloorPlan({ zone }: { zone: MapZone }) {
  const { x, z, w, h } = VIEWS[zone]
  const grain = useId()
  return (
    <svg viewBox={`${x} ${z} ${w} ${h}`} preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
      <defs>
        <pattern id={grain} width=".48" height=".16" patternUnits="userSpaceOnUse">
          <rect width=".48" height=".16" fill="#d7ac7e" />
          <path d="M0 .01H.48M0 .12L.48 .13" stroke="#e9c599" strokeWidth=".012" />
        </pattern>
      </defs>
      {WORKTOPS.map(({ id, seatIds, area }) => (
        <rect key={id} {...svgRect(area)} rx=".025" stroke="#745238" strokeWidth=".02"
          fill={seatIds.length === 1 ? '#926342' : `url(#${grain})`} />
      ))}
      {SEAT_PANELS.map((panel) => <rect key={panel.id} {...svgRect(panel.box)} fill="#553828" />)}
      {FACILITIES.map(({ id, kind, box }) => (
        <rect key={id} {...svgRect(box)} rx={['plant', 'blue-bin', 'mop-bucket'].includes(kind) ? '.28' : '.045'}
          fill={FACILITY_COLORS[kind]} stroke="#0002" strokeWidth=".02" />
      ))}
      {LOCKERS.map(({ number, box }) => <rect key={number} {...svgRect(box)} fill="#774c34" stroke="#553828" strokeWidth=".025" />)}
      {WALLS.map((wall) => <rect key={wall.id} {...svgRect(wall.box)} fill={wall.material === 'glass' ? '#a6cacc' : '#968e7f'} />)}
      {OPENINGS.filter((item) => item.kind === 'window').map((item) => (
        <rect key={item.id} {...svgRect(item.box)} fill="#89bdcf" />
      ))}
      {zone === 'all' && AREA_LABELS.map((label) => (
        <text key={label.text} x={label.x} y={label.z} textAnchor="middle" fontSize=".285" letterSpacing="0" fontWeight="600" fill="#57574e">
          {label.text}
        </text>
      ))}
    </svg>
  )
}

interface PlanProps {
  zone: MapZone
  children: (seat: SeatLayout, style: CSSProperties) => ReactNode
}

export function SeatPlan({ zone, children }: PlanProps) {
  const view = VIEWS[zone]
  const maxWidth = Math.max(42, view.minHeight) * view.w / view.h
  const percent = (value: number, total: number) => `${(value / total) * 100}%`
  return (
    <div className="@container overflow-x-auto">
      {view.minWidth > 0 && (
        <p className="mb-2 text-sm text-muted @min-[30rem]:hidden">좌우로 밀어 나머지 좌석을 볼 수 있어요.</p>
      )}
      <div className="relative mx-auto w-full overflow-hidden rounded-xl bg-[#f4efe2]"
        style={{ aspectRatio: `${view.w} / ${view.h}`, minHeight: `${view.minHeight}rem`,
          minWidth: `${view.minWidth}rem`, maxWidth: `${maxWidth}rem` }}>
        <FloorPlan zone={zone} />
        {SEAT_LAYOUTS.filter(seat => zone === 'all' || seat.zone === zone).map(seat => {
          const [width, height] = BUTTON_SIZE[seat.zone]
          return children(seat, {
            position: 'absolute',
            left: percent(seat.x - width / 2 - view.x, view.w),
            top: percent(seat.z - height / 2 - view.z, view.h),
            width: percent(width, view.w),
            height: percent(height, view.h),
          })
        })}
      </div>
    </div>
  )
}

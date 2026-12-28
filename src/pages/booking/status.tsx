// 좌석 상태를 색, 글자, 아이콘 세 가지로 함께 보여 준다.
import type { SeatOccupancyState } from '@/contracts'

export type SeatMark = 'available' | SeatOccupancyState | 'selected' | 'current' | 'loading'

interface MarkStyle {
  readonly label: string
  /** 좌석 버튼 안에 들어가는 두 글자 */
  readonly short: string
  /** 12×12 칸에 그린 선 그림 */
  readonly icon: string
  readonly className: string
}

export const MARKS: Readonly<Record<SeatMark, MarkStyle>> = {
  available: {
    label: '빈자리',
    short: '가능',
    icon: 'M6 2a4 4 0 1 0 0 8a4 4 0 1 0 0-8',
    className: 'border-brand bg-surface text-ink',
  },
  selected: { label: '선택', short: '선택', icon: 'M2 6.5l2.8 2.8L10 3.5', className: 'border-brand-dark bg-brand text-white' },
  current: {
    label: '지금 자리',
    short: '지금',
    icon: 'M2 6l4-4 4 4M3.5 5.5V10h5V5.5',
    className: 'border-logo-navy bg-logo-navy text-white',
  },
  reserved: {
    label: '예약',
    short: '예약',
    icon: 'M6 2a4 4 0 1 0 0 8a4 4 0 1 0 0-8M6 4v2.2l1.6 1',
    className: 'border-dashed border-[#874425] bg-[#f8e6d8] text-[#6d341b]',
  },
  'in-use': {
    label: '이용 중',
    short: '이용',
    icon: 'M6 1.8a2 2 0 1 0 0 4a2 2 0 1 0 0-4M2.5 10.5c0-4 7-4 7 0',
    className: 'border-muted bg-unavailable text-muted',
  },
  away: {
    label: '외출',
    short: '외출',
    icon: 'M5 2H2v8h3M5 6h5M8 4l2 2-2 2',
    className: 'border-dashed border-[#705336] bg-wood text-[#553d26]',
  },
  fixed: {
    label: '고정석',
    short: '고정',
    icon: 'M3 5.5h6V10H3zM4 5.5V4a2 2 0 0 1 4 0v1.5',
    className: 'border-[#574167] bg-[#ece6f3] text-[#463253]',
  },
  loading: { label: '확인 중', short: '확인', icon: 'M2.5 6h.1M6 6h.1M9.5 6h.1', className: 'border-line bg-surface text-muted' },
}

export function StatusIcon({ mark }: { mark: SeatMark }) {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d={MARKS[mark].icon} />
    </svg>
  )
}

export function Legend({ marks }: { marks: readonly SeatMark[] }) {
  return (
    <ul aria-label="좌석 상태 안내" className="mt-3 flex flex-wrap gap-x-3 gap-y-2 text-sm">
      {marks.map((mark) => (
        <li key={mark} className="flex items-center gap-1.5">
          <span className={`flex size-5 items-center justify-center rounded border ${MARKS[mark].className}`}>
            <StatusIcon mark={mark} />
          </span>
          {MARKS[mark].label}
        </li>
      ))}
    </ul>
  )
}

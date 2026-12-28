// 예약과 이동은 하나의 지도를 쓴다. 화면을 돌려도 시간 입력칸을 새로 만들지 않는다.
import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { ErrorBoundary } from '@/app/ErrorBoundary'
import { SEATS, type SeatId, type SeatOccupancyState } from '@/contracts'
import { QuietPicks } from './QuietPicks'
import { SeatMap, type MapZone } from './SeatMap'
import { SeatSounds } from './SeatSounds'
import type { SeatMark } from './status'

const RoomViewer = lazy(() => import('@/three/room').then((module) => ({ default: module.RoomViewer })))
const WIDE = '(min-width: 768px)'

function subscribe(listener: () => void) {
  const query = window.matchMedia?.(WIDE)
  query?.addEventListener('change', listener)
  return () => query?.removeEventListener('change', listener)
}

interface SeatPickerProps {
  readonly selected: SeatId | null
  readonly markOf: (seat: SeatId) => SeatMark
  readonly occupancy: readonly { seatId: SeatId; state: SeatOccupancyState }[]
  readonly speakerSeat: SeatId | null
  readonly onPick: (seat: SeatId) => void
  readonly moving?: boolean
  readonly children: ReactNode
}

export function SeatPicker({ selected, markOf, occupancy, speakerSeat, onPick, moving, children }: SeatPickerProps) {
  const wide = useSyncExternalStore(subscribe, () => window.matchMedia?.(WIDE).matches ?? true)
  const [mode, setMode] = useState<'2d' | '3d'>('2d')
  const [chosenZone, setZone] = useState<MapZone | null>(null)
  const currentSeat = SEATS.find((seat) => markOf(seat.id) === 'current')
  const selectedZone = SEATS.find((seat) => seat.id === selected)?.zone
  const autoZone = selectedZone ?? currentSeat?.zone ?? 'standard'
  const zone = wide ? chosenZone ?? 'all' : chosenZone && chosenZone !== 'all' ? chosenZone : autoZone
  const seatedView = useRef<HTMLDivElement>(null)
  const [listening, setListening] = useState(false)
  const sounds = selected && <SeatSounds key={selected} seat={selected} speaker={listening} onSpeaker={setListening} />
  const seats = SEATS.filter((seat) => mode === '3d' || zone === 'all' || seat.zone === zone)
  const count = seats.filter(({ id }) => ['available', 'selected'].includes(markOf(id))).length

  // 선택할 때만 이동한다. 화면을 돌리거나 시간을 입력 중일 때는 스크롤을 유지한다.
  const previous = useRef(selected)
  useEffect(() => {
    if (previous.current !== selected && selected && !wide && mode === '2d') {
      seatedView.current?.scrollIntoView?.({ block: 'start' })
    }
    previous.current = selected
  }, [mode, selected, wide])

  // WebGL이 없으면 무거운 3D 모듈을 받지 않는다. 실제 그래픽 초기화 실패는 RoomViewer가 처리한다.
  const viewer = typeof window.WebGL2RenderingContext === 'undefined' ? (
    <p role="status" className="rounded-xl bg-wood/50 p-4 text-sm">
      이 기기에서는 3D를 표시할 수 없습니다. 2D 지도에서 예약할 수 있어요.
    </p>
  ) : (
    <ErrorBoundary>
      <Suspense fallback={<p className="py-10 text-center text-muted">3D 공간을 불러오는 중이에요</p>}>
        <RoomViewer selectedSeat={selected} occupancy={occupancy} speakerSeat={listening ? selected : speakerSeat} onSelect={onPick} />
      </Suspense>
    </ErrorBoundary>
  )

  return (
    <div className="mt-4 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-8">
      <section aria-label="좌석 지도" className="qd-map min-w-0">
        <QuietPicks markOf={markOf} onPick={onPick} />
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="지도 방식" className="qd-segment">
            {(['2d', '3d'] as const).map((id) => (
              <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}
                className="text-sm sm:px-5 sm:text-base">
                <svg aria-hidden="true" className="hidden sm:block" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
                  <path d={id === '2d' ? 'M2 2h6v6H2z M12 2h6v6h-6z M2 12h6v6H2z M12 12h6v6h-6z' : 'M10 1l8 4.5v9L10 19l-8-4.5v-9z M2 5.5l8 4.5 8-4.5M10 10v9'} />
                </svg>
                {id === '2d' ? '2D 지도' : '3D 공간'}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted" aria-live="polite">
            {markOf(seats[0].id) === 'loading' ? '확인 중' : <><strong className="text-brand-dark">빈자리 {count}</strong> / {seats.length}석</>}
          </p>
        </div>
        {mode === '2d' ? <SeatMap zone={zone} onZone={setZone} markOf={markOf} onPick={onPick} moving={moving} /> : <>{viewer}{sounds}</>}
      </section>

      <div className="min-w-0 rounded-2xl border-line lg:border lg:bg-surface lg:p-5">
        {mode === '2d' && (
          <div ref={seatedView} className="scroll-mt-3">
            {selected ? (
              <section aria-label="착석 시점" className="mb-5">
                <h2 className="mb-3 text-xl font-bold"><span className="text-brand">{selected}</span> 착석 시점</h2>
                {viewer}
                {sounds}
              </section>
            ) : (
              <div className="mb-5 hidden items-center gap-3 border-b border-line pb-4 lg:flex">
                <svg aria-hidden="true" width="36" height="36" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-brand">
                  <path d="M2 20Q20 -4 38 20Q20 44 2 20Z" /><circle cx="20" cy="20" r="6" />
                </svg>
                <div><h2 className="font-bold">착석 시점</h2><p className="text-sm text-muted">지도의 빈자리를 고르면 앉은 눈높이로 볼 수 있어요.</p></div>
              </div>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  )
}

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { SEAT_ZONE_LABEL, isSeatId, type SeatId } from '@/contracts'
import { SEAT_LAYOUTS } from '@/domain/seats'
import type { RoomView } from './camera'
import { stateNames, type RoomOccupancy } from './room'
import { mountStage } from './stage'
import './room.css'

export interface RoomViewerProps {
  selectedSeat?: SeatId | null
  occupancy?: RoomOccupancy
  speakerSeat?: SeatId | null
  onSelect?: (seat: SeatId) => void
}

const views = { overview: '전체 보기', entrance: '입구', lounge: '안내판' } as const
const empty: RoomOccupancy = []
const TURN = .2

// 버튼 그림. 24×24 칸에 선으로 그린다.
const icons = {
  left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', up: 'M5 15l7-7 7 7', down: 'M5 9l7 7 7-7', out: 'M5 12h14', in: 'M5 12h14M12 5v14',
}

// 예약 화면에서 좌석 번호를 넘겨도 똑같은 방 안에서 시점만 바꾼다.
export function RoomViewer({ selectedSeat, occupancy = empty, speakerSeat, onSelect }: RoomViewerProps) {
  const host = useRef<HTMLDivElement>(null)
  const stage = useRef<ReturnType<typeof mountStage>>(null)
  const [view, setView] = useState<RoomView>(selectedSeat ?? 'overview')
  const [zoomed, setZoomed] = useState(false)
  const [trouble, setTrouble] = useState<'none' | 'unsupported' | 'lost'>('none')
  // 화면이 끊겨 다시 열 때마다 1씩 늘어 장면을 새로 만든다.
  const [attempt, setAttempt] = useState(0)
  const latest = useRef<RoomView>(view)
  // 화면에 닿은 손가락들과, 눌렀다 뗄 때까지 움직였는지
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const moved = useRef(false)
  const status = new Map(occupancy.map(row => [row.seatId, row.state]))

  useEffect(() => {
    const target = host.current
    if (!target) return undefined
    const mounted = mountStage(target, () => setTrouble('lost'))
    if (!mounted) {
      setTrouble('unsupported')
      return undefined
    }
    stage.current = mounted
    // 좌석을 고른 채 열면 전체 보기에서 시작해 그 자리로 날아간다.
    mounted.room.show(isSeatId(latest.current) ? 'overview' : latest.current)
    // 두 손가락과 Ctrl+휠만 확대로 쓰고, 보통 휠과 한 손가락 세로 밀기는 페이지 스크롤에 맡긴다.
    const onTouch = (event: TouchEvent) => { if (event.touches.length > 1 && event.cancelable) event.preventDefault() }
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      const box = target.getBoundingClientRect()
      const step = Math.max(-60, Math.min(60, event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY))
      mounted.room.zoomBy(Math.exp(-step * .005), (event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height)
      setZoomed(mounted.room.zoom > 1)
      mounted.draw()
    }
    target.addEventListener('touchmove', onTouch, { passive: false })
    target.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      target.removeEventListener('touchmove', onTouch)
      target.removeEventListener('wheel', onWheel)
      stage.current = null
      mounted.dispose()
    }
  }, [attempt])

  useEffect(() => {
    if (selectedSeat === undefined) return
    const next = selectedSeat ?? 'overview'
    stage.current?.fly(() => stage.current?.room.selectSeat(selectedSeat))
    latest.current = next
    setView(next)
    setZoomed(false)
  }, [selectedSeat, attempt])

  useEffect(() => {
    stage.current?.room.setOccupancy(occupancy)
    stage.current?.draw()
  }, [occupancy, attempt])

  useEffect(() => {
    stage.current?.room.placeSpeaker(speakerSeat ?? null)
    stage.current?.draw()
  }, [speakerSeat, attempt])

  function show(next: RoomView) {
    stage.current?.fly(() => stage.current?.room.show(next))
    latest.current = next
    setView(next)
    setZoomed(false)
    if (isSeatId(next)) onSelect?.(next)
  }

  function look(dx: number, dy: number) {
    stage.current?.stop()
    stage.current?.room.look(dx, dy)
    stage.current?.draw()
  }

  function pan(dx: number, dy: number) {
    stage.current?.room.pan(dx, dy)
    stage.current?.draw()
  }

  function zoom(factor: number, x?: number, y?: number) {
    stage.current?.stop()
    const room = stage.current?.room
    if (!room) return
    room.zoomBy(factor, x, y)
    setZoomed(room.zoom > 1)
    stage.current?.draw()
  }

  function reset() {
    stage.current?.stop()
    stage.current?.room.reset()
    setZoomed(false)
    stage.current?.draw()
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const dx = Number(event.key === 'ArrowLeft') - Number(event.key === 'ArrowRight')
    const dy = Number(event.key === 'ArrowUp') - Number(event.key === 'ArrowDown')
    if (dx || dy) {
      // 확대하지 않은 전체 보기에서는 방향키를 페이지 스크롤에 돌려준다.
      if (view === 'overview' && !zoomed) return
      if (view === 'overview') pan(dx * .12, dy * .12)
      else look(dx * .12, dy * .12)
    } else if (event.key === '+' || event.key === '=') zoom(1.3)
    else if (event.key === '-' || event.key === '_') zoom(1 / 1.3)
    else if (event.key === 'Home') reset()
    else if (event.key === 'Escape' && view !== 'overview') show('overview')
    else return
    event.preventDefault()
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    if (fingers.current.size === 0) moved.current = false
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const before = fingers.current.get(event.pointerId)
    if (!before) return
    const now = { x: event.clientX, y: event.clientY }
    const other = [...fingers.current].find(([id]) => id !== event.pointerId)?.[1]
    if (other) {
      // 두 손가락 사이가 벌어진 비율만큼 확대한다.
      const box = event.currentTarget.getBoundingClientRect()
      const was = Math.hypot(before.x - other.x, before.y - other.y), gap = Math.hypot(now.x - other.x, now.y - other.y)
      if (was > 0 && gap > 0) zoom(gap / was, ((now.x + other.x) / 2 - box.left) / box.width, ((now.y + other.y) / 2 - box.top) / box.height)
      moved.current = true
    } else {
      const dx = now.x - before.x, dy = now.y - before.y
      if (!moved.current && Math.hypot(dx, dy) < (event.pointerType === 'mouse' ? 4 : 8)) return
      moved.current = true
      if (view === 'overview') pan(dx / event.currentTarget.clientWidth, dy / event.currentTarget.clientHeight)
      else look(dx * .005, dy * .005)
    }
    fingers.current.set(event.pointerId, now)
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (!fingers.current.has(event.pointerId) || moved.current || view !== 'overview') return
    const box = event.currentTarget.getBoundingClientRect()
    const id = stage.current?.room.pick(2 * (event.clientX - box.left) / box.width - 1, 1 - 2 * (event.clientY - box.top) / box.height)
    if (id) show(id)
  }

  if (trouble === 'unsupported') return <p role="status">이 기기에서는 3D를 표시할 수 없습니다. 2D 좌석 지도를 이용해 주세요.</p>
  if (trouble === 'lost') {
    return (
      <div className="study-room" role="status">
        <p>3D 화면이 멈췄습니다. 2D 좌석 지도는 그대로 쓸 수 있습니다.</p>
        <div className="study-room-tools">
          <button type="button" onClick={() => { setTrouble('none'); setAttempt(n => n + 1) }}>3D 다시 열기</button>
        </div>
      </div>
    )
  }

  const label = isSeatId(view) ? view + ' 좌석' : views[view]
  const current = isSeatId(view) ? status.get(view) : undefined
  const button = (name: string, icon: keyof typeof icons, action: () => void) => (
    <button type="button" aria-label={name} title={name} onClick={action}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"
        strokeLinejoin="round" aria-hidden="true"><path d={icons[icon]} /></svg>
    </button>
  )
  return (
    <section className="study-room" aria-label="JUNGSAN STUDY 공간 둘러보기">
      <div className="study-room-tools">
        {(Object.keys(views) as (keyof typeof views)[]).map(id =>
          <button key={id} type="button" aria-pressed={id === view} onClick={() => show(id)}>{views[id]}</button>
        )}
        <select aria-label="좌석에서 보기" value={isSeatId(view) ? view : ''} onChange={event => {
          const id = event.target.value
          if (isSeatId(id)) show(id)
        }}>
          <option value="" disabled>좌석에서 보기</option>
          {SEAT_LAYOUTS.map(({ id, zone }) => {
            const state = status.get(id)
            return <option key={id} value={id}>{id} · {SEAT_ZONE_LABEL[zone]}{state && ' · ' + stateNames[state]}</option>
          })}
        </select>
      </div>
      <div className="study-room-view">
      {/* 캔버스는 장면을 만들 때 이 안에 붙인다. 입력은 바깥 요소가 받아 장면을 새로 만들어도 이어진다. */}
      <div ref={host} className="study-room-stage" tabIndex={0} role="application" data-overview={view === 'overview'} data-zoomed={zoomed}
        aria-label={label + (view === 'overview'
          ? ' 3D. 좌석은 위 목록에서도 고를 수 있습니다. 더하기와 빼기로 확대하고 축소합니다.'
          : ' 3D. 방향키로 둘러보고 Home으로 정면을 봅니다. Escape를 누르면 전체 보기로 돌아갑니다.')}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onLostPointerCapture={event => { fingers.current.delete(event.pointerId) }}
      />
        {/* 돌려 보기 버튼은 화면 위에 겹쳐 놓는다. */}
        <div className="study-room-pad" role="group" aria-label="시점 조절">
          {view !== 'overview' && (
            <div className="study-room-arrows">
              {button('위 보기', 'up', () => look(0, TURN))}
              {button('왼쪽 보기', 'left', () => look(TURN, 0))}
              <button type="button" className="study-room-home" aria-label="정면" title="정면" onClick={reset}>정면</button>
              {button('오른쪽 보기', 'right', () => look(-TURN, 0))}
              {button('아래 보기', 'down', () => look(0, -TURN))}
            </div>
          )}
          <div className="study-room-zoom">
            {button('확대', 'in', () => zoom(1.4))}
            {button('축소', 'out', () => zoom(1 / 1.4))}
            {view === 'overview' && <button type="button" onClick={reset}>처음 크기</button>}
          </div>
        </div>
      </div>
      <div className="study-room-foot">
        <p>
          <strong aria-live="polite">{label}{current && ' · ' + stateNames[current]}</strong>
          <span>{view === 'overview' ? '좌석 번호를 선택하세요' : '화면을 끌어 둘러보세요'}</span>
        </p>
      </div>
    </section>
  )
}

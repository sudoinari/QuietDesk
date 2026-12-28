import { useEffect, useRef, useState } from 'react'
import { WebGLRenderer, PCFShadowMap } from 'three'
import { SEAT_ZONE_LABEL, isSeatId, type SeatId } from '@/contracts'
import { SEAT_LAYOUTS } from '@/domain/seats'
import type { RoomView } from './camera'
import { createRoom, stateNames, type RoomOccupancy } from './room'
import './room.css'

export interface RoomViewerProps {
  selectedSeat?: SeatId | null
  occupancy?: RoomOccupancy
  speakerSeat?: SeatId | null
  onSelect?: (seat: SeatId) => void
}

const views = { overview: '전체 보기', entrance: '입구', lounge: '라운지' } as const
const empty: RoomOccupancy = []

// 예약 화면에서 좌석 번호를 넘겨도 똑같은 방 안에서 시점만 바꾼다.
export function RoomViewer({ selectedSeat, occupancy = empty, speakerSeat, onSelect }: RoomViewerProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const viewer = useRef<{ room: ReturnType<typeof createRoom>; draw: () => void } | null>(null)
  const [view, setView] = useState<RoomView>(selectedSeat ?? 'overview')
  const [unavailable, setUnavailable] = useState(false)
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null)
  const status = new Map(occupancy.map(row => [row.seatId, row.state]))

  useEffect(() => {
    const target = canvas.current!
    const context = target.getContext('webgl2', { antialias: true, alpha: false })
    if (!context) {
      setUnavailable(true)
      return
    }
    const renderer = new WebGLRenderer({ canvas: target, context })
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = PCFShadowMap
    const room = createRoom()
    let frame = 0
    // 멈춰 있을 때는 그리지 않고 연달아 온 요청도 한 프레임으로 합친다.
    function draw() {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        renderer.render(room.scene, room.camera)
      })
    }
    function resize() {
      const { clientWidth: w, clientHeight: h } = target
      if (!w || !h) return
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6))
      renderer.setSize(w, h, false)
      room.resize(w, h)
      draw()
    }
    viewer.current = { room, draw }
    const observer = new ResizeObserver(resize)
    observer.observe(target)
    resize()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      viewer.current = null
      room.dispose()
      renderer.dispose()
    }
  }, [])

  useEffect(() => {
    if (selectedSeat === undefined) return
    viewer.current?.room.selectSeat(selectedSeat)
    setView(selectedSeat ?? 'overview')
    viewer.current?.draw()
  }, [selectedSeat])

  useEffect(() => {
    viewer.current?.room.setOccupancy(occupancy)
    viewer.current?.draw()
  }, [occupancy])

  useEffect(() => {
    viewer.current?.room.placeSpeaker(speakerSeat ?? null)
    viewer.current?.draw()
  }, [speakerSeat])

  function show(next: RoomView) {
    viewer.current?.room.show(next)
    setView(next)
    viewer.current?.draw()
    if (isSeatId(next)) onSelect?.(next)
  }

  function look(dx: number, dy: number) {
    viewer.current?.room.look(dx, dy)
    viewer.current?.draw()
  }

  if (unavailable) return <p role="status">이 기기에서는 3D를 표시할 수 없습니다. 2D 좌석 지도를 이용해 주세요.</p>
  const label = isSeatId(view) ? view + ' 좌석' : views[view]
  const current = isSeatId(view) ? status.get(view) : undefined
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
      <canvas ref={canvas} tabIndex={0} data-overview={view === 'overview'}
        aria-label={label + ' 3D. 좌석은 목록에서 선택하고 방향키로 둘러봅니다.'}
        onKeyDown={event => {
          if (event.key === 'Escape') show('overview')
          if (view === 'overview') return
          const dx = Number(event.key === 'ArrowLeft') - Number(event.key === 'ArrowRight')
          const dy = Number(event.key === 'ArrowUp') - Number(event.key === 'ArrowDown')
          if (!dx && !dy) return
          event.preventDefault()
          look(dx * .12, dy * .12)
        }}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false }
        }}
        onPointerMove={event => {
          const start = drag.current
          if (!start || start.id !== event.pointerId) return
          const dx = event.clientX - start.x
          const dy = event.clientY - start.y
          if (!start.moved && Math.hypot(dx, dy) < 4) return
          if (view !== 'overview') look(dx * .006, dy * .006)
          drag.current = { id: start.id, x: event.clientX, y: event.clientY, moved: true }
        }}
        onLostPointerCapture={() => { drag.current = null }}
        onPointerUp={event => {
          if (drag.current?.id !== event.pointerId) return
          const { moved } = drag.current
          drag.current = null
          if (moved || view !== 'overview') return
          const rect = event.currentTarget.getBoundingClientRect()
          const id = viewer.current?.room.pick(2 * (event.clientX - rect.left) / rect.width - 1,
            1 - 2 * (event.clientY - rect.top) / rect.height)
          if (id) show(id)
        }}
      />
      <div className="study-room-caption">
        <strong aria-live="polite">{label}{current && ' · ' + stateNames[current]}</strong>
        <span>{view === 'overview' ? '좌석 번호를 선택하세요' : '드래그 또는 방향키로 둘러보기'}</span>
        <span>가상 공간 · 예시 값</span>
      </div>
    </section>
  )
}

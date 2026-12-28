// 홈에서 여는 스피커와 공간 3D. 버튼을 눌렀을 때만 내려받으므로 홈이 느려지지 않는다.
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ErrorBoundary } from '@/app/ErrorBoundary'
import { PATHS } from '@/app/routes'
import type { SeatId } from '@/contracts/seat'
import type { mountSpeaker } from '@/three/speaker'
import { ButtonLink } from '@/ui'

const RoomViewer = lazy(() => import('@/three/room').then((module) => ({ default: module.RoomViewer })))

const LOADING = <p className="py-10 text-center text-muted">3D를 불러오는 중이에요</p>

/** 체험 화면과 같은 스피커 모형. WebGL이 없으면 뷰어가 정적 그림으로 바꾼다. */
export function SpeakerViewer() {
  const hostRef = useRef<HTMLDivElement>(null)
  const [load, setLoad] = useState<'loading' | 'ready' | 'failed'>('loading')

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    let closed = false
    let viewer: ReturnType<typeof mountSpeaker> | null = null
    const open = async () => {
      try {
        if (typeof ResizeObserver === 'undefined') throw new Error('3D를 열 수 없는 환경')
        const speaker = await import('@/three/speaker')
        // 내려받는 사이에 닫았으면 만들지 않는다.
        if (closed) return
        viewer = speaker.mountSpeaker(host)
        setLoad('ready')
      } catch {
        if (closed) return
        host.replaceChildren()
        setLoad('failed')
      }
    }
    void open()
    return () => {
      closed = true
      viewer?.dispose()
    }
  }, [])

  return (
    <>
      {load === 'loading' && LOADING}
      {load === 'failed' && <p role="alert">3D를 열지 못했어요. 스피커 소개에서 부품 설명을 볼 수 있어요.</p>}
      <div ref={hostRef} className={load === 'failed' ? undefined : 'home-speaker'} />
    </>
  )
}

/** 예약 화면과 같은 공간. 좌석을 고르면 그 자리를 가지고 예약 화면으로 간다. */
export function SpaceViewer() {
  const [seat, setSeat] = useState<SeatId | null>(null)
  if (typeof window.WebGL2RenderingContext === 'undefined') {
    return <p>이 기기에서는 3D를 표시할 수 없어요. 좌석 예약의 2D 지도에서 자리를 볼 수 있어요.</p>
  }
  return (
    <ErrorBoundary>
      <Suspense fallback={LOADING}>
        <RoomViewer selectedSeat={seat} occupancy={[]} speakerSeat={null} onSelect={setSeat} />
      </Suspense>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <p className="mr-auto text-muted">가상 공간이에요. 빈자리는 좌석 예약에서 확인해 주세요.</p>
        {seat && <ButtonLink to={`${PATHS.booking}?seatId=${seat}`}>{seat} 자리 예약하기</ButtonLink>}
      </div>
    </ErrorBoundary>
  )
}

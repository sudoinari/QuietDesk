import { useEffect, useRef, useState } from 'react'
import { useCurrentUse } from '@/app/currentUse'
import { PATHS } from '@/app/routes'
import { SEATS, SEAT_ZONE_LABEL, type SeatZone } from '@/contracts/seat'
import { Button, ButtonLink } from '@/ui'
import { BrandLogo } from '@/ui/BrandLogo'
import carrel from './carrel.svg'
import speaker from './speaker.svg'
import { SpaceViewer, SpeakerViewer } from './Viewers'
import { WaveHero } from './WaveHero'
import './home.css'

function Arrow() {
  return (
    <svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 12h16m-7-7 7 7-7 7" />
    </svg>
  )
}

function SeatAction() {
  // 외출 중에도 자리가 유지되므로 내 좌석에서 복귀할 수 있게 한다.
  const { current, status, refresh } = useCurrentUse()
  const session = current?.session
  const active = status === 'ready' && (session?.state === 'in-use' || session?.state === 'away')

  return (
    <section className="home-hero" aria-labelledby="home-title">
      <div className="home-width">
        <span className="home-kicker">JUNGSAN STUDY</span>
        <h1 id="home-title">
          {active ? (
            <>지금은<br />{session.state === 'away' ? '외출' : '이용'} 중이에요</>
          ) : (
            <>오늘은 어디서<br />공부할까요?</>
          )}
        </h1>
        <div aria-live="polite">
          {status === 'loading' ? (
            <p>이용 중인 좌석을 확인하고 있어요.</p>
          ) : status === 'error' ? (
            <>
              <p>이용 상태를 확인하지 못했어요.</p>
              <Button onClick={() => void refresh()}>다시 확인하기</Button>
            </>
          ) : (
            <>
              <p>{active ? `${session.seatId} 좌석의 이용 시간을 확인하세요.` : '원하는 자리와 시간을 골라 보세요.'}</p>
              <ButtonLink to={active ? PATHS.mySeat : PATHS.booking}>
                {active ? '내 좌석' : '좌석 예약하기'} <Arrow />
              </ButtonLink>
            </>
          )}
        </div>
        <div className="home-coin" aria-hidden="true">
          <BrandLogo variant="symbol" />
        </div>
      </div>
    </section>
  )
}

// 예약 화면과 같은 목록을 세어 전체 좌석 수만 보여 준다.
const zones = Object.keys(SEAT_ZONE_LABEL) as SeatZone[]

const seatCounts = zones.map((zone) => ({
  label: SEAT_ZONE_LABEL[zone],
  count: SEATS.filter((seat) => seat.zone === zone).length,
}))

function useCountProgress() {
  const [media] = useState(() => window.matchMedia?.('(prefers-reduced-motion: no-preference)'))
  const [progress, setProgress] = useState(() => media?.matches && typeof window.requestAnimationFrame === 'function' ? 0 : 1)
  useEffect(() => {
    if (!media?.matches || !window.requestAnimationFrame) return
    let frame: number
    let start: number | undefined
    function tick(now: number) {
      start ??= now
      const fraction = Math.min(1, (now - start) / 1400)
      setProgress(1 - (1 - fraction) ** 3)
      if (fraction < 1) frame = requestAnimationFrame(tick)
    }
    function finish() {
      cancelAnimationFrame(frame)
      setProgress(1)
    }
    frame = requestAnimationFrame(tick)
    media.addEventListener('change', finish)
    return () => {
      cancelAnimationFrame(frame)
      media.removeEventListener('change', finish)
    }
  }, [media])
  return progress
}

function SeatCounts() {
  const progress = useCountProgress()
  return (
    <dl className="home-width home-counts" aria-label="좌석 구성">
      {[{ label: '전체 좌석', count: SEATS.length }, ...seatCounts].map(({ label, count }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            <span className="sr-only">{count}석</span>
            <span aria-hidden="true"><strong>{Math.round(progress * count)}</strong>석</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

type Preview = 'speaker' | 'space'

function Previews() {
  // 그래픽 자원을 아끼려고 3D는 한 번에 하나만 연다.
  const [open, setOpen] = useState<Preview | null>(null)
  const viewer = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (open) viewer.current?.scrollIntoView?.({ block: 'nearest' })
  }, [open])
  const toggle = (id: Preview, label: string) => (
    <Button variant="plain" aria-expanded={open === id} aria-controls="home-viewer"
      onClick={() => setOpen(open === id ? null : id)}>
      {label} 3D {open === id ? '닫기' : '보기'}
    </Button>
  )

  return (
    <section className="home-width home-previews" aria-labelledby="preview-title">
      <div className="preview-heading qd-reveal">
        <h2 id="preview-title">미리보기</h2>
      </div>
      <div className="preview-pair">
        <article className="speaker-preview qd-reveal">
          <div>
            <h3>QuietDesk 스피커</h3>
            <p>소음 분석과 집중 사운드를 한곳에</p>
            <div className="preview-actions">
              {toggle('speaker', '스피커')}
              <ButtonLink variant="plain" to={PATHS.experience}>스피커 소개 <Arrow /></ButtonLink>
            </div>
          </div>
          <img src={speaker} alt="짙은 파란 천으로 감싼 원통형 스피커" width="340" height="215" />
        </article>
        <article className="space-preview qd-reveal">
          <h3>공간 둘러보기</h3>
          <p>자습실 · 총 {SEATS.length}석</p>
          <img src={carrel} alt="원목 칸막이와 초록색 의자가 있는 집중석" width="260" height="215" />
          <div className="preview-actions">{toggle('space', '공간')}</div>
          <details>
            <summary>좌석 유형 보기 <Arrow /></summary>
            <dl>
              {seatCounts.map(({ label, count }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{count}석</dd>
                </div>
              ))}
            </dl>
          </details>
        </article>
      </div>
      <div id="home-viewer" ref={viewer} className={open ? 'home-viewer' : undefined}>
        {open === 'speaker' && <SpeakerViewer />}
        {open === 'space' && <SpaceViewer />}
      </div>
    </section>
  )
}

export default function HomePage() {
  const home = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!home.current || !window.IntersectionObserver) return
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('is-visible')
        observer.unobserve(entry.target)
      }
    })
    home.current.querySelectorAll('.qd-reveal').forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={home}>
      <SeatAction />
      <SeatCounts />
      <WaveHero />
      <Previews />
    </div>
  )
}

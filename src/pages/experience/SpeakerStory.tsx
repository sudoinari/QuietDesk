// 스피커 3D 화면. 외형·단면·분해를 고르고, 부품을 골라 설명을 읽는다.
// 화면을 내리면 스피커가 조금씩 분해된다. 스크롤을 가로채지 않고 위치만 읽는다.
import { useEffect, useId, useRef, useState } from 'react'
import type { mountSpeaker, SpeakerPartId, SpeakerView } from '@/three/speaker'
// 부품 표는 3D 코드 없이도 읽을 수 있다. 무거운 뷰어는 화면이 뜬 뒤에 내려받는다.
import { speakerParts } from '@/three/speaker/parts'
import { Button } from '@/ui'

const VIEWS: readonly { readonly view: SpeakerView; readonly label: string }[] = [
  { view: 'exterior', label: '외형' },
  { view: 'section', label: '단면' },
  { view: 'exploded', label: '분해' },
]

/** 이보다 낮은 화면(가로로 돌린 휴대전화 등)에서는 분해 연출을 켜지 않는다. */
const MIN_STORY_HEIGHT = 560

type Viewer = ReturnType<typeof mountSpeaker>

/** 화면을 내리면 차례로 설명하는 부품. 소리를 받아서 내보내기까지의 순서다. */
const TOUR: readonly { readonly id: SpeakerPartId; readonly lead: string }[] = [
  { id: 'microphone', lead: '1. 주변 소리를 받아요' },
  { id: 'board', lead: '2. 받은 소리를 계산해 뒤집어요' },
  { id: 'driverL', lead: '3. 뒤집은 소리를 내보내요' },
  { id: 'chamberL', lead: '4. 뒤쪽 공기 공간이 소리를 받쳐요' },
  { id: 'radiatorL', lead: '5. 낮은 소리를 보태요' },
  { id: 'battery', lead: '6. 전지가 전기 에너지를 공급해요' },
]
/** 모형이 이만큼 벌어진 뒤부터 부품을 하나씩 짚는다. */
const TOUR_FROM = 0.25

/** 움직임 줄이기를 켰거나 화면이 낮으면 연출 없이 버튼으로만 본다. */
function canTellStory() {
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches && window.innerHeight >= MIN_STORY_HEIGHT
}

/** 연출에 쓰는 스크롤 길이(화면 높이의 몇 배). experience.css의 300svh와 맞춘다. */
const STORY_SCREENS = 3
const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/** 연출 구간을 얼마나 지나왔는지(0~1). 넓은 화면에서는 옆 칸 때문에 구간이 길어져 길이를 제한한다. */
function scrollProgress(track: HTMLElement, pinned: HTMLElement) {
  const box = track.getBoundingClientRect()
  const distance = Math.min(box.height - pinned.offsetHeight, window.innerHeight * STORY_SCREENS)
  return distance <= 0 ? 0 : clamp01(-box.top / distance)
}

/** 지나온 정도를 분해율(0~1)로 바꾼다. 분해한 뒤에는 작아지기 전에 다시 합친다. */
function explodeAt(progress: number) {
  return progress <= 0.82 ? clamp01((progress - 0.1) / 0.7) : clamp01(1 - (progress - 0.82) / 0.1)
}

/** 0이면 넓은 소개 화면, 1이면 원래 자리(왼쪽 칸). */
function dockAt(progress: number) {
  const x = clamp01((progress - 0.86) / 0.14)
  return x * x * (3 - 2 * x)
}

export function SpeakerStory() {
  const headingId = useId()
  const partId = useId()
  const hostRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const pinnedRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<Viewer | null>(null)
  const [load, setLoad] = useState<'loading' | 'ready' | 'static' | 'failed'>('loading')
  const ready = load === 'ready' || load === 'static'
  const failed = load === 'failed'
  const [view, setView] = useState<SpeakerView>('exterior')
  const [selected, setSelected] = useState<SpeakerPartId | null>(null)
  const [motion, setMotion] = useState(canTellStory)
  const story = motion && load === 'ready'
  // 직접 고른 뒤에는 스크롤이 화면을 바꾸지 않는다.
  const [manual, setManual] = useState(false)
  const [step, setStep] = useState(-1)
  const [docked, setDocked] = useState(false)
  const tour = story && !manual && step >= 0 ? TOUR[step] : null
  const tourPart = tour && speakerParts.find((item) => item.id === tour.id)
  useEffect(() => {
    viewerRef.current?.highlight?.(tour?.id ?? null)
  }, [tour?.id])

  // 화면 회전이나 접근성 설정 변경도 새로고침 없이 반영한다.
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const update = () => setMotion(canTellStory())
    media?.addEventListener?.('change', update)
    window.addEventListener('resize', update)
    return () => {
      media?.removeEventListener?.('change', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    let closed = false
    const open = async () => {
      try {
        if (typeof ResizeObserver === 'undefined') throw new Error('3D를 열 수 없는 환경')
        const viewer = await import('@/three/speaker')
        // 내려받는 사이에 화면을 떠났으면 만들지 않는다.
        if (closed) return
        viewerRef.current = viewer.mountSpeaker(host, {
          onView: setView,
          onSelect: (part) => {
            setSelected(part?.id ?? null)
            if (part) setManual(true)
          },
        })
        setLoad(viewerRef.current.isStatic ? 'static' : 'ready')
      } catch {
        if (closed) return
        host.replaceChildren()
        setLoad('failed')
      }
    }
    void open()
    return () => {
      closed = true
      viewerRef.current?.dispose()
      viewerRef.current = null
    }
  }, [])

  // 소개 화면이 원래 자리로 줄어드는 정도. 직접 보기를 고른 뒤에도 스크롤을 따라간다.
  useEffect(() => {
    const track = trackRef.current
    const pinned = pinnedRef.current
    if (!story || !track || !pinned) return undefined
    let pending = 0
    const apply = () => {
      pending = 0
      const dock = dockAt(scrollProgress(track, pinned))
      track.parentElement?.style.setProperty('--dock', dock.toFixed(3))
      setDocked(dock > 0.5)
    }
    const onScroll = () => {
      pending ||= requestAnimationFrame(apply)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    onScroll()
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(pending)
      track.parentElement?.style.removeProperty('--dock')
    }
  }, [story])

  useEffect(() => {
    const track = trackRef.current
    const pinned = pinnedRef.current
    if (!story || manual || !track || !pinned) return undefined
    let last = -1
    let pending = 0
    const apply = () => {
      pending = 0
      const next = explodeAt(scrollProgress(track, pinned))
      if (next === last) return
      last = next
      const nextView = next === 0 ? 'exterior' : 'exploded'
      viewerRef.current?.setView(nextView, next)
      setView(nextView)
      setStep(next < TOUR_FROM ? -1 : Math.min(TOUR.length - 1, Math.floor(((next - TOUR_FROM) / (1 - TOUR_FROM)) * TOUR.length)))
    }
    const onScroll = () => {
      pending ||= requestAnimationFrame(apply)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    // 3D를 내려받는 동안 이미 내려왔을 수 있어 한 번 맞춘다.
    onScroll()
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(pending)
    }
  }, [manual, story])

  const choosePart = (id: SpeakerPartId | null) => {
    setManual(true)
    setSelected(id)
    viewerRef.current?.select(id)
  }
  const chooseView = (next: SpeakerView) => {
    setManual(true)
    // 특정 부품을 확대하고 있어도 보기 버튼은 모형 전체를 보여 준다.
    if (selected) choosePart(null)
    setView(next)
    viewerRef.current?.setView(next)
  }
  const resumeStory = () => {
    const track = trackRef.current
    const pinned = pinnedRef.current
    if (!track || !pinned) return
    const fraction = explodeAt(scrollProgress(track, pinned))
    const next = fraction === 0 ? 'exterior' : 'exploded'
    viewerRef.current?.select(null)
    viewerRef.current?.setView(next, fraction)
    setSelected(null)
    setView(next)
    setManual(false)
  }

  return (
    <section ref={trackRef} aria-labelledby={headingId} className="exp-story" data-scroll={story} data-stage={story && !docked ? 'full' : 'docked'}>
      <div ref={pinnedRef} className="exp-pin">
        <div className="exp-toolbar">
          <h2 id={headingId} className="exp-title">QuietDesk 스피커<span className="sr-only"> 구조</span></h2>
          {ready && (
            <div role="group" aria-label="보는 방식" className="exp-views qd-segment">
              {VIEWS.map(({ view: mode, label }) => (
                <button key={mode} type="button" aria-pressed={view === mode} onClick={() => chooseView(mode)}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative">
          {load === 'loading' && (
            <p role="status" className="absolute inset-0 grid place-items-center text-white">3D 모형을 불러오고 있어요.</p>
          )}
          <div ref={hostRef} className={failed ? 'hidden' : 'exp-viewer'} />
          {tour && tourPart && (
            <div key={tour.id} className="exp-tour" aria-live="polite">
              <p className="exp-tour-lead">{tour.lead}</p>
              <p className="exp-tour-name">{tourPart.name}</p>
              <p>{tourPart.role}</p>
              <p aria-hidden="true" className="exp-tour-dots">
                {TOUR.map((item, i) => <i key={item.id} data-on={i <= step} />)}
              </p>
            </div>
          )}
        </div>
        {failed ? (
          <p role="alert">3D를 열 수 없어 부품 설명을 펼쳤어요.</p>
        ) : (
          <div className="exp-hint">
            {story && manual ? (
              <Button variant="plain" onClick={resumeStory}>스크롤 분해 다시 켜기</Button>
            ) : story ? (
              <p>아래로 스크롤하면 모형이 분해돼요. 가로로 끌어 돌려 보세요.</p>
            ) : load === 'static' ? (
              <p>정적 화면이에요. 위 버튼으로 외형, 단면, 분해 모습을 볼 수 있어요.</p>
            ) : ready && <p>버튼으로 보기를 바꾸거나 가로로 끌어 돌려 보세요.</p>}
          </div>
        )}

        {/* 뷰어는 고른 부품의 설명을 모형 아래에 표시한다. */}
        {ready && (
          <div className="flex items-center gap-3">
            <label htmlFor={partId} className="font-semibold whitespace-nowrap">부품</label>
            <select
              id={partId}
              className="qd-input"
              value={selected ?? ''}
              onChange={(event) => choosePart(speakerParts.find((item) => item.id === event.target.value)?.id ?? null)}
            >
              <option value="">전체 보기</option>
              {speakerParts.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </div>
        )}

        <details open={failed || undefined} className="mt-2">
          <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold">
            부품 {speakerParts.length}개 설명 모두 보기
          </summary>
          <dl className="mt-2 grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {speakerParts.map((item) => (
              <div key={item.id}>
                <dt className="font-semibold">{item.name}</dt>
                <dd className="text-sm text-muted">{item.role}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>
    </section>
  )
}

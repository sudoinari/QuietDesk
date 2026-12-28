import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { sampleField, wavelength } from '@/domain/acoustics'
import { ROOM, SEAT_LAYOUTS } from '@/domain/seats'
import { db, percent, type Experiment } from './experiment'
import { mapPainter, type View } from './drawMap'
import { useMedia } from './useExperiment'
import type { SeatId } from '@/contracts'

const views = { pressure: '파장의 모습', direction: '이동 방향', change: '변화 지도' } as const

function Probe({ result, index }: { result: Experiment; index: number }) {
  const { grid, stepX, stepZ } = result.stats
  const x = (index % grid.columns) * stepX
  const z = Math.floor(index / grid.columns) * stepZ
  const nearest = SEAT_LAYOUTS.find(seat => Math.hypot(seat.x - x, seat.z - z) <= 0.37)
  const data = nearest ? result.seats.find(s => s.id === nearest.id)!.reading : sampleField(result.field, { x, z })
  const { before, after, reductionDb } = data
  return <div className="sp-tip" role="tooltip" id="sp-tip" style={{
    left: x > ROOM.width / 2 ? '3%' : 'auto', right: x > ROOM.width / 2 ? 'auto' : '3%',
    top: z > ROOM.depth / 2 ? '5%' : 'auto', bottom: z > ROOM.depth / 2 ? 'auto' : '5%',
  }}>
    <b>{nearest ? nearest.id + ' 좌석' : x.toFixed(2) + ' × ' + z.toFixed(2) + ' m'}</b>
    <br />RMS {before.rms.toFixed(3)} → {after.rms.toFixed(3)}
    <br />감소량 {db(reductionDb)}{reductionDb !== null && ' dB'}
  </div>
}

export function FieldMap({ result, selected }: { result: Experiment; selected: SeatId }) {
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const [view, setView] = useState<View>('pressure')
  const [playing, setPlaying] = useState(!reduced)
  const [split, setSplit] = useState(50)
  const [index, setIndex] = useState<number>()
  const canvas = useRef<HTMLCanvasElement>(null)
  const seconds = useRef(0)
  const { stats, settings, sources } = result
  const source = sources.find(s => s.seatId === selected) ?? sources[0]
  const { columns, rows } = stats.grid
  const probe = index === undefined ? undefined : Math.min(index, columns * rows - 1)

  useEffect(() => {
    if (reduced) setPlaying(false)
  }, [reduced])

  useEffect(() => {
    const element = canvas.current
    if (!element) return
    const paint = mapPainter(element, result, view, split / 100, source)
    if (!paint) return
    const redraw = () => paint(seconds.current)
    redraw()
    const observer = new ResizeObserver(redraw)
    observer.observe(element)
    let frame = 0
    let previous = performance.now()
    // 1초 동안 가상 시간 1 ms를 흘려보낸다. 탭을 벗어난 시간은 건너뛴다.
    const tick = (now: number) => {
      if (now - previous >= 32) {
        seconds.current = (seconds.current + Math.min(now - previous, 64) / 1e6) % 0.02
        previous = now
        redraw()
      }
      frame = requestAnimationFrame(tick)
    }
    if (view === 'pressure' && playing && source) frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [result, view, playing, split, source])

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const col = Math.round((event.clientX - box.left) / box.width * (columns - 1))
    const row = Math.round((event.clientY - box.top) / box.height * (rows - 1))
    setIndex(Math.max(0, Math.min(rows * columns - 1, row * columns + col)))
  }

  return <section aria-label="공간 지도">
    <div className="sp-tabs">
      {(Object.keys(views) as View[]).map(key =>
        <button key={key} aria-pressed={view === key} onClick={() => setView(key)}>{views[key]}</button>)}
    </div>
    <div className="sp-map">
      <canvas ref={canvas} tabIndex={0} role="img" aria-describedby={probe === undefined ? undefined : 'sp-tip'}
        aria-label={views[view] + ' · 방향키로 격자 탐색, Esc로 닫기. 좌석별 수치는 아래 표에서 확인하세요.'}
        onPointerMove={point} onPointerDown={point}
        onPointerLeave={e => { if (e.pointerType === 'mouse') setIndex(undefined) }}
        onFocus={() => setIndex(i => i ?? Math.floor(rows / 2) * columns + Math.floor(columns / 2))}
        onBlur={() => setIndex(undefined)}
        onKeyDown={e => {
          if (e.key === 'Escape') setIndex(undefined)
          const i = probe ?? 0
          const next: Record<string, number> = {
            ArrowLeft: i % columns ? i - 1 : i, ArrowRight: (i + 1) % columns ? i + 1 : i,
            ArrowUp: i - columns, ArrowDown: i + columns,
          }
          if (e.key in next) {
            e.preventDefault()
            setIndex(Math.max(0, Math.min(rows * columns - 1, next[e.key])))
          }
        }} />
      {probe !== undefined && <>
        <span className="sp-cross" style={{ left: probe % columns / (columns - 1) * 100 + '%',
          top: Math.floor(probe / columns) / (rows - 1) * 100 + '%' }} />
        <Probe result={result} index={probe} />
      </>}
    </div>
    <div className="sp-key">
      <span><i className="sp-source" />음원 {sources.length}개</span>
      <span><i className="sp-target" />목표 {settings.target}</span>
      <span><i className="sp-near" />이웃 {settings.neighbor}</span>
      <span><i className="sp-driver" />스피커 {settings.speaker}</span>
    </div>
    {view === 'change' ? <div className="sp-key">
      <span><i className="sp-down" />감소 +6 dB 이상</span><span><i className="sp-same" />0</span>
      <span><i className="sp-up" />증가 −6 dB 이하</span><span><i className="sp-null" />계산 불가 {stats.unavailable}점</span>
    </div> : <>
      <label className="sp-split">
        <span>제어 전</span>
        <input aria-label="전후 비교" type="range" value={split}
          aria-valuetext={'제어 전 ' + split + '%, 제어 후 ' + (100 - split) + '%'}
          onChange={e => setSplit(Number(e.target.value))} />
        <span>제어 후</span>
      </label>
      {view === 'pressure' ? <div className="sp-key">
        <button className="sp-link" onClick={() => setPlaying(!playing)}>{playing ? 'Ⅱ 일시 정지' : '▶ 파동 재생'}</button>
        <span>순간 압력 −1 <i className="sp-gradient" /> +1</span>
        {source && <span>파면 {source.seatId} · {source.frequencyHz} Hz · λ {wavelength(source.frequencyHz).toFixed(3)} m</span>}
        <span>속도 1/1,000배</span>
      </div> : <p>화살표는 평균 에너지 흐름입니다. 방향이 정해지지 않은 점은 비워 둡니다.</p>}
    </>}
    <div className="sp-stats">
      <div>3 dB 이상 감소<strong className="sp-positive">{percent(stats.reducedRatio)}</strong></div>
      <div>3 dB 이상 증가<strong className="sp-negative">{percent(stats.increasedRatio)}</strong></div>
      <div>격자 간격 (m)<strong>{stats.stepX.toFixed(3)} × {stats.stepZ.toFixed(3)}</strong></div>
    </div>
    <p>전체 {columns} × {rows}점 기준 · 방 {ROOM.width} × {ROOM.depth} m · 보조선 1 m · Worker {result.elapsed.toFixed(1)} ms</p>
    {stats.underResolved && <p>격자 간격이 최단 파장의 1/6({stats.maxStepM?.toFixed(3)} m)보다 넓어 세부 무늬와 면적 비율은 근삿값입니다.</p>}
  </section>
}

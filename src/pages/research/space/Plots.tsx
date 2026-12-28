import { useEffect, useRef, useState } from 'react'
import type { SeatId } from '@/contracts'
import { simulate1D } from '@/domain/acoustics'
import { db, times, type Experiment } from './experiment'
import { Slider } from './Controls'

const navy = '#243c74'
const green = '#006d63'
const orange = '#b84a0b'

type Line = { values: number[]; color: string; dashed?: boolean; faint?: boolean }

// 공통 눈금으로 그려 상쇄 전후의 높이를 직접 비교한다.
function Plot({ lines, label, cursor }: { lines: Line[]; label: string; cursor?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const peak = Math.max(1, ...lines.map(line => Math.max(...line.values.map(Math.abs))))
  const limit = Math.ceil(peak * 10) / 10
  useEffect(() => {
    // 2D 캔버스가 없는 환경에서도 파형의 숫자는 그대로 표시한다.
    if (typeof CanvasRenderingContext2D === 'undefined') return
    const element = canvas.current
    const ctx = element?.getContext('2d')
    if (!element || !ctx) return
    const draw = () => {
      const width = element.clientWidth
      const height = element.clientHeight
      element.width = width * 2
      element.height = height * 2
      ctx.scale(2, 2)
      ctx.font = '12px system-ui'
      ctx.fillStyle = '#535960'
      const x = (i: number) => 37 + (width - 56) * i / (times.length - 1)
      const y = (p: number) => 12 + (height - 42) * (1 - p / limit) / 2
      ctx.textAlign = 'right'
      for (const p of [limit, 0, -limit]) {
        ctx.fillText(String(p), 31, y(p) + 4)
        ctx.fillStyle = p ? '#e1e3e4' : '#969eaa'
        ctx.fillRect(x(0), y(p), width - 56, 1)
        ctx.fillStyle = '#535960'
      }
      ctx.textAlign = 'center'
      for (let i = 0; i <= 4; i++) {
        ctx.fillText(String(i * 5), x(i * 60), height - 9)
        ctx.fillStyle = '#e1e3e4'
        ctx.fillRect(x(i * 60), 12, 1, height - 42)
        ctx.fillStyle = '#535960'
      }
      for (const { values, color, dashed, faint } of lines) {
        ctx.strokeStyle = color
        ctx.lineWidth = faint ? 1 : 2.2
        ctx.setLineDash(dashed ? [6, 4] : [])
        ctx.beginPath()
        values.forEach((p, i) => ctx.lineTo(x(i), y(p)))
        ctx.stroke()
      }
      if (cursor !== undefined) ctx.fillRect(x(cursor), 12, 2, height - 42)
    }
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(element)
    return () => observer.disconnect()
  }, [lines, limit, cursor])
  return <canvas className="sp-plot" ref={canvas} role="img" aria-label={label + ' · 상대 압력, 0~20 ms'} />
}

export function Observation({ result, selected }: { result: Experiment; selected: SeatId }) {
  const [spot, setSpot] = useState<'target' | 'neighbor'>('target')
  const [cursor, setCursor] = useState(30)
  const { waves, id } = result[spot]
  const chosen = Math.max(0, result.sources.findIndex(s => s.seatId === selected))
  const lines: Line[] = waves.individual.map(values => ({ values, color: '#70869a46', faint: true }))
  if (waves.individual[chosen]) lines.push({ values: waves.individual[chosen], color: orange })
  lines.push({ values: waves.before, color: navy, dashed: true }, { values: waves.after, color: green })

  return <section>
    <h2>관측점의 파형</h2>
    <div className="sp-tabs">
      <button aria-pressed={spot === 'target'} onClick={() => setSpot('target')}>목표 {result.target.id}</button>
      <button aria-pressed={spot === 'neighbor'} onClick={() => setSpot('neighbor')}>이웃 {result.neighbor.id}</button>
    </div>
    <Plot label={id + ' 음원별 파형과 합성 파형'} lines={lines} cursor={cursor} />
    <div className="sp-key">
      <span>회색 · 개별 음원</span>
      {result.sources[chosen] && <b className="sp-negative">{result.sources[chosen].seatId} {waves.individual[chosen][cursor].toFixed(3)}</b>}
      <b style={{ color: navy }}>점선 · 제어 전 합성 {waves.before[cursor].toFixed(3)}</b>
      <b className="sp-positive">제어 후 {waves.after[cursor].toFixed(3)}</b>
    </div>
    <Slider label="관측 시각" value={cursor / 12} max={20} step={1 / 12} unit=" ms"
      change={time => setCursor(Math.round(time * 12))} />
    <details>
      <summary>{id}에 도착한 음원별 순간 압력</summary>
      <table><thead><tr><th>좌석</th><th>Hz</th><th>진폭</th><th>위상 (°)</th><th>압력</th></tr></thead>
        <tbody>{result.sources.map((s, i) => <tr key={s.seatId}>
          <th>{s.seatId}</th><td>{s.frequencyHz}</td><td>{s.amplitude.toFixed(2)}</td>
          <td>{(s.phaseRad * 180 / Math.PI).toFixed(1)}</td><td>{waves.individual[i][cursor].toFixed(3)}</td>
        </tr>)}</tbody>
      </table>
    </details>
  </section>
}

export function OneDimension() {
  const [amplitude, setAmplitude] = useState(1)
  const [phase, setPhase] = useState(180)
  const [delay, setDelay] = useState(0)
  const samples = times.map(t => simulate1D({
    amplitude: 1, frequencyHz: 250, phaseRad: 0, controlAmplitude: amplitude,
    phaseErrorRad: (phase - 180) * Math.PI / 180, delaySeconds: delay / 1000,
  }, t))
  const { beforeRms, afterRms, reductionDb } = samples[0]
  return <section>
    <h2>1차원 상쇄 실험</h2>
    <p>원파는 250 Hz, 진폭 1로 고정합니다. 위상차 180°에서 2 ms 늦추면 두 파가 같은 방향으로 더해집니다.</p>
    <Plot label="원파와 제어파의 합" lines={[
      { values: samples.map(s => s.x), color: navy, dashed: true },
      { values: samples.map(s => s.y), color: orange },
      { values: samples.map(s => s.z), color: green },
    ]} />
    <div className="sp-key">
      <b style={{ color: navy }}>점선 · 원파</b><b className="sp-negative">제어파</b><b className="sp-positive">합성파</b>
      <span>시간 (ms)</span>
    </div>
    <Slider label="제어파 진폭" value={amplitude} max={2} step={0.05} change={setAmplitude} />
    <Slider label="위상차" value={phase} max={360} step={1} change={setPhase} unit="°" />
    <Slider label="지연" value={delay} max={4} step={0.05} change={setDelay} unit=" ms" />
    <div className="sp-line"><b>RMS {beforeRms.toFixed(3)} → {afterRms.toFixed(3)}</b>
      <b>{reductionDb === null ? '완전 상쇄 · dB 계산 불가' : db(reductionDb) + ' dB'}</b>
    </div>
  </section>
}

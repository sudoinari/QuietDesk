import { useState } from 'react'
import { SEAT_IDS, type SeatId } from '@/contracts'
import type { Placement, SeatSource, Tone } from '@/domain/acoustics'
import { frequencies, neighbors, type Settings } from './experiment'

export function Slider({ label, value, min = 0, max, step, unit = '', change }: {
  label: string; value: number; min?: number; max: number; step: number; unit?: string; change: (n: number) => void
}) {
  const display = Number(value.toFixed(2)) + unit
  return <label className="sp-slider">
    <span>{label}</span><b>{display}</b>
    <input type="range" aria-label={label} min={min} max={max} step={step} value={value}
      aria-valuetext={display} onChange={e => change(Number(e.target.value))} />
  </label>
}

const allOptions = SEAT_IDS.map(id => <option key={id}>{id}</option>)

function SeatSelect({ label, value, ids = SEAT_IDS, change }: {
  label: string; value: SeatId; ids?: readonly SeatId[]; change: (value: SeatId) => void
}) {
  return <label>{label}
    <select value={value} onChange={e => change(e.target.value as SeatId)}>
      {ids === SEAT_IDS ? allOptions : ids.map(id => <option key={id}>{id}</option>)}
    </select>
  </label>
}

const modes = { representative: '대표', occupied: '사용 중', all: '50석 전체' } as const
type Mode = Placement['mode']
interface Props {
  settings: Settings
  update: (patch: Partial<Settings>) => void
  mode: Mode
  setMode: (mode: Mode) => void
  sources: SeatSource[]
  selected: SeatId
  select: (id: SeatId) => void
}

export function Controls({ settings, update, mode, setMode, sources, selected, select }: Props) {
  const [seedText, setSeedText] = useState(String(settings.seed))
  const { target, neighbor, speaker, count, representatives, edits, frequency } = settings
  const source = sources.find(s => s.seatId === selected) ?? sources[0]
  const edit = (tone: Partial<Tone>) => update({
    edits: { ...edits, [source.seatId]: { ...edits[source.seatId], ...tone } },
  })
  // 공통 주파수로 돌아가도 직접 수정한 진폭과 위상은 그대로 둔다.
  function tune(frequency: number) {
    const next = Object.fromEntries(Object.entries(edits).map(([id, { frequencyHz: _hz, ...tone }]) => [id, tone]))
    update({ frequency, edits: next })
  }

  return <aside aria-label="실험 조건">
    <div className="sp-tabs">
      {(Object.keys(modes) as Mode[]).map(key =>
        <button key={key} aria-pressed={key === mode} onClick={() => setMode(key)}>{modes[key]}</button>)}
    </div>
    {mode === 'representative' && <>
      <div className="sp-line">
        <b>대표 음원</b>
        <div className="sp-count">{[1, 2, 3].map(n =>
          <button key={n} aria-pressed={count === n} onClick={() => update({ count: n })}>{n}개</button>)}</div>
      </div>
      <div className="sp-fields">
        {representatives.slice(0, count).map((id, i) =>
          <SeatSelect key={i} label={'음원 ' + (i + 1)} value={id}
            ids={SEAT_IDS.filter(s => s === id || !representatives.slice(0, count).includes(s))}
            change={next => {
              const ids = [...representatives]
              const other = ids.indexOf(next)
              if (other >= 0) ids[other] = id
              ids[i] = next
              update({ representatives: ids })
              select(next)
            }} />)}
      </div>
    </>}
    {mode === 'occupied' && <p>입실 중인 좌석에만 합성 음원을 둡니다. 외출과 예약은 제외합니다.</p>}
    <div className="sp-fields">
      <SeatSelect label="목표 좌석" value={target} change={target =>
        update({ target, neighbor: neighbors(target)[0].id, speaker: target })} />
      <SeatSelect label="이웃 좌석" value={neighbor} ids={neighbors(target).map(s => s.id)}
        change={neighbor => update({ neighbor })} />
      <SeatSelect label="스피커" value={speaker} change={speaker => update({ speaker })} />
    </div>
    <Slider label="스피커 진폭 상한" value={settings.limit} max={2} step={0.01} change={limit => update({ limit })} />
    <div className="sp-fields">
      <label>공통 주파수
        <select value={frequency} onChange={e => tune(Number(e.target.value))}>
          <option value="0">시드별 혼합</option>
          {frequencies.map(hz => <option key={hz} value={hz}>{hz} Hz</option>)}
        </select>
      </label>
      <label>조절할 음원
        <select value={source?.seatId ?? ''} disabled={!source} onChange={e => select(e.target.value as SeatId)}>
          {!source && <option value="">없음</option>}
          {sources.map(s => <option key={s.seatId}>{s.seatId}</option>)}
        </select>
      </label>
    </div>
    {source && <div className="sp-tune">
      <label className="sp-line">{source.seatId} 주파수
        <select value={source.frequencyHz} onChange={e => edit({ frequencyHz: Number(e.target.value) })}>
          {frequencies.map(hz => <option key={hz} value={hz}>{hz} Hz</option>)}
        </select>
      </label>
      <Slider label={source.seatId + ' 세기 (상대 진폭)'} value={source.amplitude} max={2} step={0.01}
        change={amplitude => edit({ amplitude })} />
      <Slider label={source.seatId + ' 위상'} value={source.phaseRad * 180 / Math.PI} max={360} step={1}
        unit="°" change={n => edit({ phaseRad: n * Math.PI / 180 })} />
    </div>}
    <form onSubmit={e => { e.preventDefault(); update({ seed: Number(seedText), edits: {} }) }}>
      <label>시드
        <input type="number" min="0" max="4294967295" required value={seedText}
          onChange={e => setSeedText(e.target.value)} />
      </label>
      <button>시드 적용</button>
    </form>
    <p>현재 시드 {settings.seed} · 적용하면 좌석별 수정값을 지웁니다. 공통 주파수를 바꾸면 개별 주파수를 초기화합니다.</p>
  </aside>
}

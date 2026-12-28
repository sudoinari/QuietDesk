import { memo, useMemo, useState } from 'react'
import { ROOM } from '@/domain/seats'
import type { SeatId } from '@/contracts'
import { SOUND_SPEED, type Placement } from '@/domain/acoustics'
import { Controls } from './Controls'
import { db, initial, percent, sourcesFor, type Experiment, type Reading } from './experiment'
import { FieldMap } from './FieldMap'
import { Observation, OneDimension } from './Plots'
import { useExperiment } from './useExperiment'
import './space.css'

// 양수는 감소, 음수는 증가다. 전후 중 하나가 0에 가까우면 비율을 만들지 않는다.
function Change({ reading, unit = false }: { reading: Reading; unit?: boolean }) {
  const n = reading.reductionDb
  if (n === null) return <span>계산 불가</span>
  return <span className={n >= 0.005 ? 'sp-positive' : n <= -0.005 ? 'sp-negative' : ''}>
    {db(n)}{unit && ' dB'}
  </span>
}

function Results({ result }: { result: Experiment }) {
  return <div className="sp-results">
    {([result.target, result.neighbor]).map(({ id, reading }, i) =>
      <div key={id}>
        <b>{i ? '이웃' : '목표'} {id} · 감소량</b>
        <strong><Change reading={reading} unit /></strong>
        <span>RMS {reading.before.rms.toFixed(3)} → {reading.after.rms.toFixed(3)}</span>
      </div>)}
  </div>
}

const Tables = memo(function Tables({ result }: { result: Experiment }) {
  const { target, neighbor, comparisons, seats, settings } = result
  return <section className="sp-section">
    <h2>조건별 감소량 <small>단위 dB</small></h2>
    <p>각 표의 첫 열만 바꿉니다. 시드 {settings.seed}, 진폭 상한 {settings.limit}과 두 관측점은 고정합니다.
      음원 1개는 {settings.representatives[0]}, 3개는 {settings.representatives.join(' · ')}입니다.</p>
    <div className="sp-tables">
      {comparisons.map(group =>
        <table key={group.title}>
          <caption>{group.title}</caption>
          <thead><tr><th>조건</th><th>목표 {target.id}</th><th>이웃 {neighbor.id}</th></tr></thead>
          <tbody>{group.rows.map(row =>
            <tr key={row.label}><th>{row.label}</th><td><Change reading={row.target} /></td><td><Change reading={row.neighbor} /></td></tr>)}</tbody>
        </table>)}
    </div>
    <details>
      <summary>50석 전체 상대 음압과 감소량</summary>
      <table>
        <thead><tr><th>좌석</th><th>음원</th><th>전 RMS</th><th>후 RMS</th><th>감소량 (dB)</th></tr></thead>
        <tbody>{seats.map(({ id, reading }) =>
          <tr key={id}><th>{id}</th>
            <td>{result.sources.some(s => s.seatId === id) ? '예' : '아니요'}</td>
            <td>{reading.before.rms.toFixed(3)}</td><td>{reading.after.rms.toFixed(3)}</td>
            <td><Change reading={reading} /></td>
          </tr>)}</tbody>
      </table>
    </details>
  </section>
})

// 슬라이더를 움직이는 동안에는 직전 결과를 다시 그리지 않는다.
const MapPanel = memo(FieldMap)
const WavePanel = memo(Observation)
const InterferencePanel = memo(OneDimension)

export default function ResearchSpacePage() {
  const [settings, setSettings] = useState(initial)
  const [mode, setMode] = useState<Placement['mode']>('representative')
  const [selected, select] = useState<SeatId>(initial.representatives[0])
  const { result, pending, request, error } = useExperiment(settings, mode)
  // 조작부는 즉시 바뀌고, 결과 패널은 하나의 계산이 모두 끝났을 때 함께 바뀐다.
  const sources = useMemo(() => request ? sourcesFor(request.settings, request.placement) : [], [request])

  return <article className="space-lab">
    <div className="sp-intro">
      <div>
        <b className="sp-eyebrow">QuietDesk / 유영재팀</b>
        <h1>공간 음파 실험</h1>
        <p>여러 자리의 파동은 어떻게 합쳐지고, 언제 목표 좌석의 상대 음압이 낮아질까요?</p>
      </div>
      {result && <Results result={result} />}
    </div>
    <div aria-live="polite" className="sp-status">
      {error || (pending ? result ? <span>새 조건 계산 중 · 이전 결과 표시</span> : '음파를 계산하고 있습니다.' :
        !sources.length ? '입실 중인 좌석이 없습니다. 대표 음원이나 50석 전체를 선택하세요.' :
        result?.field.combination === 'silent' ? '모든 진폭이 0이라 감소량을 계산할 수 없습니다.' : '')}
    </div>
    <div className="sp-work">
      <div aria-busy={pending}>
        {/* 첫 계산이 끝날 때 조작부가 밀리지 않게 지도 자리를 비워 둔다. */}
        {!result && pending && <div className="sp-wait" style={{ aspectRatio: ROOM.width / ROOM.depth }} aria-hidden="true" />}
        {result && <>
          <MapPanel result={result} selected={selected} />
          <p className="sp-note">목표점에서 합성파와 반대인 파를 만듭니다. 진폭 상한을 적용한 출력은 필요한 진폭의
            {' '}{result.field.bands.length ? percent(result.field.controlScale) : '—'}입니다.
            목표점의 상쇄가 공간 전체의 상쇄를 뜻하지 않습니다.</p>
        </>}
      </div>
      <Controls mode={mode} setMode={setMode} settings={settings} sources={sources}
        selected={selected} select={select} update={patch => setSettings(s => ({ ...s, ...patch }))} />
    </div>
    <p className="sp-guide">상대 음압의 크기(RMS)를 비교합니다. 감소량 = 20 log₁₀(제어 전 RMS / 제어 후 RMS).
      양수는 감소, 음수는 증가입니다. 무음이나 완전 상쇄로 한쪽이 0에 가까우면 dB는 계산 불가입니다.</p>
    {result && <Tables result={result} />}
    <div className="sp-section sp-plots">
      {result && <WavePanel result={result} selected={selected} />}
      <InterferencePanel />
    </div>
    <section className="sp-section">
      <h2>계산 가정과 한계</h2>
      <p>계산에 쓰는 소리 속도는 {SOUND_SPEED} m/s입니다. 파장은 속도를 주파수로 나눈 길이입니다.
        좌석 중앙에서 귀 위치까지의 수평 거리로 지연을 구하고, 거리에 반비례하게 진폭을 줄입니다. 0.1 m 안에서는 진폭을 고정합니다.</p>
      <p>순간 압력은 파형을 그대로 더합니다. RMS는 같은 주파수끼리 위상을 고려해 합친 뒤 서로 다른 주파수의 에너지를 더해 구합니다.
        스피커에서 목표점까지의 거리와 위상 변화를 보정하고, 진폭 합이 상한을 넘으면 모든 주파수를 같은 비율로 줄입니다.</p>
      <p>공간 지도는 직접파만 계산하며 반사·흡음·회절·제어 지연은 생략합니다. 지연은 별도 1차원 실험에서만 조절합니다.
        이 결과로 실제 자습실의 소음 감소를 예측할 수 없습니다.</p>
    </section>
  </article>
}

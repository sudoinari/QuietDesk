// 원본, 역위상, 합친 소리를 그래프로 비교한다. 값은 식으로 계산하며 소리로 내지 않는다.
import { useMemo, useState, type PointerEvent } from 'react'
import { simulate1D, type Interference } from '@/domain/acoustics'
import { DATA_SOURCE_LABEL, type DataSource } from '@/contracts'
import { Button } from '@/ui'

/** 그래프에 보여 주는 시간 길이(ms)와 점의 수. */
const WINDOW_MS = 20
const POINTS = 400
/** 세 그래프의 세로 눈금은 같다. 원본과 역위상의 진폭이 최대 1이라 합은 ±2를 넘지 않는다. */
const FULL_SCALE = 2
const TABLE_TIMES_MS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4]

/** 처음 값은 예시다. 조금 늦게 보내 다 지워지지 않는 모습부터 보여 준다. */
const DEFAULTS = { frequencyHz: 200, amplitude: 0.8, controlAmplitude: 0.8, phaseErrorDeg: 0, delayMs: 0.2 }

type Settings = typeof DEFAULTS

const CONTROLS: readonly {
  readonly key: keyof Settings
  readonly label: string
  readonly min: number
  readonly max: number
  readonly step: number
  readonly unit: string
}[] = [
  { key: 'frequencyHz', label: '주파수', min: 50, max: 1000, step: 10, unit: 'Hz' },
  { key: 'amplitude', label: '원본 진폭', min: 0, max: 1, step: 0.05, unit: '' },
  { key: 'controlAmplitude', label: '역위상 진폭', min: 0, max: 1, step: 0.05, unit: '' },
  { key: 'phaseErrorDeg', label: '위상 오차', min: -180, max: 180, step: 5, unit: '°' },
  { key: 'delayMs', label: '지연', min: 0, max: 5, step: 0.1, unit: 'ms' },
]

const GRAPHS = [
  { key: 'x', title: '원본', source: 'synthetic' },
  { key: 'y', title: '역위상', source: 'simulated' },
  { key: 'z', title: '합성(원본 + 역위상)', source: 'simulated' },
] as const satisfies readonly { key: 'x' | 'y' | 'z'; title: string; source: DataSource }[]

const toInterference = (settings: Settings): Interference => ({
  frequencyHz: settings.frequencyHz,
  amplitude: settings.amplitude,
  phaseRad: 0,
  controlAmplitude: settings.controlAmplitude,
  delaySeconds: settings.delayMs / 1000,
  phaseErrorRad: (settings.phaseErrorDeg * Math.PI) / 180,
})

/** 불규칙한 소음 예시: 주파수·크기가 다른 사인파를 섞는다. 크기의 합은 1이라 눈금을 넘지 않는다. */
const MIX = [
  { ratio: 1, weight: 0.4 },
  { ratio: 1.73, weight: 0.25 },
  { ratio: 2.61, weight: 0.2 },
  { ratio: 0.43, weight: 0.15 },
] as const
const newPhases = () => MIX.map(() => Math.random() * Math.PI * 2)

type Point = Pick<ReturnType<typeof simulate1D>, 'x' | 'y' | 'z' | 'beforeRms' | 'afterRms' | 'reductionDb'>

/** phases가 없으면 사인파 하나, 있으면 여러 사인파를 더한 소음을 계산한다. */
function makeWave(input: Interference, phases: readonly number[] | null): (timeSeconds: number) => Point {
  if (!phases) return (time) => simulate1D(input, time)
  const add = (time: number) => MIX.reduce((sum, { ratio, weight }, i) => {
    const part = simulate1D({ ...input, frequencyHz: input.frequencyHz * ratio, phaseRad: phases[i] }, time)
    return { x: sum.x + weight * part.x, y: sum.y + weight * part.y }
  }, { x: 0, y: 0 })
  // 섞인 소리는 1초 동안의 값으로 실효값(RMS)을 구한다.
  let before = 0
  let after = 0
  for (let i = 0; i < 4000; i += 1) {
    const { x, y } = add(i / 4000)
    before += x * x
    after += (x + y) * (x + y)
  }
  const beforeRms = Math.sqrt(before / 4000)
  const afterRms = Math.sqrt(after / 4000)
  const reductionDb = beforeRms > 1e-9 && afterRms > 1e-9 ? 20 * Math.log10(beforeRms / afterRms) : null
  return (time) => {
    const { x, y } = add(time)
    return { x, y, z: x + y, beforeRms, afterRms, reductionDb }
  }
}

/** 감소량을 말로 바꾼다. 양수는 작아짐, 음수는 커짐이다. */
export function describeChange(beforeRms: number, afterRms: number, reduction: number | null): string {
  if (reduction === null) {
    return beforeRms <= afterRms
      ? '원본 소리가 없어 변화량을 계산할 수 없어요.'
      : '계산에서는 남는 소리가 없어요. 이때는 dB로 나타낼 수 없어요.'
  }
  if (Math.abs(reduction) < 0.05) return '원본과 크기가 거의 같아요.'
  return reduction > 0
    ? `원본보다 ${reduction.toFixed(1)}dB 작아져요.`
    : `원본보다 ${(-reduction).toFixed(1)}dB 커져요. 위상이 어긋나거나 역위상이 너무 크면 오히려 커질 수 있어요.`
}

const signed = (value: number) => (Math.abs(value) < 0.005 ? '0.00' : value.toFixed(2))

export function WaveLab() {
  const [settings, setSettings] = useState<Settings>(DEFAULTS)
  const [cursorMs, setCursorMs] = useState(1.3)
  const [phases, setPhases] = useState<number[] | null>(newPhases)

  // 포인터가 움직일 때는 그 시각 한 점만 새로 계산한다. 세 선은 설정이 바뀔 때만 그린다.
  const input = useMemo(() => toInterference(settings), [settings])
  const wave = useMemo(() => makeWave(input, phases), [input, phases])
  const graphs = useMemo(() => {
    const samples = Array.from({ length: POINTS + 1 }, (_, i) => wave((i / POINTS) * (WINDOW_MS / 1000)))
    return GRAPHS.map(({ key, title, source }) => ({
      key,
      title,
      label: source === 'simulated' ? '이론 계산' : DATA_SOURCE_LABEL[source],
      path: samples.map((sample, i) => `${i ? 'L' : 'M'}${i} ${(50 - (sample[key] / FULL_SCALE) * 48).toFixed(2)}`).join(''),
    }))
  }, [wave])
  const cursor = wave(cursorMs / 1000)
  const change = describeChange(cursor.beforeRms, cursor.afterRms, cursor.reductionDb)

  const follow = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    if (box.width <= 0) return
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width))
    setCursorMs(Math.round(ratio * WINDOW_MS * 10) / 10)
  }

  return (
    <section id="waves" aria-labelledby="waves-heading" className="exp-waves">
      <div className="exp-toolbar">
        <h2 id="waves-heading" className="exp-title">역위상 파형 비교</h2>
        <Button variant="plain" onClick={() => { setSettings(DEFAULTS); setCursorMs(1.3) }}>
          처음 값으로
        </Button>
      </div>

      <div role="group" aria-label="원본 파형 고르기" className="qd-segment mb-3">
        <button type="button" aria-pressed={phases !== null} onClick={() => setPhases(newPhases())}>불규칙한 소음</button>
        <button type="button" aria-pressed={phases === null} onClick={() => setPhases(null)}>일정한 사인파</button>
      </div>

      <div className="exp-scope">
        {graphs.map(({ key, title, label, path }) => (
          <figure key={key} className={`exp-trace exp-trace-${key}`}>
            <figcaption className="flex flex-wrap justify-between gap-x-2 text-sm">
              <span><strong>{title}</strong> · {label}</span>
              <span className="tabular-nums">{cursorMs.toFixed(1)}ms에서 {signed(cursor[key])}</span>
            </figcaption>
            <div className="mt-1 flex gap-2">
              <div aria-hidden="true" className="flex w-5 flex-col justify-between text-right text-xs">
                <span>+2</span><span>0</span><span>−2</span>
              </div>
              <svg
                role="img"
                aria-label={`${title} 파형, ${label}`}
                viewBox={`0 0 ${POINTS} 100`}
                preserveAspectRatio="none"
                onPointerMove={follow}
                onPointerDown={follow}
                className="min-w-0 flex-1 touch-pan-y"
              >
                <path d={`M0 50H${POINTS}`} stroke="#657078" vectorEffect="non-scaling-stroke" />
                <path d={path} fill="none" stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" />
                <path
                  d={`M${(cursorMs / WINDOW_MS) * POINTS} 0V100`}
                  stroke="white"
                  strokeDasharray="4 3"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>
          </figure>
        ))}
        <p aria-hidden="true" className="mt-1 flex justify-between pl-7 text-xs tabular-nums">
          <span>0ms</span><span>5</span><span>10</span><span>15</span><span>{WINDOW_MS}ms</span>
        </p>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <span className="whitespace-nowrap">살펴볼 시각</span>
          <input
            type="range"
            min={0}
            max={WINDOW_MS}
            step={0.1}
            value={cursorMs}
            aria-valuetext={`${cursorMs.toFixed(1)}ms, 원본 ${signed(cursor.x)}, 역위상 ${signed(cursor.y)}, 합성 ${signed(cursor.z)}`}
            onChange={(event) => setCursorMs(Number(event.target.value))}
            className="h-11 min-w-0 flex-1 accent-teal-300"
          />
        </label>
      </div>

      <p role="status" className="mt-4 font-semibold text-brand-dark">이론 계산 · {change}</p>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        지연을 0ms로 맞춰 보세요. 두 파형의 높이가 같고 방향이 반대면 합이 0이 돼요.
      </p>

      <div className="mt-4 grid gap-x-6 gap-y-1 min-[420px]:grid-cols-2">
        {CONTROLS.map(({ key, label, min, max, step, unit }) => (
          <label key={key} className={`grid min-w-0 ${key === 'frequencyHz' ? 'col-span-full' : ''}`}>
            <span className="flex justify-between text-sm font-semibold">
              {label}
              <span aria-hidden="true" className="text-brand-dark tabular-nums">{settings[key]}{unit}</span>
            </span>
            <input
              type="range"
              aria-label={label}
              aria-valuetext={`${settings[key]}${unit}`}
              min={min}
              max={max}
              step={step}
              value={settings[key]}
              onChange={(event) => setSettings({ ...settings, [key]: Number(event.target.value) })}
              className="h-11 w-full accent-brand"
            />
          </label>
        ))}
      </div>

      <details>
        <summary className="min-h-11 cursor-pointer content-center text-sm">계산 방법과 처음 4ms의 값 보기</summary>
        <p className="mb-3 text-sm leading-relaxed text-muted">
          원본 파형의 부호를 뒤집고 진폭과 위상 오차, 지연을 적용한 뒤 같은 시각의 두 값을 더해요.
          실효값(RMS)을 비교해 20 × log₁₀(원본 RMS ÷ 합성 RMS)로 변화량을 구해요.
          불규칙한 소음은 주파수가 다른 사인파 4개를 더한 파형이에요. 변화량은 한 점에서 계산해요.
        </p>
        <table className="w-full max-w-md text-right text-sm tabular-nums">
          <caption className="sr-only">원본, 역위상 및 합성 파형의 시각별 상대값</caption>
          <thead>
            <tr>
              <th scope="col">시각(ms)</th>
              <th scope="col">원본</th>
              <th scope="col">역위상</th>
              <th scope="col">합성</th>
            </tr>
          </thead>
          <tbody>
            {TABLE_TIMES_MS.map((time) => {
              const row = wave(time / 1000)
              return (
                <tr key={time} className="border-t border-line">
                  <th scope="row">{time.toFixed(1)}</th>
                  <td>{signed(row.x)}</td>
                  <td>{signed(row.y)}</td>
                  <td>{signed(row.z)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </details>
    </section>
  )
}

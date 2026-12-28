// 마이크 측정 조작 화면. 체험 화면이 그대로 가져다 쓴다.
import { useId, useState, type FormEvent } from 'react'
import { DATA_SOURCE_LABEL, NOISE_KIND_LABEL, type DenyReason, type MicProcessing } from '@/contracts'
import { COMPUTE_PATH_LABEL, NOISE_KIND_CRITERIA, type LevelReading, type SignalSnapshot } from '@/domain/signal'
import { Button } from '@/ui'
import { CONDITIONS, DEVICE_GROUPS } from './draft'
import type { MicProblem, MicState, MicStopReason } from './meter'
import { useMicMeter, type SaveInput, type UseMicMeterOptions } from './useMicMeter'

const DENY_TEXT: Readonly<Record<DenyReason, string>> = {
  'signed-out': '로그인하고 입실한 뒤 스피커를 빌리면 소음을 잴 수 있어요.',
  'not-checked-in': '입실하고 스피커를 빌리면 소음을 잴 수 있어요.',
  away: '외출 중에는 마이크를 쓸 수 없어요.',
  'no-speaker': '스피커를 빌리면 소음을 잴 수 있어요.',
  'not-admin': '',
}

const PROBLEM_TEXT: Readonly<Record<MicProblem, string>> = {
  denied: '마이크 사용이 거부됐어요. 브라우저의 사이트 설정에서 마이크를 허용한 뒤 다시 눌러 주세요.',
  'no-device': '마이크를 찾지 못했어요. 마이크를 연결한 뒤 다시 눌러 주세요.',
  unsupported: '이 브라우저에서는 마이크 측정을 쓸 수 없어요. https 주소를 최신 브라우저로 열어 주세요.',
  disconnected: '측정하는 중에 마이크 연결이 끊겼어요. 연결을 확인하고 다시 눌러 주세요.',
  unreadable: '마이크를 열지 못했어요. 다른 프로그램이 쓰고 있는지 확인해 주세요.',
  playback: '소리를 재생하는 중이에요. 재생을 멈춘 뒤 연결해 주세요.',
  busy: '다른 곳에서 마이크를 쓰고 있어요.',
  failed: '마이크를 켜지 못했어요. 다시 눌러 주세요.',
}

const STOP_TEXT: Readonly<Record<MicStopReason, string>> = {
  user: '측정을 멈췄어요.',
  outing: '외출을 시작해 마이크를 껐어요.',
  checkout: '퇴실해 마이크를 껐어요.',
  expired: '이용 시간이나 복귀 마감이 지나 마이크를 껐어요.',
  'signed-out': '계정이 바뀌어 마이크를 껐어요.',
  'seat-moved': '좌석을 옮겨 마이크를 껐어요.',
  'page-left': '화면을 벗어나 마이크를 껐어요.',
  'tab-hidden': '화면이 가려져 마이크를 껐어요. 다시 재려면 마이크 연결을 눌러 주세요.',
  'no-permission': '이용 상태가 바뀌어 마이크를 껐어요.',
}

function statusText({ status, problem, stopReason }: MicState): string {
  if (problem) return PROBLEM_TEXT[problem]
  if (status === 'starting') return '연결하는 중이에요. 마이크 사용을 허용해 주세요.'
  if (status === 'listening') return '측정 중이에요.'
  return stopReason ? STOP_TEXT[stopReason] : '마이크 연결을 누르기 전에는 마이크를 켜지 않아요.'
}

const formatDbfs = (dbfs: number) => `${dbfs.toFixed(1)} dBFS`

function formatReading(reading: LevelReading): string {
  if (reading.state === 'level') return formatDbfs(reading.dbfs)
  return reading.state === 'silent' ? '무음' : '—'
}

const settingText = (value: boolean | null) => (value === null ? '확인 불가' : value ? '켜짐' : '꺼짐')

const WAVE_COLUMNS = 240
/** 조용한 소리도 보이게 눈금을 키우되, 이보다 작게는 줄이지 않는다. */
const MIN_WAVE_SCALE = 0.05

/** 가장 최근 조각의 파형. 가로 한 칸마다 그 구간의 가장 작은 값과 큰 값을 세로선으로 잇는다. */
function Waveform({ samples }: { samples: Float32Array }) {
  const scale = samples.reduce((max, sample) => Math.max(max, Math.abs(sample)), MIN_WAVE_SCALE)
  const perColumn = Math.max(1, Math.floor(samples.length / WAVE_COLUMNS))
  let path = ''
  for (let start = 0, x = 0; start < samples.length; start += perColumn, x += 1) {
    const part = samples.subarray(start, start + perColumn)
    const top = 50 - (Math.max(...part) / scale) * 48
    const bottom = 50 - (Math.min(...part) / scale) * 48
    path += `M${x} ${top.toFixed(1)}V${Math.max(bottom, top + 0.6).toFixed(1)}`
  }
  return (
    <figure>
      <svg
        role="img"
        aria-label="입력 파형"
        viewBox={`0 0 ${Math.ceil(samples.length / perColumn)} 100`}
        preserveAspectRatio="none"
        className="h-32 w-full border-y border-line text-brand"
      >
        <path d={path} stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke" fill="none" />
      </svg>
      <figcaption className="mt-1 text-sm text-muted">
        입력 파형 · 세로 눈금 ±{scale.toFixed(2)} (기기 최댓값 1)
      </figcaption>
    </figure>
  )
}

function Value({ label, children }: { label: string; children: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">{children}</dd>
    </div>
  )
}

function Results({ snapshot, processing }: { snapshot: SignalSnapshot; processing: MicProcessing }) {
  const stillProcessed = Object.values(processing).some((value) => value === true)
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        {DATA_SOURCE_LABEL.measured} · 이 기기 기준의 상대값(dBFS)이에요. 보정하지 않아 실제 음압(dB SPL)이 아니에요.
      </p>
      {snapshot.clippedSampleRatio > 0 && (
        <p role="alert" className="font-semibold text-danger">
          포화 경고: 입력이 마이크의 최댓값에 닿았어요. 소리가 나는 곳에서 마이크를 떼고 다시 재 주세요.
        </p>
      )}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <Value label="현재 음량">{formatReading(snapshot.current)}</Value>
        <Value label="최근 10초 평균">{formatReading(snapshot.last10s)}</Value>
        <Value label="최근 60초 평균">{formatReading(snapshot.last60s)}</Value>
        <Value label="전체 평균">{formatReading(snapshot.overall)}</Value>
        <Value label="최고">{snapshot.maxDbfs === null ? '—' : formatDbfs(snapshot.maxDbfs)}</Value>
        <Value label="최저">{snapshot.minDbfs === null ? '—' : formatDbfs(snapshot.minDbfs)}</Value>
        <Value label="측정 시간">{`${(snapshot.durationMs / 1000).toFixed(1)}초`}</Value>
        <Value label="포화 샘플">{`${(snapshot.clippedSampleRatio * 100).toFixed(2)}%`}</Value>
        <Value label="갑자기 커진 소리">{`${snapshot.suddenEventCount}번`}</Value>
      </dl>

      <div>
        <h3 className="font-semibold">주요 주파수(최대 3개)</h3>
        {snapshot.peaks.length === 0 ? (
          <p>뚜렷한 주파수가 없어요.</p>
        ) : (
          <ol className="tabular-nums">
            {snapshot.peaks.map((peak) => (
              <li key={peak.frequencyHz}>
                {Math.round(peak.frequencyHz)}Hz · {formatDbfs(peak.levelDbfs)}
              </li>
            ))}
          </ol>
        )}
      </div>

      <div>
        <p className="font-semibold">소음 유형: {NOISE_KIND_LABEL[snapshot.noiseKind]}</p>
        <details>
          <summary className="min-h-11 cursor-pointer content-center text-sm">유형을 나누는 기준</summary>
          <ul className="space-y-1 text-sm text-muted">
            {NOISE_KIND_CRITERIA.map((item) => (
              <li key={item.kind}>
                {item.label}: {item.rule}
              </li>
            ))}
            <li>시제품에서 정한 예시 값이에요. 대화나 특정 기기를 알아내지 않아요.</li>
          </ul>
        </details>
      </div>

      <div className="text-sm text-muted">
        <p>
          샘플링 {snapshot.sampleRateHz.toLocaleString('ko-KR')}Hz · 자동 이득 {settingText(processing.autoGainControl)} ·
          반향 제거 {settingText(processing.echoCancellation)} · 소음 억제 {settingText(processing.noiseSuppression)}
        </p>
        <p>
          계산: {COMPUTE_PATH_LABEL[snapshot.computePath]} FFT {snapshot.fftSize} · 한 칸{' '}
          {snapshot.frequencyResolutionHz.toFixed(1)}Hz
        </p>
        {stillProcessed && <p>브라우저가 자동 처리를 끄지 않았어요. 음량과 주파수가 실제 소리와 다를 수 있어요.</p>}
      </div>
    </div>
  )
}

const choice = 'flex min-h-11 items-center gap-2'

interface SaveFormProps {
  readonly save: (input: SaveInput) => ReturnType<ReturnType<typeof useMicMeter>['save']>
  readonly deviceGroup: string
  readonly conditions: readonly string[]
  readonly onDeviceGroup: (value: string) => void
  readonly onConditions: (value: readonly string[]) => void
}

/** 동의는 측정할 때마다 새로 받는다. */
function SaveForm({ save, deviceGroup, conditions, onDeviceGroup, onConditions }: SaveFormProps) {
  const deviceId = useId()
  const [consent, setConsent] = useState(false)
  const [status, setStatus] = useState<'ready' | 'saving' | 'saved'>('ready')
  const [message, setMessage] = useState('')
  const blocked = !consent || deviceGroup === '' || status !== 'ready'

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (blocked) return
    setStatus('saving')
    setMessage('저장하는 중이에요.')
    const result = await save({ consent, deviceGroup, conditions })
    setStatus(result.ok ? 'saved' : 'ready')
    setMessage(result.ok ? '측정 요약을 저장했어요.' : result.error.message)
  }

  return (
    <form onSubmit={submit} className="space-y-3 border-t border-line pt-5">
      <h3 className="font-semibold">측정 요약 저장</h3>
      <div className="grid max-w-xs gap-2">
        <label htmlFor={deviceId}>어떤 마이크로 쟀나요?</label>
        <select id={deviceId} value={deviceGroup} onChange={(event) => onDeviceGroup(event.target.value)} className="qd-input">
          <option value="">선택해 주세요</option>
          {DEVICE_GROUPS.map((group) => (
            <option key={group}>{group}</option>
          ))}
        </select>
      </div>
      <fieldset>
        <legend>측정할 때의 상황(해당하는 것만)</legend>
        <div className="flex flex-wrap gap-x-5">
          {CONDITIONS.map((condition) => (
            <label key={condition} className={choice}>
              <input
                type="checkbox"
                className="size-4 accent-brand"
                checked={conditions.includes(condition)}
                onChange={(event) =>
                  onConditions(
                    event.target.checked
                      ? [...conditions, condition]
                      : conditions.filter((item) => item !== condition),
                  )
                }
              />
              {condition}
            </label>
          ))}
        </div>
      </fieldset>
      <label className={choice}>
        <input
          type="checkbox"
          className="size-4 shrink-0 accent-brand"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
        />
        측정 요약 저장에 동의해요
      </label>
      <p className="text-sm text-muted">
        좌석, 시각, 측정 상황, 마이크 종류와 설정, 계산한 값만 저장해요. 원본 소리는 저장하거나 보내지 않아요. 저장한 값은
        이름 없이 소음 지도에 쓸 수 있어요.
      </p>
      <Button type="submit" variant="secondary" aria-disabled={blocked}>
        요약 저장
      </Button>
      <p role="status">{message}</p>
    </form>
  )
}

export function MicPanel(props: UseMicMeterOptions) {
  const { meter, state, connect, save, denyReason } = useMicMeter(props)
  const headingId = useId()
  const [deviceGroup, setDeviceGroup] = useState('')
  const [conditions, setConditions] = useState<readonly string[]>([])
  const idle = state.status === 'idle'

  return (
    <section aria-labelledby={headingId} className="space-y-5">
      <div>
        <h2 id={headingId} className="text-2xl font-bold">
          소음 측정
        </h2>
        <p className="mt-1 text-muted">
          {denyReason === null
            ? '마이크 소리는 이 기기에서 계산에만 써요. 녹음하거나 스피커로 내보내지 않아요.'
            : DENY_TEXT[denyReason]}
        </p>
      </div>

      {/* 버튼 하나가 연결과 중지를 겸해서 키보드 포커스가 유지된다. */}
      {denyReason === null && (
        <Button variant={idle ? 'primary' : 'secondary'} onClick={idle ? connect : () => meter.stop()}>
          {idle ? '마이크 연결' : state.status === 'starting' ? '연결 취소' : '측정 중지'}
        </Button>
      )}
      <p role="status">{statusText(state)}</p>

      {state.waveform && <Waveform samples={state.waveform} />}
      {state.snapshot && state.processing && <Results snapshot={state.snapshot} processing={state.processing} />}
      {idle && state.snapshot && denyReason === null && (
        <SaveForm
          key={state.startedAt}
          save={save}
          deviceGroup={deviceGroup}
          conditions={conditions}
          onDeviceGroup={setDeviceGroup}
          onConditions={setConditions}
        />
      )}
    </section>
  )
}

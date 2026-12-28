import { useState } from 'react'
import type { MeasurementId } from '@/contracts'
import type { MeasurementGroup } from '@/domain/recommend'
import { formatKstDate, formatKstTime } from '@/lib/format'
import { Button } from '@/ui'

export interface Confirmation {
  readonly key: string
  readonly ids: ReadonlySet<MeasurementId>
}

function switchLabel(value: boolean | null) {
  return value === null ? '미확인' : value ? '켬' : '끔'
}

function groupName({ records }: MeasurementGroup) {
  const row = records[0]
  return `${row.deviceGroup} · ${row.sampleRateHz / 1000} kHz · ${row.conditionNote || '환경 선택 없음'}`
}

// 기기 식별자를 수집하지 않는다. 내 기록을 직접 확인한 뒤 그 목록만 비교한다.
export function Compare({
  groups, confirmation, onChange,
}: {
  groups: readonly MeasurementGroup[]
  confirmation: Confirmation | null
  onChange: (value: Confirmation | null) => void
}) {
  const [choice, setChoice] = useState<string | null>(null)
  const [excluded, setExcluded] = useState(new Set<MeasurementId>())
  const group = groups.find((item) => item.key === (confirmation?.key ?? choice)) ?? groups[0]
  const { processing } = group.records[0]
  const selected = group.records.filter((row) => !excluded.has(row.id))
  if (confirmation) {
    return (
      <div className="noise-confirmed">
        <span>같은 기기로 확인한 내 실측 · {groupName(group)}</span>
        <Button variant="plain" onClick={() => onChange(null)}>전체 실측 보기</Button>
      </div>
    )
  }
  return (
    <details className="noise-compare">
      <summary>같은 기기 실측 고르기</summary>
      <p>비교할 기록을 확인하세요. 같은 종류여도 다른 기기나 다른 환경에서 잰 기록은 빼 주세요.</p>
      <label className="mt-3 block">
        측정 조건
        <select className="qd-input mt-1" value={group.key} onChange={(event) => setChoice(event.target.value)}>
          {groups.map((item, index) => (
            <option key={item.key} value={item.key}>{index + 1}. {groupName(item)} · {item.records.length}회</option>
          ))}
        </select>
      </label>
      <p className="my-2 text-sm text-muted">
        자동 이득 {switchLabel(processing.autoGainControl)} · 반향 제거 {switchLabel(processing.echoCancellation)} · 잡음 억제 {switchLabel(processing.noiseSuppression)}
      </p>
      <fieldset className="noise-records">
        <legend className="sr-only">비교할 내 실측 기록</legend>
        {group.records.map((row) => (
          <label key={row.id}>
            <input type="checkbox" checked={!excluded.has(row.id)} onChange={(event) => {
              const next = new Set(excluded)
              if (event.target.checked) next.delete(row.id)
              else next.add(row.id)
              setExcluded(next)
            }} />
            {row.seatId} · {formatKstDate(row.startedAt)} {formatKstTime(row.startedAt)} · {(row.durationMs / 1000).toFixed(1)}초
          </label>
        ))}
      </fieldset>
      <Button className="mt-3" disabled={!selected.length}
        onClick={() => onChange({ key: group.key, ids: new Set(selected.map((row) => row.id)) })}>
        {selected.length}건을 같은 기기로 확인하고 비교
      </Button>
    </details>
  )
}

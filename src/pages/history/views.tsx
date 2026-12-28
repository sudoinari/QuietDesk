import { useId, useState } from 'react'
import { MS_PER_DAY, type Reservation, type UsageSession, type UtcMs } from '@/contracts'
import { formatKstTime, formatMinutes } from '@/lib/format'
import { Button, ChoiceButton, Input } from '@/ui'
import { END_REASON_LABEL, zoneLabel } from '../my-seat/text'
import {
  STATUS_LABEL,
  filterRecords,
  netSeatedStats,
  type RecordFilter,
  type RecordStatus,
  type StatsUnit,
  type UsageRecord,
} from './records'

// 내역 목록, 검색, 기간별 통계.

const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'short',
})
const monthFormat = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long' })

export function RecordList({ records, empty }: { records: readonly UsageRecord[]; empty: string }) {
  if (records.length === 0) return <p className="mt-4 text-muted">{empty}</p>
  return (
    <ul className="mt-4 divide-y divide-line border-y border-line">
      {records.map((record) => (
        <li key={record.id} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-3 sm:items-center">
          <div>
            <p className="font-bold">{dateFormat.format(record.startAt)}</p>
            <p className="text-muted">
              {formatKstTime(record.startAt)} – {formatKstTime(record.endAt)}
              {record.status === 'in-use' && ' (예정)'}
            </p>
          </div>
          <p>
            {record.seatId} · {zoneLabel(record.seatId)}
          </p>
          <div className="sm:text-right">
            <p className="font-semibold">
              {record.netSeatedMinutes === null ? '순착석 없음' : `순착석 ${formatMinutes(record.netSeatedMinutes)}`}
            </p>
            <p className="text-sm text-muted">
              {STATUS_LABEL[record.status]}
              {record.endReason && ` · ${END_REASON_LABEL[record.endReason]}`}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}

const NO_FILTER: RecordFilter = { from: '', to: '', status: 'all' }

export function AllRecords({ records }: { records: readonly UsageRecord[] }) {
  const [filter, setFilter] = useState(NO_FILTER)
  const statusId = useId()
  const reversed = filter.from !== '' && filter.to !== '' && filter.from > filter.to
  const found = reversed ? [] : filterRecords(records, filter)

  return (
    <section aria-labelledby="all-title" className="mt-8">
      <h2 id="all-title" className="text-xl font-bold">
        전체 내역
      </h2>
      <form className="mt-4 grid items-start gap-4 sm:grid-cols-3" onSubmit={(event) => event.preventDefault()}>
        <Input
          label="시작 날짜"
          type="date"
          value={filter.from}
          onChange={(event) => setFilter({ ...filter, from: event.target.value })}
        />
        <Input
          label="끝 날짜"
          type="date"
          value={filter.to}
          error={reversed ? '끝 날짜가 시작 날짜보다 빨라요.' : undefined}
          onChange={(event) => setFilter({ ...filter, to: event.target.value })}
        />
        <div className="grid gap-2">
          <label htmlFor={statusId} className="font-semibold">
            상태
          </label>
          <select
            id={statusId}
            className="qd-input"
            value={filter.status}
            onChange={(event) => setFilter({ ...filter, status: event.target.value as RecordStatus | 'all' })}
          >
            <option value="all">전체</option>
            {Object.entries(STATUS_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </form>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-muted">
          {found.length}건
        </p>
        <Button variant="plain" onClick={() => setFilter(NO_FILTER)}>
          검색 조건 지우기
        </Button>
      </div>
      <RecordList records={found} empty="조건에 맞는 내역이 없어요." />
    </section>
  )
}

const UNITS: readonly (readonly [StatsUnit, string])[] = [
  ['day', '일별'],
  ['week', '주별'],
  ['month', '월별'],
]

function periodLabel(startAt: UtcMs, unit: StatsUnit): string {
  if (unit === 'month') return monthFormat.format(startAt)
  if (unit === 'week') return `${dateFormat.format(startAt)} ~ ${dateFormat.format(startAt + 6 * MS_PER_DAY)}`
  return dateFormat.format(startAt)
}

interface StatsProps {
  readonly reservations: readonly Reservation[]
  readonly sessions: readonly UsageSession[]
  readonly now: UtcMs
}

export function Stats({ reservations, sessions, now }: StatsProps) {
  const [unit, setUnit] = useState<StatsUnit>('day')
  const rows = netSeatedStats(reservations, sessions, unit, now)
  const total = rows.reduce((sum, row) => sum + row.netSeatedMinutes, 0)
  const unitLabel = UNITS.find(([value]) => value === unit)?.[1]

  return (
    <section aria-labelledby="stats-title" className="mt-8 max-w-2xl">
      <h2 id="stats-title" className="text-xl font-bold">
        순착석 통계
      </h2>
      <p className="mt-2 text-muted">
        순착석은 입실부터 퇴실까지에서 외출을 뺀 시간이에요. 공부량이나 집중력을 뜻하지 않아요. 취소와 미입실은 넣지
        않아요.
      </p>
      <div role="group" aria-label="통계 단위" className="mt-4 flex flex-wrap gap-2">
        {UNITS.map(([value, label]) => (
          <ChoiceButton key={value} selected={unit === value} onClick={() => setUnit(value)}>
            {label}
          </ChoiceButton>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="mt-4 text-muted">아직 순착석 기록이 없어요.</p>
      ) : (
        <table className="mt-5 w-full border-y border-line text-left">
          <caption className="sr-only">{unitLabel} 순착석 시간</caption>
          <thead>
            <tr className="border-b border-line text-muted">
              <th scope="col" className="py-3 pr-4 font-normal">
                기간
              </th>
              <th scope="col" className="py-3 text-right font-normal">
                순착석
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={row.startAt}>
                <th scope="row" className="py-3 pr-4 font-normal">
                  {periodLabel(row.startAt, unit)}
                </th>
                <td className="py-3 text-right font-semibold">{formatMinutes(row.netSeatedMinutes)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-line">
              <th scope="row" className="py-3 pr-4">
                합계
              </th>
              <td className="py-3 text-right font-bold text-brand">{formatMinutes(total)}</td>
            </tr>
          </tfoot>
        </table>
      )}
    </section>
  )
}

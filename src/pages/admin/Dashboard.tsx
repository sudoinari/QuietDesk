import { useServices } from '@/app/services'
import {
  DATA_SOURCE_LABEL,
  LOCKER_COUNT,
  NOISE_KIND_LABEL,
  SEAT_ZONE_LABEL,
  type AdminSummary,
  type AppError,
  type SharedMeasurement,
} from '@/contracts'
import { formatPercent, noiseKindCounts, type ZoneStatus } from '@/domain/extras'
import { formatKstTime } from '@/lib/format'
import { Button } from '@/ui'

// 관리 화면의 모습. 숫자와 표만 보여 주며 회원의 이름이나 번호는 받지 않는다.

interface DashboardProps {
  readonly summary: AdminSummary | null
  readonly zones: readonly ZoneStatus[] | null
  readonly measurements: readonly SharedMeasurement[] | null
  /** 빌려 간 사물함 수. 아직 읽지 못했으면 null. */
  readonly rentedLockers: number | null
  readonly error: AppError | null
  readonly onReload: () => void
}

const ZONE_COLUMNS = [
  ['inUse', '이용'],
  ['away', '외출'],
  ['reserved', '예약'],
  ['fixed', '고정'],
  ['free', '빈칸'],
] as const

/** 큰 숫자 하나와 이름. */
function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="text-muted">{label}</dt>
      <dd className="text-3xl font-bold">{value}</dd>
    </div>
  )
}

function Summary({ summary }: { summary: AdminSummary }) {
  return (
    <section aria-labelledby="summary-title" className="mt-8">
      <h2 id="summary-title" className="text-section font-bold">
        좌석 현황
      </h2>
      <dl className="mt-4 grid grid-cols-2 gap-6 border-y border-line py-6 sm:grid-cols-3 lg:grid-cols-5">
        <Figure label="이용 중" value={`${summary.inUseSeats}석`} />
        <Figure label="외출" value={`${summary.awaySeats}석`} />
        <Figure label="입실 전 예약" value={`${summary.reservedSeats}석`} />
        <Figure label="이용률" value={formatPercent(summary.utilizationRate)} />
        <Figure label="스피커 대여율" value={formatPercent(summary.speakerRentalRate)} />
      </dl>
      <p className="mt-3 text-sm text-muted">
        이용률은 전체 {summary.totalSeats}석 가운데 이용 중이거나 외출 중인 자리의 비율이에요. 스피커 대여율은 그 자리
        가운데 스피커를 빌린 비율이에요. 입실 전 예약은 앞으로의 예약이 잡힌 자리까지 센 수예요.
      </p>
    </section>
  )
}

function Zones({ zones }: { zones: readonly ZoneStatus[] }) {
  return (
    <section aria-labelledby="zone-title" className="mt-section max-w-3xl">
      <h2 id="zone-title" className="text-section font-bold">
        지금 구역별 좌석
      </h2>
      <table className="mt-4 w-full border-y border-line">
        <caption className="sr-only">구역별 좌석 수. 한 자리는 한 번만 셌어요.</caption>
        <thead>
          <tr className="border-b border-line text-sm text-muted">
            <th scope="col" className="py-3 pr-2 text-left font-normal">
              구역
            </th>
            {ZONE_COLUMNS.map(([key, label]) => (
              <th key={key} scope="col" className="px-1 py-3 text-right font-normal sm:px-3">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {zones.map((row) => (
            <tr key={row.zone}>
              <th scope="row" className="py-3 pr-2 text-left font-semibold">
                {SEAT_ZONE_LABEL[row.zone]} <span className="font-normal text-muted">{row.total}</span>
              </th>
              {ZONE_COLUMNS.map(([key]) => (
                <td key={key} className="px-1 py-3 text-right tabular-nums sm:px-3">
                  {row[key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function Aggregates({
  measurements,
  rentedLockers,
}: {
  measurements: readonly SharedMeasurement[] | null
  rentedLockers: number | null
}) {
  const { features } = useServices()
  const kinds = measurements ? noiseKindCounts(measurements) : null

  return (
    <section aria-labelledby="aggregate-title" className="mt-section max-w-3xl">
      <h2 id="aggregate-title" className="text-section font-bold">
        익명 집계
      </h2>
      {features.locker && rentedLockers !== null && (
        <p className="mt-4">
          사물함 <strong>{LOCKER_COUNT}칸 가운데 {rentedLockers}칸</strong> 대여 중
        </p>
      )}
      <h3 className="mt-5 font-bold">저장된 측정 요약</h3>
      {!kinds ? (
        <p className="mt-2 text-muted">측정 요약을 확인하고 있어요.</p>
      ) : kinds.length === 0 ? (
        <p className="mt-2 text-muted">저장된 측정이 없어요.</p>
      ) : (
        <table className="mt-2 w-full border-y border-line">
          <caption className="sr-only">소음 유형별 측정 요약 건수</caption>
          <thead>
            <tr className="border-b border-line text-sm text-muted">
              <th scope="col" className="py-3 pr-2 text-left font-normal">
                소음 유형
              </th>
              <th scope="col" className="px-3 py-3 text-right font-normal">
                {DATA_SOURCE_LABEL.synthetic}
              </th>
              <th scope="col" className="py-3 pl-3 text-right font-normal">
                {DATA_SOURCE_LABEL.measured}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {kinds.map((row) => (
              <tr key={row.kind}>
                <th scope="row" className="py-3 pr-2 text-left font-semibold">
                  {NOISE_KIND_LABEL[row.kind]}
                </th>
                <td className="px-3 py-3 text-right tabular-nums">{row.synthetic}</td>
                <td className="py-3 pl-3 text-right tabular-nums">{row.measured}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-3 text-sm text-muted">회원의 이름과 개인별 기록은 이 화면에 나오지 않아요.</p>
    </section>
  )
}

export function Dashboard({ summary, zones, measurements, rentedLockers, error, onReload }: DashboardProps) {
  const { mode } = useServices()

  return (
    <>
      {error && (
        <p role="alert" className="mt-6 font-semibold text-danger">
          {error.message}
        </p>
      )}
      {summary ? (
        <p className="mt-4">
          자료 출처{' '}
          <strong>
            {/* 좌석 집계는 마이크로 잰 값이 아니라서 서버에서는 '실측'이라고 쓰지 않는다. */}
            {summary.source === 'synthetic' ? `${DATA_SOURCE_LABEL.synthetic} 값` : '이용 기록 집계'}
          </strong>{' '}
          · {formatKstTime(summary.at)} 기준
          {mode === 'demo' && <span className="block text-muted">데모의 합성 계정으로 만든 값이며 실제 이용 기록이 아니에요.</span>}
        </p>
      ) : (
        !error && <p className="mt-6 text-muted">좌석 현황을 불러오고 있어요.</p>
      )}
      <Button variant="secondary" className="mt-4" onClick={onReload}>
        새로 고침
      </Button>
      {summary && <Summary summary={summary} />}
      {zones && <Zones zones={zones} />}
      <Aggregates measurements={measurements} rentedLockers={rentedLockers} />
    </>
  )
}

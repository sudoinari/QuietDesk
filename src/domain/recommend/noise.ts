import {
  isSeatId, MS_PER_MINUTE,
  type MeasurementId, type MeasurementSummary, type SeatId, type SharedMeasurement, type UtcMs,
} from '@/contracts'
import { meanSquareToDbfs } from '@/domain/signal/level'

export interface SeatNoise {
  readonly seatId: SeatId
  readonly latestAt: UtcMs
  /** 같은 자리에서 저장한 측정 횟수와 실제 계산에 쓴 횟수를 구분한다. */
  readonly recorded: number
  readonly count: number
  readonly sampleCount: number
  readonly averageDbfs: number | null
  readonly maxStdDevDb: number | null
  readonly eventsPerMinute: number
  /** 각 측정의 평균 ± 표준편차를 모두 포함하는 범위다. */
  readonly band: { low: number; high: number } | null
}

type Readings = ReadonlyMap<SeatId, SeatNoise>

// 익명 실측은 같은 장치인지 확인할 수 없어 최신 한 건씩만 열람한다.
export type NoiseLayer =
  | { source: 'measured'; kind: 'latest'; seats: Readings }
  | { source: 'measured'; kind: 'confirmed'; seats: Readings }
  | { source: 'synthetic'; kind: 'example'; seats: Readings }

function valid(row: SharedMeasurement, now: UtcMs) {
  return isSeatId(row.seatId) && Number.isFinite(row.startedAt) && row.startedAt <= now &&
    Number.isFinite(row.durationMs) && row.durationMs > 0 &&
    Number.isSafeInteger(row.sampleCount) && row.sampleCount > 0 &&
    Number.isSafeInteger(row.suddenEventCount) && row.suddenEventCount >= 0
}

// dB끼리 더하지 않고 제곱 평균으로 되돌려 샘플 수에 비례해 합친다.
function summarize(rows: SharedMeasurement[], recorded: number): SeatNoise {
  let latestAt = rows[0].startedAt
  let sampleCount = 0, power = 0, events = 0, duration = 0
  let low = Infinity, high = -Infinity, maxStdDevDb = 0
  let comparable = true
  for (const row of rows) {
    latestAt = Math.max(latestAt, row.startedAt)
    sampleCount += row.sampleCount
    events += row.suddenEventCount
    duration += row.durationMs
    const level = row.averageDbfs
    const spread = row.levelStdDevDb
    if (level === null || !Number.isFinite(level) || level > 0) power = NaN
    else power += row.sampleCount * 10 ** (level / 10)
    if (spread === null || !Number.isFinite(spread) || spread < 0) maxStdDevDb = NaN
    else maxStdDevDb = Math.max(maxStdDevDb, spread)
    // 무음, 변동성 미확인, 포화가 섞인 자리는 순위를 정하지 않는다.
    if (level === null || spread === null || row.clippedSampleRatio !== 0) comparable = false
    else {
      low = Math.min(low, level - spread)
      high = Math.max(high, level + spread)
    }
  }
  const averageDbfs = Number.isFinite(power) ? meanSquareToDbfs(power / sampleCount) : null
  return {
    seatId: rows[0].seatId, latestAt, recorded, count: rows.length, sampleCount, averageDbfs,
    maxStdDevDb: Number.isFinite(maxStdDevDb) ? maxStdDevDb : null,
    eventsPerMinute: events * MS_PER_MINUTE / duration,
    band: comparable && averageDbfs !== null && Number.isFinite(maxStdDevDb) ? { low, high } : null,
  }
}

function bySeat(rows: readonly SharedMeasurement[], latestOnly: boolean): Readings {
  const groups = new Map<SeatId, SharedMeasurement[]>()
  for (const row of rows) {
    const group = groups.get(row.seatId) ?? []
    group.push(row)
    groups.set(row.seatId, group)
  }
  const seats = new Map<SeatId, SeatNoise>()
  for (const [seatId, group] of groups) {
    const latest = group.reduce((a, b) => a.startedAt >= b.startedAt ? a : b)
    seats.set(seatId, summarize(latestOnly ? [latest] : group, group.length))
  }
  return seats
}

export function previewLayer(
  rows: readonly SharedMeasurement[], source: NoiseLayer['source'], now: UtcMs,
): NoiseLayer {
  const seats = bySeat(rows.filter((row) => row.source === source && valid(row, now)), true)
  return source === 'synthetic'
    ? { source, kind: 'example', seats }
    : { source: 'measured', kind: 'latest', seats }
}

// 기기 종류와 브라우저 설정이 같아도 다른 기기일 수 있다. 이 키는 후보를 나눌 때만 쓴다.
function conditionKey(row: SharedMeasurement) {
  const { autoGainControl, echoCancellation, noiseSuppression } = row.processing
  return JSON.stringify([
    row.deviceGroup.trim(), row.sampleRateHz, autoGainControl, echoCancellation, noiseSuppression,
    row.conditionNote.split(',').map((item) => item.trim()).filter(Boolean).sort(),
  ])
}

export interface MeasurementGroup {
  readonly key: string
  readonly records: readonly MeasurementSummary[]
}

/** 같은 회원이 저장한 실측을 조건별로 묶는다. 중복 응답은 한 번만 센다. */
export function measurementGroups(
  mine: readonly MeasurementSummary[], memberId: string, now: UtcMs,
): MeasurementGroup[] {
  const groups = new Map<string, MeasurementSummary[]>()
  const seen = new Set<MeasurementId>()
  for (const row of mine.toSorted((a, b) => b.startedAt - a.startedAt)) {
    if (row.memberId !== memberId || row.source !== 'measured' || !valid(row, now) || seen.has(row.id)) continue
    if (!row.deviceGroup.trim() || !Number.isFinite(row.sampleRateHz) || row.sampleRateHz <= 0) continue
    seen.add(row.id)
    const key = conditionKey(row)
    const group = groups.get(key) ?? []
    group.push(row)
    groups.set(key, group)
  }
  return Array.from(groups, ([key, records]) => ({ key, records }))
}

/** 새로 들어온 기록은 사용자가 다시 확인할 때까지 비교하지 않는다. */
export function confirmedLayer(group: MeasurementGroup, confirmed: ReadonlySet<MeasurementId>): NoiseLayer {
  const owner = group.records[0]?.memberId
  if (!owner) return { source: 'measured', kind: 'confirmed', seats: new Map() }
  const seen = new Set<MeasurementId>()
  const rows = group.records.filter((row) => {
    if (seen.has(row.id) || !confirmed.has(row.id) || row.source !== 'measured') return false
    if (row.memberId !== owner || conditionKey(row) !== group.key) return false
    seen.add(row.id)
    return true
  })
  return { source: 'measured', kind: 'confirmed', seats: bySeat(rows, false) }
}

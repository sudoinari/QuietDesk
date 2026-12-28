import { describe, expect, it } from 'vitest'
import { MS_PER_MINUTE, SEAT_IDS, type MeasurementSummary, type SeatId, type SeatOccupancy } from '@/contracts'
import { confirmedLayer, freeSeats, measurementGroups, previewLayer, recommendSeats } from './index'

const now = Date.UTC(2026, 11, 28)
const range = { startAt: now, endAt: now + 60 * MS_PER_MINUTE }
const all = freeSeats([], range, null)

// 테스트 전용 예시 값이다. 측정 한 번에 1분, 서로 다른 시각으로 만든다.
function samples(seatId: SeatId, level: number, count = 3): MeasurementSummary[] {
  return Array.from({ length: count }, (_, i) => ({
    id: seatId + i, memberId: 'tester', seatId, source: 'measured',
    startedAt: now - (i + 1) * MS_PER_MINUTE, durationMs: MS_PER_MINUTE,
    deviceGroup: '노트북 내장 마이크', conditionNote: '창문 열림', sampleRateHz: 48_000,
    processing: { autoGainControl: false, noiseSuppression: false, echoCancellation: false },
    averageDbfs: level, levelStdDevDb: 1, minDbfs: level - 2, maxDbfs: level + 2,
    clippedSampleRatio: 0, suddenEventCount: 1, sampleCount: 48_000 * 60, peaks: [], noiseKind: 'mixed',
  }))
}

function verified(...records: MeasurementSummary[][]) {
  const rows = records.flat()
  return confirmedLayer(measurementGroups(rows, 'tester', now)[0], new Set(rows.map((row) => row.id)))
}

describe('측정 기록', () => {
  it('익명 기록은 최신 한 건만 표시하고 합성, 시뮬레이션, 미측정 좌석을 분리한다', () => {
    const [recent, previous] = samples('A01', -50)
    const rows = [
      { ...previous, averageDbfs: -20 }, recent,
      { ...recent, seatId: 'A02', source: 'synthetic' },
      { ...recent, seatId: 'A03', source: 'simulated' },
    ] as MeasurementSummary[]
    const view = previewLayer(rows, 'measured', now)
    expect(view.seats.size).toBe(1)
    expect(view.seats.get('A01')).toMatchObject({ recorded: 2, count: 1, latestAt: recent.startedAt, averageDbfs: -50 })
    expect(view.seats.has('A02')).toBe(false)
    const example = previewLayer(rows, 'synthetic', now)
    expect([...example.seats.keys()]).toEqual(['A02'])
    expect(recommendSeats(example, all, null).reason).toBe('unconfirmed')
    expect(recommendSeats(view, all, null).picks).toEqual([])
    expect(verified(rows).seats.size).toBe(1)
  })

  it('다른 회원·기기·처리 설정·주변 조건·표본율과 중복 기록을 섞지 않는다', () => {
    const [base] = samples('A01', -45)
    const rows = [
      base, base, { ...base, id: 'other', memberId: 'other' }, { ...base, id: 'future', startedAt: now + 1 },
      { ...base, id: 'phone', deviceGroup: '스마트폰 마이크' }, { ...base, id: 'rate', sampleRateHz: 44_100 },
      { ...base, id: 'air', conditionNote: '냉방 작동' },
      { ...base, id: 'mic', processing: { ...base.processing, autoGainControl: true } },
      { ...base, id: 'unconfirmed' },
    ]
    const groups = measurementGroups(rows, 'tester', now)
    expect(groups.map((group) => group.records.length)).toEqual([2, 1, 1, 1, 1])
    const layer = confirmedLayer(groups[0], new Set(rows.slice(0, -1).map((row) => row.id)))
    expect(layer.seats.get('A01')?.count).toBe(1)
  })

  it('표본 수로 에너지를 가중하고 돌발음은 전체 분당 횟수로 바꾼다', () => {
    const [a, b] = samples('B02', -50)
    const longer = { ...b, durationMs: 2 * MS_PER_MINUTE, sampleCount: 2 * b.sampleCount,
      averageDbfs: -40, suddenEventCount: 5, levelStdDevDb: 4 }
    const seat = verified([longer, a]).seats.get('B02')
    expect(seat?.averageDbfs).toBeCloseTo(10 * Math.log10(0.00007))
    expect(seat).toMatchObject({ latestAt: a.startedAt, count: 2, eventsPerMinute: 2, maxStdDevDb: 4 })
  })
})

describe('좌석 추천 보류', () => {
  it('한 자리의 표본이 부족하거나 현재 자리 기록이 없으면 보류한다', () => {
    const layer = verified(samples('A01', -50, 2), samples('A02', -35))
    expect(recommendSeats(layer, all, null).reason).toBe('insufficient')
    expect(recommendSeats(layer, all, 'B01').reason).toBe('insufficient')
  })

  it.each([0, 2, 5])('같은 값, 작은 차이, 변동 폭이 겹치는 차이(%d dB)는 보류한다', (gap) => {
    const layer = verified(samples('A01', -50), samples('A02', -50 + gap).map((row) => ({ ...row, levelStdDevDb: 4 })))
    expect(recommendSeats(layer, all, null).reason).toBe('unclear')
  })

  it('무음과 포화, 표준편차가 없는 측정은 근거로 쓰지 않는다', () => {
    for (const patch of [{ averageDbfs: null }, { clippedSampleRatio: 0.2 }, { levelStdDevDb: null }]) {
      const layer = verified(samples('B02', -60).map((row) => ({ ...row, ...patch })), samples('F03', -40))
      expect(recommendSeats(layer, all, null).picks).toEqual([])
    }
  })

  it('50석 모두 사용 중이면 추천하지 않는다', () => {
    const busy = SEAT_IDS.map((seatId) => ({ seatId, ...range, state: 'in-use' as const }))
    const free = freeSeats(busy, range, null)
    expect(free.size).toBe(0)
    expect(recommendSeats(verified(samples('A01', -55), samples('A02', -40)), free, null).reason).toBe('full')
  })
})

it('구간 양끝은 맞닿아도 되고 남은 시간 중 일부만 겹쳐도 제외한다', () => {
  const busy: SeatOccupancy[] = [
    { seatId: 'A01', startAt: now - 1, endAt: now, state: 'away' },
    { seatId: 'A02', startAt: range.endAt, endAt: range.endAt + 1, state: 'reserved' },
    { seatId: 'A03', startAt: range.endAt - 1, endAt: range.endAt + 1, state: 'reserved' },
    { seatId: 'F01', ...range, state: 'fixed' },
  ]
  const free = freeSeats(busy, range, 'B01')
  expect([...free].slice(0, 3)).toEqual(['A01', 'A02', 'A04'])
  expect(free.has('B01')).toBe(false)
  expect(free.has('F01')).toBe(false)
  const layer = verified(samples('A01', -50), samples('A02', -40), samples('A03', -65), samples('B01', -45))
  expect(recommendSeats(layer, free, 'B01').picks.map((seat) => seat.seatId)).toEqual(['A01'])
})

it('예약 전에는 비교 가능한 빈자리 가운데 값과 비교하고 최대 세 자리만 제시한다', () => {
  const layer = verified(...SEAT_IDS.slice(0, 8).map((id, i) => samples(id, -60 + 4 * i)))
  const result = recommendSeats(layer, all, null)
  expect(result.reason === 'ready' && result.reference.seatId).toBe('A05')
  expect(result.picks.map((seat) => seat.seatId)).toEqual(['A01', 'A02', 'A03'])
})

it('마지막 순위가 동점이면 좌석 번호로 승자를 정하지 않고 동점 후보를 함께 뺀다', () => {
  const tied = verified(
    samples('A01', -60), samples('A02', -54), samples('A03', -54), samples('A04', -54),
    samples('A05', -40), samples('A06', -36), samples('B01', -32),
  )
  const result = recommendSeats(tied, all, null)
  expect(result.picks.map((seat) => seat.seatId)).toEqual(['A01'])
  const allTied = verified(
    samples('A01', -54), samples('A02', -54), samples('A03', -54), samples('A04', -54),
    samples('A05', -40), samples('A06', -36), samples('B01', -32),
  )
  expect(recommendSeats(allTied, all, null).reason).toBe('unclear')
})

it('환경 메모의 순서와 빈 쉼표는 같은 조건으로 묶고 새 기록은 재확인 전까지 제외한다', () => {
  const [first, second] = samples('A01', -50)
  const reordered = { ...second, id: 'reordered', conditionNote: ' 창문 열림 , ' }
  const groups = measurementGroups([first, reordered], 'tester', now)
  expect(groups).toHaveLength(1)
  expect(groups[0].records).toHaveLength(2)
  const partial = confirmedLayer(groups[0], new Set([first.id]))
  expect(partial.seats.get('A01')?.count).toBe(1)
  const empty = confirmedLayer({ key: groups[0].key, records: [] }, new Set([first.id]))
  expect(empty.seats.size).toBe(0)
  const dup = confirmedLayer({ key: groups[0].key, records: [first, first] }, new Set([first.id]))
  expect(dup.seats.get('A01')?.count).toBe(1)
})

it('빈자리 목록에 현재 자리만 남아 있으면 사용 중으로 보고 추천하지 않는다', () => {
  const layer = verified(samples('A01', -55), samples('B01', -40))
  expect(recommendSeats(layer, new Set(['B01']), 'B01').reason).toBe('full')
})

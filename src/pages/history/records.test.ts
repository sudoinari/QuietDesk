import { describe, expect, it } from 'vitest'
import type { Reservation, ReservationStatus, UsageSession } from '@/contracts'
import { buildRecords, filterRecords, netSeatedStats } from './records'

const MINUTE = 60_000
const kst = (text: string) => Date.parse(`${text}+09:00`)
const NOW = kst('2027-01-02T12:00:00')

function reservation(id: string, start: string, minutes: number, status: ReservationStatus): Reservation {
  return {
    id,
    memberId: 'm',
    seatId: 'A01',
    range: { startAt: kst(start), endAt: kst(start) + minutes * MINUTE },
    status,
    funding: { kind: 'mock-payment' },
    seatAmountWon: 0,
    createdAt: kst(start),
  }
}

/** 예약한 시간을 끝까지 쓴 이용. */
function session(of: Reservation): UsageSession {
  return {
    id: `session-${of.id}`,
    reservationId: of.id,
    memberId: of.memberId,
    seatId: of.seatId,
    state: 'expired',
    checkedInAt: of.range.startAt,
    endsAt: of.range.endAt,
    outings: [],
    moves: [],
    endedAt: of.range.endAt,
    endReason: 'time-over',
    settlement: null,
  }
}

// 목요일 밤 11시부터 자정을 넘겨 2시간, 새해 첫날 1시간, 취소, 미입실, 아직 안 온 예약.
const overnight = reservation('night', '2026-12-31T23:00:00', 120, 'completed')
const newYear = reservation('new-year', '2027-01-01T10:00:00', 60, 'completed')
const cancelled = reservation('cancelled', '2026-12-30T10:00:00', 60, 'cancelled')
const noShow = reservation('no-show', '2026-12-29T10:00:00', 60, 'no-show')
const upcoming = reservation('upcoming', '2027-01-03T10:00:00', 60, 'confirmed')
const reservations = [overnight, newYear, cancelled, noShow, upcoming]
// 취소한 예약에 이용 기록이 잘못 남아 있어도 합계에 넣지 않는다.
const sessions = [session(overnight), session(newYear), session(cancelled)]

describe('이용 내역', () => {
  const records = buildRecords(reservations, sessions, NOW)

  it('최근 것부터 놓고 입실 전 예약은 빼며, 취소와 미입실은 순착석이 없다', () => {
    expect(records.map((item) => [item.id, item.status, item.netSeatedMinutes])).toEqual([
      ['new-year', 'completed', 60],
      ['night', 'completed', 120],
      ['cancelled', 'cancelled', null],
      ['no-show', 'no-show', null],
    ])
  })

  it('날짜에 걸친 이용을 찾고 상태로 거른다', () => {
    const ids = (from: string, to: string, status: 'all' | 'cancelled' = 'all') =>
      filterRecords(records, { from, to, status }).map((item) => item.id)
    expect(ids('2027-01-01', '2027-01-01')).toEqual(['new-year', 'night'])
    expect(ids('2026-12-30', '2026-12-31')).toEqual(['night', 'cancelled'])
    expect(ids('', '', 'cancelled')).toEqual(['cancelled'])
  })

  it('일별, 주별, 월별로 더하고 자정을 넘긴 이용은 나눈다', () => {
    const totals = (unit: 'day' | 'week' | 'month') =>
      netSeatedStats(reservations, sessions, unit, NOW).map((row) => [row.startAt, row.netSeatedMinutes])
    expect(totals('day')).toEqual([
      [kst('2027-01-01T00:00:00'), 120],
      [kst('2026-12-31T00:00:00'), 60],
    ])
    expect(totals('week')).toEqual([[kst('2026-12-28T00:00:00'), 180]])
    expect(totals('month')).toEqual([
      [kst('2027-01-01T00:00:00'), 120],
      [kst('2026-12-01T00:00:00'), 60],
    ])
  })

  it('진행 중인 이용은 지금까지만 더한다', () => {
    const active = reservation('active', '2027-01-02T11:00:00', 120, 'in-use')
    const open: UsageSession = { ...session(active), state: 'in-use', endedAt: null, endReason: null }
    expect(buildRecords([active], [open], NOW)[0]).toMatchObject({ status: 'in-use', netSeatedMinutes: 60 })
    expect(netSeatedStats([active], [open], 'day', NOW)[0].netSeatedMinutes).toBe(60)
  })
})

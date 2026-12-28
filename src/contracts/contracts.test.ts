import { describe, expect, it } from 'vitest'
import { SEATS, SEAT_IDS, isSeatId, rangeContains, rangesOverlap, type SeatZone } from './index'

describe('좌석 번호', () => {
  it('50석이 고유하고 종류별 수가 18, 16, 10, 6이다', () => {
    const count = (zone: SeatZone) => SEATS.filter((seat) => seat.zone === zone).length
    expect(new Set(SEAT_IDS).size).toBe(50)
    expect([count('standard'), count('focus'), count('library'), count('window')]).toEqual([18, 16, 10, 6])
  })

  it('없는 번호를 거절한다', () => {
    expect(isSeatId('F16')).toBe(true)
    expect(isSeatId('A07')).toBe(false)
    expect(isSeatId('a01')).toBe(false)
  })
})

describe('이용 구간', () => {
  it('앞 이용의 끝과 다음 이용의 시작이 같으면 겹치지 않는다', () => {
    expect(rangesOverlap({ startAt: 0, endAt: 10 }, { startAt: 10, endAt: 20 })).toBe(false)
    expect(rangesOverlap({ startAt: 0, endAt: 11 }, { startAt: 10, endAt: 20 })).toBe(true)
  })

  it('시작은 포함하고 끝은 제외한다', () => {
    expect(rangeContains({ startAt: 0, endAt: 10 }, 0)).toBe(true)
    expect(rangeContains({ startAt: 0, endAt: 10 }, 10)).toBe(false)
  })
})

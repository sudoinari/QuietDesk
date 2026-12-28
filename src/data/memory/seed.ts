import {
  MS_PER_DAY,
  MS_PER_MINUTE,
  type MeasurementSummary,
  type Member,
  type NoiseKind,
  type Pass,
  type PricingPolicy,
  type Reservation,
  type SeatId,
  type SpeakerRental,
  type UsageSession,
  type UtcMs,
} from '@/contracts'
import { outingDueAt } from '@/domain/session'
import { DEMO_ACCOUNTS, STATE_VERSION, type DemoState } from './state'

// 데모를 처음 열었을 때의 자료. 전부 만들어 낸 합성 예시이며 실제 이용 기록이나 측정값이 아니다.

const HOUR = 60 * MS_PER_MINUTE

/** 지금 이용 중인 것으로 꾸민 좌석. [좌석, 시작한 지 몇 시간, 전체 몇 시간, 스피커 대여] */
const BUSY_SEATS: readonly (readonly [SeatId, number, number, boolean])[] = [
  ['A02', 1, 4, false],
  ['A05', 2, 6, true],
  ['B03', 1, 3, false],
  ['C01', 3, 6, false],
  ['F03', 2, 8, true],
  ['F04', 1, 4, true],
  ['F10', 0, 4, false],
  ['L02', 1, 2, false],
  ['L07', 2, 5, false],
  ['W02', 1, 4, true],
  ['W05', 1, 5, false], // 외출 중
]
const AWAY_SEAT: SeatId = 'W05'
const RESERVED_SEAT: SeatId = 'B06'
const FIXED_SEAT: SeatId = 'F12'

/** 소음 지도 화면을 확인하기 위한 합성 측정. [좌석, 평균, 표준편차, 돌발음 수, 유형] */
const SYNTHETIC_MEASUREMENTS: readonly (readonly [SeatId, number, number, number, NoiseKind])[] = [
  ['A02', -38, 4.5, 3, 'mixed'],
  ['F03', -52, 1.2, 0, 'steady-low'],
  ['L07', -34, 6.8, 7, 'irregular'],
  ['W05', -45, 2.1, 1, 'steady-low'],
]

export function createSeedState(now: UtcMs, pricing: PricingPolicy): DemoState {
  // 시작 시각을 30분 단위로 맞춘다.
  const base = Math.floor(now / (30 * MS_PER_MINUTE)) * 30 * MS_PER_MINUTE

  const members: Member[] = DEMO_ACCOUNTS.map(({ id, nickname, role }) => ({ id, nickname, role, createdAt: base }))
  const reservations: Reservation[] = []
  const sessions: UsageSession[] = []
  const speakers: SpeakerRental[] = []
  const passes: Pass[] = []

  function addOther(name: string): string {
    const id = `demo-other-${name}`
    members.push({ id, nickname: '다른 회원', role: 'member', createdAt: base })
    return id
  }

  BUSY_SEATS.forEach(([seatId, startedHoursAgo, totalHours, hasSpeaker]) => {
    const memberId = addOther(seatId)
    const range = { startAt: base - startedHoursAgo * HOUR, endAt: base + (totalHours - startedHoursAgo) * HOUR }
    const reservationId = `seed-reservation-${seatId}`
    const price = pricing.seatPrice(totalHours * 60)
    reservations.push({
      id: reservationId,
      memberId,
      seatId,
      range,
      status: 'in-use',
      funding: { kind: 'mock-payment' },
      seatAmountWon: price.ok ? price.value : 0,
      createdAt: range.startAt,
    })
    const isAway = seatId === AWAY_SEAT
    const leftAt = now - 10 * MS_PER_MINUTE
    sessions.push({
      id: `seed-session-${seatId}`,
      reservationId,
      memberId,
      seatId,
      state: isAway ? 'away' : 'in-use',
      checkedInAt: range.startAt,
      endsAt: range.endAt,
      outings: isAway ? [{ startedAt: leftAt, returnDueAt: outingDueAt(leftAt, range.endAt), returnedAt: null }] : [],
      moves: [],
      endedAt: null,
      endReason: null,
      settlement: null,
    })
    if (hasSpeaker) {
      const speakerPrice = pricing.speakerPrice(totalHours * 60)
      speakers.push({
        id: `seed-speaker-${seatId}`,
        memberId,
        reservationId,
        range,
        amountWon: speakerPrice.ok ? speakerPrice.value : 0,
        status: 'active',
      })
    }
  })

  // 한 시간 뒤에 시작하는 다른 회원의 예약
  reservations.push({
    id: `seed-reservation-${RESERVED_SEAT}`,
    memberId: addOther(RESERVED_SEAT),
    seatId: RESERVED_SEAT,
    range: { startAt: base + HOUR, endAt: base + 3 * HOUR },
    status: 'confirmed',
    funding: { kind: 'mock-payment' },
    seatAmountWon: 3_500,
    createdAt: base,
  })

  function addPass(memberId: string, productId: string, daysAgo: number, usedMinutes: number, seatId: SeatId | null) {
    const product = pricing.products.find((item) => item.id === productId)
    if (!product || product.kind === 'locker') return
    const purchasedAt = base - daysAgo * MS_PER_DAY
    passes.push({
      id: `seed-pass-${memberId}`,
      memberId,
      productId,
      kind: product.kind,
      name: product.name,
      purchasedAt,
      expiresAt: purchasedAt + product.validDays * MS_PER_DAY,
      grantedMinutes: product.grantMinutes,
      remainingMinutes: product.grantMinutes === null ? null : product.grantMinutes - usedMinutes,
      seatId,
    })
  }

  addPass(addOther(FIXED_SEAT), 'fixed-30', 5, 0, FIXED_SEAT)
  // '바다'는 충전권으로 180분과 120분을 이용했다.
  addPass('demo-sea', 'charge-50', 10, 180 + 120, null)

  function addHistory(seatId: SeatId, daysAgo: number, minutes: number, outings: readonly (readonly [number, number])[]) {
    const startAt = base - daysAgo * MS_PER_DAY
    const endAt = startAt + minutes * MS_PER_MINUTE
    const awayMinutes = outings.reduce((sum, [, length]) => sum + length, 0)
    const reservationId = `seed-history-${daysAgo}`
    reservations.push({
      id: reservationId,
      memberId: 'demo-sea',
      seatId,
      range: { startAt, endAt },
      status: 'completed',
      funding: { kind: 'pass', passId: 'seed-pass-demo-sea' },
      seatAmountWon: 0,
      createdAt: startAt,
    })
    sessions.push({
      id: `seed-history-session-${daysAgo}`,
      reservationId,
      memberId: 'demo-sea',
      seatId,
      state: 'expired',
      checkedInAt: startAt,
      endsAt: endAt,
      outings: outings.map(([after, length]) => {
        const startedAt = startAt + after * MS_PER_MINUTE
        return { startedAt, returnDueAt: outingDueAt(startedAt, endAt), returnedAt: startedAt + length * MS_PER_MINUTE }
      }),
      moves: [],
      endedAt: endAt,
      endReason: 'time-over',
      settlement: { netSeatedMinutes: minutes - awayMinutes, chargedMinutes: minutes },
    })
  }
  // [입실 뒤 몇 분, 외출 길이(분)]
  addHistory('F07', 2, 180, [[40, 10], [100, 20]])
  addHistory('B02', 1, 120, [])

  const measurements = SYNTHETIC_MEASUREMENTS.map(
    ([seatId, averageDbfs, levelStdDevDb, suddenEventCount, noiseKind]): MeasurementSummary => ({
      id: `seed-measurement-${seatId}`,
      memberId: `demo-other-${seatId}`,
      seatId,
      source: 'synthetic',
      startedAt: base - HOUR,
      durationMs: 60_000,
      deviceGroup: '합성 예시',
      sampleRateHz: 48_000,
      sampleCount: 48_000 * 60,
      processing: { autoGainControl: null, echoCancellation: null, noiseSuppression: null },
      averageDbfs,
      maxDbfs: averageDbfs + 3 * levelStdDevDb,
      minDbfs: averageDbfs - 2 * levelStdDevDb,
      levelStdDevDb,
      clippedSampleRatio: 0,
      suddenEventCount,
      peaks: [],
      noiseKind,
      conditionNote: '화면 확인용 예시 값',
    }),
  )

  return {
    version: STATE_VERSION,
    createdAt: now,
    stops: { count: 0, reason: null },
    nextNumber: 1,
    signedInId: null,
    members,
    passes,
    reservations,
    sessions,
    speakers,
    payments: [],
    lockers: [],
    measurements,
    entryCodes: [],
    processed: {},
  }
}

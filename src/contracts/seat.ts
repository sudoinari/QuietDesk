// 좌석 번호와 종류만 정한다. 좌표, 방향, 책상 크기는 src/domain/seats가 이 번호에 붙인다.

export type SeatZone = 'standard' | 'focus' | 'library' | 'window'

export const SEAT_ZONE_LABEL: Readonly<Record<SeatZone, string>> = {
  standard: '일반석',
  focus: '집중석',
  library: '오픈 라이브러리',
  window: '창가석',
}

const TO_6 = ['01', '02', '03', '04', '05', '06'] as const
const TO_10 = [...TO_6, '07', '08', '09', '10'] as const
const TO_16 = [...TO_10, '11', '12', '13', '14', '15', '16'] as const

type To6 = (typeof TO_6)[number]
type To10 = (typeof TO_10)[number]
type To16 = (typeof TO_16)[number]

/** 존재하는 50개 번호만 허용한다. 'A07'처럼 없는 번호는 타입 오류가 난다. */
export type SeatId = `${'A' | 'B' | 'C'}${To6}` | `F${To16}` | `L${To10}` | `W${To6}`

export interface Seat {
  readonly id: SeatId
  readonly zone: SeatZone
}

function seatsOf(zone: SeatZone, ids: readonly SeatId[]): Seat[] {
  return ids.map((id) => ({ id, zone }))
}

/** 일반석 18, 집중석 16, 오픈 라이브러리 10, 창가석 6. */
export const SEATS: readonly Seat[] = [
  ...seatsOf('standard', TO_6.map((n) => `A${n}` as const)),
  ...seatsOf('standard', TO_6.map((n) => `B${n}` as const)),
  ...seatsOf('standard', TO_6.map((n) => `C${n}` as const)),
  ...seatsOf('focus', TO_16.map((n) => `F${n}` as const)),
  ...seatsOf('library', TO_10.map((n) => `L${n}` as const)),
  ...seatsOf('window', TO_6.map((n) => `W${n}` as const)),
]

export const SEAT_IDS: readonly SeatId[] = SEATS.map((seat) => seat.id)

const seatIdSet: ReadonlySet<string> = new Set(SEAT_IDS)

/** 주소창이나 DB에서 온 글자가 실제 좌석 번호인지 확인한다. */
export function isSeatId(value: string): value is SeatId {
  return seatIdSet.has(value)
}

/** 누구나 볼 수 있는 좌석 상태. 회원 정보나 예약 번호를 넣지 않는다. */
export type SeatOccupancyState = 'reserved' | 'in-use' | 'away' | 'fixed'

export interface SeatOccupancy {
  readonly seatId: SeatId
  readonly startAt: number
  readonly endAt: number
  readonly state: SeatOccupancyState
}

import { rangeContains, type SeatId, type SeatOccupancy, type UtcMs } from '@/contracts'
import { SEAT_LAYOUTS, type FloorPoint } from '../seats'
import { checkTone, TAU, type Tone } from './waves'

export interface PointSource extends Tone {
  readonly position: FloorPoint
}

export interface SeatSource extends PointSource {
  readonly source: 'synthetic'
  readonly seatId: SeatId
}

export type Placement =
  | { mode: 'representative'; seatIds: readonly SeatId[] }
  | { mode: 'occupied'; occupancy: readonly SeatOccupancy[]; at: UtcMs }
  | { mode: 'all' }

function selectedSeats(placement: Placement) {
  if (placement.mode === 'all') return null
  if (placement.mode === 'occupied') {
    // 이용 시작은 포함하고 종료는 제외한다. 예약만 했거나 외출 중인 사람은 소리를 내지 않는다.
    const present = placement.occupancy.filter(s => s.state === 'in-use' && rangeContains(s, placement.at))
    return new Set(present.map(s => s.seatId))
  }
  const ids = new Set(placement.seatIds)
  if (ids.size < 1 || ids.size > 3 || ids.size !== placement.seatIds.length) {
    throw new RangeError('대표 음원은 서로 다른 좌석 1~3개를 선택하세요.')
  }
  return ids
}

// 시드로 만든 합성 예시 값이다. amplitude는 기준 거리에서의 상대 압력 진폭이다.
export function seatSources(
  placement: Placement,
  seed = 1,
  overrides: Partial<Record<SeatId, Partial<Tone>>> = {},
): SeatSource[] {
  const ids = selectedSeats(placement)
  if (!Number.isSafeInteger(seed)) throw new RangeError('시드는 정수여야 합니다.')
  let state = seed
  function random() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 2 ** 32
  }

  // 전체 좌석 순서로 먼저 값을 뽑으면 참여하는 좌석이 바뀌어도 같은 자리의 값은 유지된다.
  const frequencies = [100, 250, 500, 1000]
  const result: SeatSource[] = []
  for (const { id, x, z } of SEAT_LAYOUTS) {
    const tone = {
      amplitude: 0.5 + random() * 0.5,
      frequencyHz: frequencies[Math.floor(random() * frequencies.length)],
      phaseRad: TAU * random(),
      ...overrides[id],
    }
    if (ids && !ids.has(id)) continue
    checkTone(tone)
    result.push({ source: 'synthetic', seatId: id, position: { x, z }, ...tone })
  }
  return result
}

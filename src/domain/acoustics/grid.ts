import { ROOM, type FloorRect } from '../seats'
import { sampleField, type Field } from './field'

export interface Grid {
  readonly columns: number
  readonly rows: number
  readonly bounds: FloorRect
}

// 120 × 75 = 9,000점. 고주파에서는 같은 점 수로 목표점 근처만 다시 계산할 수 있다.
export const ROOM_GRID: Grid = {
  columns: 120, rows: 75,
  bounds: { minX: 0, maxX: ROOM.width, minZ: 0, maxZ: ROOM.depth },
}

export function sampleGrid(field: Field, grid: Grid = ROOM_GRID, timeSeconds = 0) {
  const { columns, rows, bounds: { minX, maxX, minZ, maxZ } } = grid
  if (![columns, rows].every(n => Number.isSafeInteger(n) && n >= 2)) {
    throw new RangeError('격자 한 변에는 두 점 이상이 필요합니다.')
  }
  const stepX = (maxX - minX) / (columns - 1)
  const stepZ = (maxZ - minZ) / (rows - 1)
  if (![stepX, stepZ].every(step => Number.isFinite(step) && step > 0)) {
    throw new RangeError('격자 범위를 확인하세요.')
  }
  // 가장 짧은 파장에도 한 주기당 여섯 칸이 필요하다. 무음이면 파장 조건이 없다.
  const maxStepM = field.bands.length ? Math.min(...field.bands.map(b => b.wavelengthM)) / 6 : null
  const underResolved = maxStepM !== null && Math.max(stepX, stepZ) > maxStepM

  // 북서쪽부터 한 행씩 동쪽으로 채운다. 배열 번호는 행 × 열 수 + 열이다.
  const samples = []
  let reduced = 0
  let increased = 0
  let unavailable = 0
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const point = { x: minX + col * stepX, z: minZ + row * stepZ }
      const sample = sampleField(field, point, timeSeconds)
      samples.push(sample)
      if (sample.reductionDb === null) unavailable++
      else if (sample.reductionDb >= 3) reduced++
      else if (sample.reductionDb <= -3) increased++
    }
  }
  // 분모는 계산 불가 지점까지 포함한 전체 격자 수다.
  return {
    source: field.source, combination: field.combination, grid, timeSeconds, samples,
    stepX, stepZ, maxStepM, underResolved, unavailable,
    reducedRatio: reduced / samples.length,
    increasedRatio: increased / samples.length,
  }
}

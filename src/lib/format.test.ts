import { expect, it } from 'vitest'
import { formatKstDate, formatKstTime, formatMinutes, formatWon } from './format'

it('UTC로 저장한 시각을 한국 시간으로 보여 준다', () => {
  // UTC 15시는 한국에서 다음 날 0시다.
  const at = Date.UTC(2026, 11, 28, 15, 0)
  expect(formatKstTime(at)).toBe('00:00')
  expect(formatKstDate(at)).toContain('12월 29일')
})

it('금액과 시간을 한국어로 적는다', () => {
  expect(formatWon(12_000)).toBe('12,000원')
  expect(formatMinutes(150)).toBe('2시간 30분')
  expect(formatMinutes(60)).toBe('1시간')
  expect(formatMinutes(45)).toBe('45분')
})

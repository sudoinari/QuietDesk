import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { SEAT_LAYOUTS, rect, rectsOverlap } from '@/domain/seats'
import { SeatPlan, VIEWS, type MapZone } from './SeatPlan'

it.each(Object.keys(VIEWS) as MapZone[])('%s 지도에서 모든 번호가 의자 중앙에 있고 버튼이 겹치거나 잘리지 않는다', zone => {
  const { container } = render(
    <SeatPlan zone={zone}>{(seat, style) => <button key={seat.id} style={style}>{seat.id}</button>}</SeatPlan>,
  )
  const seats = SEAT_LAYOUTS.filter(seat => zone === 'all' || seat.zone === zone)
  const buttons = [...container.querySelectorAll('button')]
  expect(buttons.map(button => button.textContent)).toEqual(seats.map(seat => seat.id))
  const view = VIEWS[zone]
  const areas = buttons.map(({ style }, i) => {
    const x = parseFloat(style.left), z = parseFloat(style.top)
    const w = parseFloat(style.width), h = parseFloat(style.height)
    expect(view.x + (x + w / 2) * view.w / 100).toBeCloseTo(seats[i].x, 5)
    expect(view.z + (z + h / 2) * view.h / 100).toBeCloseTo(seats[i].z, 5)
    expect(Math.min(w, h)).toBeGreaterThan(0)
    expect(Math.min(x, z)).toBeGreaterThanOrEqual(0)
    expect(Math.max(x + w, z + h)).toBeLessThanOrEqual(100)
    return rect(x, x + w, z, z + h)
  })
  areas.forEach((area, i) => {
    expect(areas.slice(i + 1).some(other => rectsOverlap(area, other)), seats[i].id).toBe(false)
  })
})

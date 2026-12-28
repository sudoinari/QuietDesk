import { configure, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { CurrentUseProvider } from '@/app/currentUse'
import { PATHS } from '@/app/routes'
import { ServicesProvider } from '@/app/services'
import { createManualClock } from '@/contracts'
import { createDemoServices } from '@/data/createServices'
import HistoryPage from './index'

// 여러 테스트가 함께 돌 때도 화면이 바뀔 때까지 기다린다.
configure({ asyncUtilTimeout: 5_000 })

const START = Date.parse('2026-12-28T10:00:00+09:00')

/** 지난 이용 2건이 있는 '바다' 계정에 예약 4건을 만들고 모두 취소한 뒤 내역을 연다. */
async function openHistory() {
  const services = createDemoServices({ clock: createManualClock(START) })
  await services.auth.signIn({ kind: 'demo', accountId: 'demo-sea' })
  for (const hours of [1, 3, 5, 7]) {
    const startAt = START + hours * 3_600_000
    const booked = await services.reservations.confirm({
      requestId: `book-${hours}`,
      seatId: 'A01',
      range: { startAt, endAt: startAt + 3_600_000 },
      funding: { kind: 'mock-payment' },
      withSpeaker: false,
      expectedTotalWon: 2_000,
      payment: 'approve',
    })
    if (!booked.ok) throw new Error(booked.error.message)
    await services.reservations.cancel({ requestId: `cancel-${hours}`, reservationId: booked.value.id })
  }
  render(
    <ServicesProvider services={services}>
      <CurrentUseProvider>
        <MemoryRouter initialEntries={[PATHS.history]}>
          <HistoryPage />
        </MemoryRouter>
      </CurrentUseProvider>
    </ServicesProvider>,
  )
  await screen.findByRole('heading', { name: '최근 3건' })
  return userEvent.setup()
}

/** 내역 목록의 줄. 화면을 고르는 메뉴의 항목은 뺀다. */
const rows = () => screen.queryAllByRole('listitem').filter((item) => !item.closest('nav'))

describe('내 이용 내역', { timeout: 30_000 }, () => {
  it('최근 3건을 먼저 보여 주고 전체 내역에서 날짜와 상태로 찾는다', async () => {
    const user = await openHistory()
    expect(rows()).toHaveLength(3)
    expect(screen.getByRole('link', { name: '내 좌석 열기' })).toHaveAttribute('href', PATHS.mySeat)

    await user.click(screen.getByRole('link', { name: '전체 내역' }))
    expect(rows()).toHaveLength(6)

    await user.selectOptions(screen.getByRole('combobox', { name: '상태' }), '이용 완료')
    expect(rows()).toHaveLength(2)
    expect(screen.getByText('순착석 2시간 30분')).toBeVisible()

    fireEvent.change(screen.getByLabelText('시작 날짜'), { target: { value: '2026-12-27' } })
    expect(rows()).toHaveLength(1)
    expect(screen.getByText('순착석 2시간')).toBeVisible()

    fireEvent.change(screen.getByLabelText('끝 날짜'), { target: { value: '2026-12-26' } })
    expect(screen.getByRole('alert')).toHaveTextContent('끝 날짜가 시작 날짜보다 빨라요.')
  })

  it('순착석 통계를 따로 열어 일별, 주별, 월별로 본다', async () => {
    const user = await openHistory()
    await user.click(screen.getByRole('link', { name: '순착석 통계' }))
    const bodyRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1, -1)
    const total = () => screen.getByRole('row', { name: /합계/ })

    expect(bodyRows()).toHaveLength(2)
    expect(total()).toHaveTextContent('4시간 30분')

    await user.click(screen.getByRole('button', { name: '주별' }))
    expect(bodyRows()).toHaveLength(1)
    expect(total()).toHaveTextContent('4시간 30분')

    await user.click(screen.getByRole('button', { name: '월별' }))
    expect(screen.getByRole('rowheader', { name: '2026년 12월' })).toBeVisible()
    expect(total()).toHaveTextContent('4시간 30분')
  })
})

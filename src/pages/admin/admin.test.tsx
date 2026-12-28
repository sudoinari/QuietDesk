import { configure, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { CurrentUseProvider } from '@/app/currentUse'
import { ServicesProvider } from '@/app/services'
import { createManualClock, type MemberId } from '@/contracts'
import { createDemoServices } from '@/data/createServices'
import AdminPage from './index'

// 여러 테스트가 함께 돌 때도 화면이 바뀔 때까지 기다린다.
configure({ asyncUtilTimeout: 5_000 })

async function openAdmin(accountId: MemberId | null) {
  const services = createDemoServices({ clock: createManualClock(Date.parse('2026-12-28T10:00:00+09:00')) })
  if (accountId) await services.auth.signIn({ kind: 'demo', accountId })
  const getSummary = vi.spyOn(services.admin, 'getSummary')
  render(
    <ServicesProvider services={services}>
      <CurrentUseProvider>
        <MemoryRouter>
          <AdminPage />
        </MemoryRouter>
      </CurrentUseProvider>
    </ServicesProvider>,
  )
  return { getSummary }
}

describe('관리 화면', { timeout: 30_000 }, () => {
  it('로그인하지 않으면 집계를 읽지 않는다', async () => {
    const { getSummary } = await openAdmin(null)
    expect(screen.getByText('관리자 계정으로 로그인하면 좌석 현황을 볼 수 있어요.')).toBeVisible()
    expect(getSummary).not.toHaveBeenCalled()
  })

  it('일반 회원은 볼 수 없고 집계를 읽지 않는다', async () => {
    const { getSummary } = await openAdmin('demo-sea')
    expect(screen.getByText('관리자만 볼 수 있어요.')).toBeVisible()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(getSummary).not.toHaveBeenCalled()
  })

  it('관리자에게 합성 예시라고 표시한 좌석 집계를 보여 준다', async () => {
    await openAdmin('demo-admin')
    const summary = within(await screen.findByRole('region', { name: '좌석 현황' }))
    expect(screen.getByText('합성 예시 값')).toBeVisible()
    // 합성 자료: 이용 11석 가운데 외출 1석, 스피커 4석, 입실 전 예약 1석, 전체 50석
    const figure = (label: string) => summary.getByText(label, { selector: 'dt' }).parentElement
    expect(figure('이용 중')).toHaveTextContent('10석')
    expect(figure('외출')).toHaveTextContent('1석')
    expect(figure('입실 전 예약')).toHaveTextContent('1석')
    expect(figure('이용률')).toHaveTextContent('22%')
    expect(figure('스피커 대여율')).toHaveTextContent('36%')

    const zones = within(await screen.findByRole('region', { name: '지금 구역별 좌석' }))
    // 열 순서: 이용, 외출, 예약, 고정, 빈칸
    const cells = (name: RegExp) =>
      within(zones.getByRole('row', { name }))
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
    expect(cells(/^일반석/)).toEqual(['4', '0', '0', '0', '14'])
    expect(cells(/^집중석/)).toEqual(['3', '0', '0', '1', '12'])
    expect(cells(/^창가석/)).toEqual(['1', '1', '0', '0', '4'])
    expect(await screen.findByRole('table', { name: '소음 유형별 측정 요약 건수' })).toBeVisible()
  })
})

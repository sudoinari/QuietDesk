import { configure, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { CurrentUseProvider } from '@/app/currentUse'
import { ServicesProvider } from '@/app/services'
import { createManualClock, type AppServices, type FeatureFlags } from '@/contracts'
import { createDemoServices } from '@/data/createServices'
import ExtrasPage from './index'

// 여러 테스트가 함께 돌 때도 화면이 바뀔 때까지 기다린다.
configure({ asyncUtilTimeout: 5_000 })

const START = Date.parse('2026-12-28T10:00:00+09:00')

/** 합성 계정 '바다'로 지금부터 한 시간 예약한 뒤 화면을 연다. */
async function openExtras(features?: Partial<FeatureFlags>) {
  const clock = createManualClock(START)
  const base = createDemoServices({ clock })
  const services: AppServices = { ...base, features: { ...base.features, ...features } }
  await services.auth.signIn({ kind: 'demo', accountId: 'demo-sea' })
  const booked = await services.reservations.confirm({
    requestId: 'book',
    seatId: 'A01',
    range: { startAt: START, endAt: START + 3_600_000 },
    funding: { kind: 'mock-payment' },
    withSpeaker: false,
    expectedTotalWon: 2_000,
    payment: 'approve',
  })
  if (!booked.ok) throw new Error(booked.error.message)
  render(
    <ServicesProvider services={services}>
      <CurrentUseProvider>
        <MemoryRouter>
          <ExtrasPage />
        </MemoryRouter>
      </CurrentUseProvider>
    </ServicesProvider>,
  )
  return { services, clock, user: userEvent.setup() }
}

const section = (name: string) => within(screen.getByRole('region', { name }))

describe('출입증과 사물함', { timeout: 30_000 }, () => {
  it('QR은 가상 게이트에서 한 번만 확인되고, 만료되면 그림을 감춘다', async () => {
    const { user, clock } = await openExtras()
    await user.click(await screen.findByRole('button', { name: 'QR 만들기' }))
    expect(await screen.findByRole('img', { name: '일회용 출입 QR' })).toBeVisible()

    await user.click(screen.getByRole('button', { name: '가상 게이트에서 확인' }))
    expect(await screen.findByText('사용한 QR이에요. 다시 쓸 수 없어요.')).toBeVisible()
    expect(screen.queryByRole('img', { name: '일회용 출입 QR' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '이 코드 다시 확인해 보기' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('쓸 수 없는 코드예요')

    await user.click(screen.getByRole('button', { name: '새 QR 만들기' }))
    expect(await screen.findByRole('img', { name: '일회용 출입 QR' })).toBeVisible()
    clock.advance(60_000)
    expect(await screen.findByText('QR이 만료됐어요. 새 QR을 만들어 주세요.')).toBeVisible()
    expect(screen.queryByRole('img', { name: '일회용 출입 QR' })).not.toBeInTheDocument()
  })

  it('고정석은 결제에 실패하면 그대로이고, 승인하면 내 자리가 된다', async () => {
    const { user, services } = await openExtras()
    const fixed = () => section('고정석')
    const seats = await fixed().findByRole('combobox', { name: '고정할 자리' })
    await screen.findByRole('option', { name: '자리를 골라 주세요' })
    // 합성 예시에서 다른 회원의 고정석인 F12는 고를 수 없다.
    expect(fixed().getByRole('option', { name: 'F12 · 선택 불가' })).toBeDisabled()

    await user.selectOptions(seats, 'F01')
    await user.click(fixed().getByRole('button', { name: '결제 내용 확인' }))
    expect(fixed().getByText('200,000원')).toBeVisible()
    await user.click(fixed().getByRole('button', { name: '결제 실패 시험' }))
    expect(await fixed().findByRole('alert')).toHaveTextContent('모의 결제가 완료되지 않았어요.')
    expect(fixed().queryByRole('list', { name: '내 고정석' })).not.toBeInTheDocument()

    await user.click(fixed().getByRole('button', { name: '모의 결제 승인' }))
    expect(await fixed().findByRole('list', { name: '내 고정석' })).toHaveTextContent('F01 · 집중석')
    expect(fixed().getByText('F01 자리의 30일 고정석권을 샀어요.')).toHaveFocus()
    const passes = await services.passes.listMine()
    expect(passes.ok && passes.value.filter((pass) => pass.seatId === 'F01')).toHaveLength(1)
  })

  it('사물함을 빌리고 반납한다', async () => {
    const { user } = await openExtras()
    const locker = () => section('사물함')
    await user.click(await locker().findByRole('button', { name: /^3번 빈 칸/ }))
    expect(locker().getByText('10,000원')).toBeVisible()
    await user.click(locker().getByRole('button', { name: '모의 결제 승인' }))
    expect(await locker().findByRole('button', { name: /^3번 내 사물함/ })).toBeDisabled()

    await user.click(await locker().findByRole('button', { name: '3번 반납' }))
    await user.click(locker().getByRole('button', { name: '반납하기' }))
    expect(await locker().findByRole('button', { name: /^3번 빈 칸/ })).toBeEnabled()
    expect(await locker().findByText(/반납함/)).toBeVisible()
  })

  it('그사이 다른 사람이 빌린 칸은 거절 이유를 보여 준다', async () => {
    const { user, services } = await openExtras()
    const button = await section('사물함').findByRole('button', { name: /^4번 빈 칸/ })
    await user.click(button)
    services.lockers.rent = async () => ({
      ok: false,
      error: { code: 'locker-taken', message: '이미 대여 중인 사물함이에요.' },
    })
    await user.click(screen.getByRole('button', { name: '모의 결제 승인' }))
    expect(await section('사물함').findByRole('alert')).toHaveTextContent('이미 대여 중인 사물함이에요.')
  })

  it('끈 기능의 구역만 사라진다', async () => {
    await openExtras({ entryCode: false })
    expect(await screen.findByRole('region', { name: '고정석' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: '사물함' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'QR 출입증' })).not.toBeInTheDocument()
  })

  it('모두 끄면 예약과 이용은 된다고 안내한다', async () => {
    await openExtras({ entryCode: false, fixedSeat: false, locker: false })
    expect(screen.getByText(/부가 기능을 모두 꺼 두었어요/)).toBeVisible()
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })
})

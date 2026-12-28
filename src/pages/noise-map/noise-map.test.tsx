import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { CurrentUseProvider } from '@/app/currentUse'
import { ServicesProvider } from '@/app/services'
import {
  createManualClock, fail, MS_PER_MINUTE, ok,
  type AppServices, type MeasurementSummary, type SeatId,
} from '@/contracts'
import { createDemoServices } from '@/data/createServices'
import { formatKstDate, formatKstTime } from '@/lib/format'
import NoiseMapPage from './index'

const NOW = Date.UTC(2026, 11, 28, 3, 0) // 한국 시간 12월 28일 12:00

function makeSamples(memberId: string, seatId: SeatId, averageDbfs: number, count = 3): MeasurementSummary[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${memberId}-${seatId}-${index}`,
    memberId,
    seatId,
    source: 'measured',
    startedAt: NOW - (index + 1) * 5 * MS_PER_MINUTE,
    durationMs: MS_PER_MINUTE,
    deviceGroup: '노트북 내장 마이크',
    sampleRateHz: 48_000,
    sampleCount: 48_000 * 60,
    processing: { autoGainControl: false, noiseSuppression: false, echoCancellation: false },
    averageDbfs,
    levelStdDevDb: 1,
    minDbfs: averageDbfs - 2,
    maxDbfs: averageDbfs + 2,
    clippedSampleRatio: 0,
    suddenEventCount: 2,
    peaks: [],
    noiseKind: 'mixed',
    conditionNote: '창문 닫힘',
  }))
}

function renderNoiseMap(services: AppServices, initialEntry = '/noise-map') {
  return render(
    <ServicesProvider services={services}>
      <CurrentUseProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <NoiseMapPage />
        </MemoryRouter>
      </CurrentUseProvider>
    </ServicesProvider>,
  )
}

async function confirmSameDevice(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByText('같은 기기 실측 고르기'))
  await user.click(screen.getByRole('button', { name: /같은 기기로 확인하고 비교/ }))
}

describe('소음 지도 화면', () => {
  it('실측 없는 자리는 회색이고 합성 예시는 별도 층에서 추천과 분리된다', async () => {
    const user = userEvent.setup()
    const base = createDemoServices({ clock: createManualClock(NOW) })
    const measured = makeSamples('demo-sky', 'A01', -50, 1)
    const [sharedMeasured] = measured.map(({ memberId: _memberId, ...shared }) => shared)
    const services: AppServices = {
      ...base,
      measurements: {
        ...base.measurements,
        listShared: async () => ok([
          sharedMeasured,
          {
            ...sharedMeasured,
            id: 'syn-f01',
            seatId: 'F01',
            source: 'synthetic',
            averageDbfs: -60,
          },
        ]),
      },
    }
    renderNoiseMap(services)

    const measuredMap = await screen.findByRole('region', { name: '실측 좌석 지도' })
    expect(within(measuredMap).getByRole('button', { name: /^A01 / })).toHaveAttribute('data-tone', 'latest')
    expect(within(measuredMap).getByRole('button', { name: /^F01 / })).toHaveAttribute('data-tone', 'empty')

    await user.click(screen.getByRole('button', { name: '합성 예시' }))
    expect(await screen.findByText('화면 확인용 예시 값이에요. 좌석 추천에는 쓰지 않아요.')).toBeInTheDocument()
    const exampleMap = screen.getByRole('region', { name: '합성 예시 좌석 지도' })
    expect(within(exampleMap).getByRole('button', { name: /^F01 / })).toHaveAttribute('data-tone', 'example')
    expect(within(exampleMap).getByRole('button', { name: /^A01 / })).toHaveAttribute('data-tone', 'empty')
    expect(screen.queryByRole('region', { name: '좌석 추천' })).not.toBeInTheDocument()
    // 예시 층에는 실제 예약 상태를 섞지 않고, 한 건의 값을 평균이라고 쓰지 않는다.
    const detail = within(screen.getByRole('region', { name: '선택 좌석' }))
    expect(detail.getByText('합성 예시 · 최근 한 건 -60.0 dBFS')).toBeInTheDocument()
    expect(detail.queryByText(/빈자리|시간 겹침/)).not.toBeInTheDocument()
  })

  it('같은 기기 확인 전에는 추천을 보류하고 확인 뒤 표본 수·변동성·돌발음·예약 추천을 보여준다', async () => {
    const user = userEvent.setup()
    const base = createDemoServices({ clock: createManualClock(NOW) })
    await base.auth.signIn({ kind: 'demo', accountId: 'demo-sky' })
    const mine = [
      ...makeSamples('demo-sky', 'A01', -56),
      ...makeSamples('demo-sky', 'A03', -44),
      ...makeSamples('demo-sky', 'A04', -40),
    ]
    const services: AppServices = {
      ...base,
      measurements: {
        ...base.measurements,
        listMine: async () => ok(mine),
        listShared: async () => ok(mine.map(({ memberId: _memberId, ...shared }) => shared)),
      },
    }
    renderNoiseMap(services)

    const suggest = await screen.findByRole('region', { name: '좌석 추천' })
    expect(within(suggest).getByText('같은 기기로 잰 내 기록을 선택하면 비교할 수 있어요.')).toBeInTheDocument()

    await confirmSameDevice(user)
    expect(await within(suggest).findByRole('link', { name: 'A01 예약 화면으로' })).toBeInTheDocument()
    expect(within(suggest).getByText(/기준보다 12.0 dB 낮고 이용 시간 내내 비어 있어요/)).toBeInTheDocument()

    const detail = screen.getByRole('region', { name: '선택 좌석' })
    expect(within(detail).getByRole('heading', { name: 'A01' })).toBeInTheDocument()
    expect(within(detail).getByText(`${formatKstDate(mine[0].startedAt)} ${formatKstTime(mine[0].startedAt)}`)).toBeInTheDocument()
    expect(within(detail).getByText('8,640,000개')).toBeInTheDocument()
    expect(within(detail).getByText('1.0 dB')).toBeInTheDocument()
    expect(within(detail).getByText('분당 2.0회')).toBeInTheDocument()
  })

  it('예약 화면이 받지 못하는 48시간 뒤 시각은 막고, 내 고정석은 빈자리로 보여준다', async () => {
    const services = createDemoServices({ clock: createManualClock(NOW) })
    await services.auth.signIn({ kind: 'demo', accountId: 'demo-sky' })
    const bought = await services.passes.purchase({
      requestId: 'buy-fixed',
      item: { kind: 'product', productId: 'fixed-30', seatId: 'F05' },
      expectedTotalWon: 200_000,
      payment: 'approve',
    })
    if (!bought.ok) throw new Error(bought.error.message)
    renderNoiseMap(services)
    expect(await screen.findByRole('button', { name: /^F05 .*빈자리$/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^F12 .*시간 겹침$/ })).toBeInTheDocument()

    const start = screen.getByLabelText('예약 시작')
    fireEvent.change(start, { target: { value: '2026-12-30T12:00' } })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    fireEvent.change(start, { target: { value: '2026-12-30T12:01' } })
    expect(screen.getByRole('alert')).toHaveTextContent('지금부터 48시간 안의 시작 시각을 골라 주세요.')
    expect(start).toHaveAttribute('aria-invalid', 'true')
  })

  it('이동 검토 중에는 옮기지 않고 이동 직전 선점되면 오류를 알리며 현재 자리를 유지한다', async () => {
    const user = userEvent.setup()
    const base = createDemoServices({ clock: createManualClock(NOW) })
    await base.auth.signIn({ kind: 'demo', accountId: 'demo-sky' })
    const booked = await base.reservations.confirm({
      requestId: 'book-b01',
      seatId: 'B01',
      range: { startAt: NOW, endAt: NOW + 60 * MS_PER_MINUTE },
      funding: { kind: 'mock-payment' },
      withSpeaker: false,
      expectedTotalWon: 2_000,
      payment: 'approve',
    })
    if (!booked.ok) throw new Error(booked.error.message)
    const checkedIn = await base.sessions.checkIn({ requestId: 'in-b01', reservationId: booked.value.id })
    if (!checkedIn.ok) throw new Error(checkedIn.error.message)

    const mine = [
      ...makeSamples('demo-sky', 'A01', -56),
      ...makeSamples('demo-sky', 'B01', -42),
    ]
    let takenRightBeforeMove = true
    const originalMove = base.sessions.move.bind(base.sessions)
    const moveSpy = vi.fn(async (command: Parameters<AppServices['sessions']['move']>[0]) => {
      if (takenRightBeforeMove) {
        takenRightBeforeMove = false
        return fail('seat-taken', '남은 시간 동안 비어 있지 않은 자리예요. 지금 자리는 그대로예요.')
      }
      return originalMove(command)
    })
    const services: AppServices = {
      ...base,
      measurements: {
        ...base.measurements,
        listMine: async () => ok(mine),
        listShared: async () => ok(mine.map(({ memberId: _memberId, ...shared }) => shared)),
      },
      sessions: {
        ...base.sessions,
        move: moveSpy,
      },
    }
    renderNoiseMap(services)

    await confirmSameDevice(user)
    await user.click(await screen.findByRole('button', { name: 'A01 이동 검토' }))
    expect(moveSpy).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'A01 이동 확정' }))
    expect(moveSpy).toHaveBeenCalledTimes(1)
    expect(moveSpy).toHaveBeenCalledWith(expect.objectContaining({ toSeatId: 'A01' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('남은 시간 동안 비어 있지 않은 자리예요. 지금 자리는 그대로예요.')
    expect(screen.getByText(/내 좌석 B01/)).toBeInTheDocument()
  })
})

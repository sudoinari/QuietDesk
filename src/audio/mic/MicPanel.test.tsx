import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createManualClock, type AppServices } from '@/contracts'
import { CurrentUseProvider } from '@/app/currentUse'
import { ServicesProvider } from '@/app/services'
import { createDemoServices } from '@/data/createServices'
import { sine } from '@/domain/signal/testSignals'
import { createFakeMic } from './fakeMic'
import { MicPanel } from './MicPanel'

const START = Date.UTC(2026, 11, 28, 1, 0) // 한국 시간 오전 10시
const END = START + 2 * 60 * 60_000
const TONE = sine({ hz: 1000, amplitude: 0.5, seconds: 2, rate: 8000 })

function renderPanel(services: AppServices) {
  const mic = createFakeMic()
  const view = render(
    <ServicesProvider services={services}>
      <CurrentUseProvider>
        <MicPanel environment={mic.environment} />
      </CurrentUseProvider>
    </ServicesProvider>,
  )
  return { mic, view }
}

/** 스피커를 빌려 2시간 예약하고 입실한 데모 회원을 만든다. */
async function checkedInMember() {
  const clock = createManualClock(START)
  const services = createDemoServices({ clock })
  await services.auth.signIn({ kind: 'demo', accountId: 'demo-sky' })

  const range = { startAt: START, endAt: END }
  const request = { range, funding: { kind: 'mock-payment' }, withSpeaker: true } as const
  const quote = await services.reservations.quote(request)
  if (!quote.ok) throw new Error(quote.error.message)
  const reservation = await services.reservations.confirm({
    ...request,
    requestId: 'mic-reserve',
    seatId: 'F16',
    expectedTotalWon: quote.value.totalWon,
    payment: 'approve',
  })
  if (!reservation.ok) throw new Error(reservation.error.message)
  const checkIn = await services.sessions.checkIn({ requestId: 'mic-check-in', reservationId: reservation.value.id })
  if (!checkIn.ok) throw new Error(checkIn.error.message)
  return { services, clock }
}

/** 마이크를 연결하고 합성 신호를 넣어 결과가 화면에 나올 때까지 기다린다. */
async function measure(mic: ReturnType<typeof createFakeMic>) {
  fireEvent.click(await screen.findByRole('button', { name: '마이크 연결' }))
  await screen.findByRole('button', { name: '측정 중지' })
  act(() => mic.emit(TONE))
  await screen.findByRole('img', { name: '입력 파형' })
}

describe('MicPanel', () => {
  it('권한이 없으면 이유만 보이고 마이크를 요청하지 않는다', () => {
    const { mic } = renderPanel(createDemoServices({ clock: createManualClock(START) }))
    expect(screen.queryByRole('button', { name: '마이크 연결' })).not.toBeInTheDocument()
    expect(screen.getByText(/로그인하고 입실한 뒤/)).toBeInTheDocument()
    expect(mic.requests).toHaveLength(0)
  })

  it('측정하고, 동의한 경우에만 요약을 한 번 저장한다', async () => {
    const { services } = await checkedInMember()
    const save = vi.spyOn(services.measurements, 'save')
    const { mic } = renderPanel(services)

    await measure(mic)
    expect(screen.getByText('소음 유형: 혼합')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: '소음 측정' })).toHaveTextContent('1000Hz ·')
    fireEvent.click(screen.getByRole('button', { name: '측정 중지' }))
    expect(mic.liveTracks()).toBe(0)

    fireEvent.change(screen.getByRole('combobox'), { target: { value: '노트북 내장 마이크' } })
    const button = screen.getByRole('button', { name: '요약 저장' })
    fireEvent.click(button)
    expect(save).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('checkbox', { name: '측정 요약 저장에 동의해요' }))
    fireEvent.click(button)
    fireEvent.click(button)
    expect(await screen.findByText('측정 요약을 저장했어요.')).toBeInTheDocument()
    expect(save).toHaveBeenCalledTimes(1)

    const mine = await services.measurements.listMine()
    if (!mine.ok) throw new Error(mine.error.message)
    expect(mine.value).toHaveLength(1)
    expect(mine.value[0]).toMatchObject({ seatId: 'F16', source: 'measured', startedAt: START, durationMs: 2000 })
  })

  it('외출하면 마이크를 끄고 결과를 지우며, 복귀해도 다시 켜지 않는다', async () => {
    const { services } = await checkedInMember()
    const { mic } = renderPanel(services)
    await measure(mic)

    await act(async () => {
      await services.sessions.startOuting({ requestId: 'mic-out' })
    })
    expect(mic.liveTracks()).toBe(0)
    expect(screen.getByText('외출을 시작해 마이크를 껐어요.')).toBeInTheDocument()
    expect(screen.queryByText(/소음 유형/)).not.toBeInTheDocument()

    await act(async () => {
      await services.sessions.endOuting({ requestId: 'mic-back' })
    })
    expect(await screen.findByRole('button', { name: '마이크 연결' })).toBeInTheDocument()
    expect(mic.requests).toHaveLength(1)
  })

  it('좌석을 옮기거나 로그아웃하면 마이크를 끄고 결과를 지운다', async () => {
    const { services } = await checkedInMember()
    const { mic } = renderPanel(services)
    await measure(mic)

    await act(async () => {
      const moved = await services.sessions.move({ requestId: 'mic-move', toSeatId: 'F15' })
      if (!moved.ok) throw new Error(moved.error.message)
    })
    expect(mic.liveTracks()).toBe(0)
    expect(screen.getByText('좌석을 옮겨 마이크를 껐어요.')).toBeInTheDocument()
    expect(screen.queryByText(/소음 유형/)).not.toBeInTheDocument()

    // 멈춘 뒤 남겨 둔 결과도 로그아웃하면 지운다.
    await measure(mic)
    fireEvent.click(screen.getByRole('button', { name: '측정 중지' }))
    expect(screen.getByText(/소음 유형/)).toBeInTheDocument()
    await act(async () => {
      await services.auth.signOut()
    })
    expect(screen.queryByText(/소음 유형/)).not.toBeInTheDocument()
  })

  it('이용 시간이 끝나면 마이크를 끈다', async () => {
    const { services, clock } = await checkedInMember()
    const { mic } = renderPanel(services)
    await screen.findByRole('button', { name: '마이크 연결' })
    // 끝나기 0.5초 전으로 옮기고 다시 읽게 해서 마감 타이머를 건다.
    await act(async () => {
      clock.set(END - 500)
      window.dispatchEvent(new Event('focus'))
    })

    await measure(mic)
    clock.set(END)
    await waitFor(() => expect(mic.liveTracks()).toBe(0), { timeout: 2000 })
    expect(screen.queryByRole('button', { name: '마이크 연결' })).not.toBeInTheDocument()
    expect(screen.queryByText(/소음 유형/)).not.toBeInTheDocument()
  })

  it('화면을 떠나면 마이크를 끈다', async () => {
    const { services } = await checkedInMember()
    const { mic, view } = renderPanel(services)
    await measure(mic)
    view.unmount()
    expect(mic.liveTracks()).toBe(0)
    expect(services.audio.current()).toBeNull()
  })
})

import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createManualClock, type AppServices } from '@/contracts'
import { CurrentUseProvider } from '@/app/currentUse'
import { ServicesProvider } from '@/app/services'
import { createDemoServices } from '@/data/createServices'
import { createFakeAudio } from './fakeAudio'
import { SoundPanel } from './SoundPanel'

const START = Date.UTC(2026, 11, 28, 1, 0) // 한국 시간 오전 10시

function renderPanel(services: AppServices) {
  const audio = createFakeAudio()
  const view = render(
    <ServicesProvider services={services}>
      <CurrentUseProvider>
        <SoundPanel createContext={audio.create} />
      </CurrentUseProvider>
    </ServicesProvider>,
  )
  return { audio, view }
}

/** 스피커를 빌려 2시간 예약하고 입실한 데모 회원을 만든다. */
async function checkedInMember() {
  const services = createDemoServices({ clock: createManualClock(START) })
  await services.auth.signIn({ kind: 'demo', accountId: 'demo-sky' })

  const range = { startAt: START, endAt: START + 2 * 60 * 60_000 }
  const request = { range, funding: { kind: 'mock-payment' }, withSpeaker: true } as const
  const quote = await services.reservations.quote(request)
  if (!quote.ok) throw new Error(quote.error.message)

  const reservation = await services.reservations.confirm({
    ...request,
    requestId: 'sound-reserve',
    seatId: 'F16',
    expectedTotalWon: quote.value.totalWon,
    payment: 'approve',
  })
  if (!reservation.ok) throw new Error(reservation.error.message)
  const checkIn = await services.sessions.checkIn({ requestId: 'sound-check-in', reservationId: reservation.value.id })
  if (!checkIn.ok) throw new Error(checkIn.error.message)
  return services
}

describe('SoundPanel', () => {
  it('권한이 없으면 미리듣기만 보이고, 누르기 전에는 소리가 없다', () => {
    const { audio, view } = renderPanel(createDemoServices({ clock: createManualClock(START) }))
    expect(audio.contexts).toHaveLength(0)
    expect(screen.queryByRole('group', { name: '타이머' })).not.toBeInTheDocument()
    expect(screen.getByRole('radio', { name: '빗소리(합성음)' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '10초 미리듣기' }))
    expect(screen.getByRole('status')).toHaveTextContent('미리듣기 중')
    expect(audio.activeGraphs()).toBe(1)

    view.unmount()
    expect(audio.activeGraphs()).toBe(0)
  })

  it('입실한 스피커 회원은 이어 듣고, 외출하면 멈추며 복귀해도 다시 켜지지 않는다', async () => {
    const services = await checkedInMember()
    const { audio } = renderPanel(services)

    fireEvent.click(await screen.findByRole('button', { name: '재생' }))
    expect(screen.getByRole('status')).toHaveTextContent('재생 중')

    // 같은 버튼이 일시정지와 이어 듣기를 맡는다.
    fireEvent.click(screen.getByRole('button', { name: '일시정지' }))
    expect(screen.getByRole('status')).toHaveTextContent('일시정지했어요.')
    fireEvent.click(screen.getByRole('button', { name: '재생' }))

    fireEvent.click(screen.getByRole('radio', { name: '25분' }))
    expect(screen.getByText('남은 시간 25:00')).toBeInTheDocument()

    await act(async () => {
      await services.sessions.startOuting({ requestId: 'sound-out' })
    })
    expect(screen.getByRole('status')).toHaveTextContent('외출을 시작해 소리를 멈췄어요.')
    expect(audio.activeGraphs()).toBe(0)

    await act(async () => {
      await services.sessions.endOuting({ requestId: 'sound-back' })
    })
    expect(await screen.findByRole('button', { name: '재생' })).toBeEnabled()
    expect(audio.activeGraphs()).toBe(0)
  })

  it('직접 입력한 타이머가 범위를 벗어나면 알린다', async () => {
    renderPanel(await checkedInMember())
    fireEvent.click(await screen.findByRole('radio', { name: '직접 입력' }))
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '721' } })
    fireEvent.click(screen.getByRole('button', { name: '타이머 설정' }))
    expect(screen.getByRole('alert')).toHaveTextContent('720분')
  })
})

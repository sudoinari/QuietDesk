import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AudioGuard } from '@/app/AudioGuard'
import { CurrentUseProvider } from '@/app/currentUse'
import { ServicesProvider } from '@/app/services'
import { createFakeMic } from '@/audio/mic/fakeMic'
import { createFakeAudio } from '@/audio/sound/fakeAudio'
import { createManualClock, fail, type AppServices } from '@/contracts'
import { createDemoServices } from '@/data/createServices'
import { sine } from '@/domain/signal/testSignals'
import safetySources from '../../../docs/research/safety-sources.md?raw'
import { SAFETY_NOTE, SOURCES } from './content'
import ExperiencePage from './index'
import { describeChange } from './WaveLab'

// jsdom에는 WebGL이 없어 3D 뷰어를 가짜로 바꾸고, 화면이 무엇을 시키는지만 확인한다.
const viewer = vi.hoisted(() => ({ setView: vi.fn(), select: vi.fn(), dispose: vi.fn() }))
vi.mock('@/three/speaker', () => ({ mountSpeaker: () => viewer }))

const START = Date.UTC(2026, 11, 28, 1, 0) // 한국 시간 오전 10시
const END = START + 2 * 60 * 60_000

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('ResizeObserver', class {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function renderPage(services: AppServices = createDemoServices({ clock: createManualClock(START) })) {
  const mic = createFakeMic()
  const audio = createFakeAudio()
  const view = render(
    <ServicesProvider services={services}>
      <CurrentUseProvider>
        {/* 주소나 화면 위치를 바꿔도 실제 권한이 있어야 회원 기능이 열린다. */}
        <MemoryRouter initialEntries={['/experience?withSpeaker=true&state=in-use#member']}>
          <AudioGuard />
          <ExperiencePage micEnvironment={mic.environment} createContext={audio.create} />
        </MemoryRouter>
      </CurrentUseProvider>
    </ServicesProvider>,
  )
  return { services, mic, audio, view }
}

/** 2시간 예약하고 입실한 데모 회원. 스피커를 빌릴지는 고른다. */
async function checkedInMember(withSpeaker = true) {
  const clock = createManualClock(START)
  const services = createDemoServices({ clock })
  await services.auth.signIn({ kind: 'demo', accountId: 'demo-sky' })
  const request = { range: { startAt: START, endAt: END }, funding: { kind: 'mock-payment' }, withSpeaker } as const
  const quote = await services.reservations.quote(request)
  if (!quote.ok) throw new Error(quote.error.message)
  const reservation = await services.reservations.confirm({
    ...request,
    requestId: 'exp-reserve',
    seatId: 'F16',
    expectedTotalWon: quote.value.totalWon,
    payment: 'approve',
  })
  if (!reservation.ok) throw new Error(reservation.error.message)
  const checkIn = await services.sessions.checkIn({ requestId: 'exp-check-in', reservationId: reservation.value.id })
  if (!checkIn.ok) throw new Error(checkIn.error.message)
  return { services, clock }
}

const memberArea = () => screen.getByRole('region', { name: '입실 회원 기능' })

describe('누구나 보는 영역', () => {
  it('설명 바로 아래에 정해진 문장과 출처가 있고, 출처는 조사 파일의 확인 가능한 링크만 쓴다', () => {
    renderPage()
    const intro = screen.getByRole('region', { name: 'QuietDesk 스피커' })
    const note = within(intro).getByText(SAFETY_NOTE)
    expect(note.previousElementSibling).toHaveTextContent('QuietDesk')
    const list = within(intro).getByRole('list', { name: '출처' })
    expect(note.nextElementSibling).toBe(list)
    expect(within(list).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'WHO·ITU (H.870)', '환경부', '질병관리청', '한국소비자원', '삼성전자', '애플', '보스', '소니', '퀄컴',
    ])
    for (const { href } of SOURCES) {
      const at = safetySources.indexOf(`(${href})`)
      expect(at, href).toBeGreaterThan(-1)
      // 링크 바로 뒤에 '자동 확인 막힘' 표시가 없어야 한다.
      expect(safetySources.slice(at + href.length + 2).startsWith(' (자동 확인 막힘'), href).toBe(false)
    }
  })

  it('처음은 75이고, 연령 버튼 5개 모두 재생 중에도 목표와 최대 진폭을 바꾼다', () => {
    const { audio } = renderPage()
    expect(screen.getByText('설계 목표 75dBA · 주 40시간 기준')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '10초 미리듣기' }))
    expect(audio.level()).toBeCloseTo(0.2 * 10 ** (-5 / 20))
    fireEvent.change(screen.getByRole('slider', { name: '음량' }), { target: { value: '100' } })
    const group = within(screen.getByRole('group', { name: '연령별 음량 상한' }))
    expect(group.getAllByRole('button')).toHaveLength(5)
    for (const [age, dba] of [['10세 이하', 75], ['11~19세', 75], ['20~40세', 80], ['41~60세', 80], ['61세 이상', 75]]) {
      const button = group.getByRole('button', { name: `${age} · ${dba} dBA` })
      fireEvent.click(button)
      expect(group.getAllByRole('button', { pressed: true })).toEqual([button])
      expect(screen.getByText(`설계 목표 ${dba}dBA · 주 40시간 기준`)).toBeInTheDocument()
      expect(audio.level()).toBeCloseTo(dba === 75 ? 10 ** (-5 / 20) : 1)
    }
  })

  it('대여 회원도 미리듣기를 따로 선택할 수 있고 10초 뒤 재생 자원을 반납한다', async () => {
    const { services, clock } = await checkedInMember()
    const { audio } = renderPage(services)
    await screen.findByRole('button', { name: '재생' })
    vi.useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: '10초 미리듣기' }))
    expect(audio.sources[0].stopAt).toBe(10)
    act(() => {
      clock.advance(10_000)
      vi.advanceTimersByTime(10_000)
    })
    expect(audio.activeGraphs()).toBe(0)
    expect(audio.contexts[0].closed).toBe(true)
    expect(services.audio.current()).toBeNull()
    expect(screen.getByText('미리듣기가 끝났어요.')).toBeInTheDocument()
  })

  it('파형마다 출처를 적고, 위상이 어긋나면 커진다고 알린다', () => {
    renderPage()
    expect(screen.getByRole('img', { name: '원본 파형, 합성 예시' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '역위상 파형, 이론 계산' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '합성(원본 + 역위상) 파형, 이론 계산' })).toBeInTheDocument()
    fireEvent.change(screen.getByRole('slider', { name: '지연' }), { target: { value: '0' } })
    expect(screen.getByText(/남는 소리가 없어요/)).toBeInTheDocument()
    fireEvent.change(screen.getByRole('slider', { name: '위상 오차' }), { target: { value: '180' } })
    expect(screen.getByText(/원본보다 6\.0dB 커져요/)).toBeInTheDocument()
    // 위상이 맞아도 역위상이 원본의 두 배를 넘으면 커진다. 0.2를 0.8로 지우면 0.6이 남아 9.5dB 커진다.
    fireEvent.change(screen.getByRole('slider', { name: '위상 오차' }), { target: { value: '0' } })
    fireEvent.change(screen.getByRole('slider', { name: '원본 진폭' }), { target: { value: '0.2' } })
    expect(screen.getByText(/원본보다 9\.5dB 커져요\. 위상이 어긋나거나 역위상이 너무 크면/)).toBeInTheDocument()
    expect(describeChange(0, 0, null)).toContain('원본 소리가 없어')
  })

  it('화면을 내리면 조금씩 분해하고, 직접 고른 뒤에는 스크롤이 바꾸지 않는다', async () => {
    renderPage()
    await screen.findByRole('button', { name: '분해' })
    const rect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ top: -500, height: 1000 } as DOMRect)
    const scrolled = async () => {
      await act(async () => {
        window.dispatchEvent(new Event('scroll'))
        await new Promise((resolve) => requestAnimationFrame(resolve))
      })
    }
    await scrolled()
    expect(viewer.setView).toHaveBeenLastCalledWith('exploded', expect.closeTo((0.5 - 0.1) / 0.7))

    fireEvent.click(screen.getByRole('button', { name: '외형' }))
    viewer.setView.mockClear()
    rect.mockReturnValue({ top: -700, height: 1000 } as DOMRect)
    await scrolled()
    expect(viewer.setView).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '스크롤 분해 다시 켜기' }))
    expect(viewer.setView).toHaveBeenLastCalledWith('exploded', expect.closeTo((0.7 - 0.1) / 0.7))
    rect.mockRestore()
  })

  it('보는 방식과 부품을 고르면 3D에 전하고, 화면을 떠나면 3D를 해제한다', async () => {
    const { view } = renderPage()
    fireEvent.click(await screen.findByRole('button', { name: '단면' }))
    expect(viewer.setView).toHaveBeenLastCalledWith('section')
    fireEvent.change(screen.getByRole('combobox', { name: '부품' }), { target: { value: 'battery' } })
    expect(viewer.select).toHaveBeenLastCalledWith('battery')
    // 3D 없이도 읽을 수 있게 부품 설명 목록이 함께 있다.
    expect(screen.getByText('두 전지로 전원을 공급한다.')).toBeInTheDocument()
    view.unmount()
    expect(viewer.dispose).toHaveBeenCalledTimes(1)
  })

  it('움직임 줄이기에서는 스크롤로 분해하지 않고 직접 고른 보기만 연다', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: '분해' }))
    expect(viewer.setView).toHaveBeenCalledWith('exploded')
    expect(screen.queryByRole('button', { name: '스크롤 분해 다시 켜기' })).not.toBeInTheDocument()
  })

  it('3D를 불러오지 못해도 부품 설명과 파형을 볼 수 있다', async () => {
    vi.stubGlobal('ResizeObserver', undefined)
    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent('부품 설명')
    expect(screen.getByText('두 전지로 전원을 공급한다.')).toBeVisible()
    expect(screen.getByRole('img', { name: '원본 파형, 합성 예시' })).toBeVisible()
  })
})

describe('회원 영역의 권한', () => {
  it('비로그인: 주소로 입실과 대여를 지정해도 마이크와 연속 재생은 열리지 않는다', () => {
    const { mic } = renderPage()
    const area = within(memberArea())
    expect(area.queryByRole('button', { name: '마이크 연결' })).not.toBeInTheDocument()
    expect(area.getByText(/로그인하고 입실한 뒤/)).toBeInTheDocument()
    expect(area.getByRole('link', { name: '좌석 예약하기' })).toHaveAttribute('href', '/booking')
    expect(area.queryByRole('button', { name: '재생' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '10초 미리듣기' })).toBeInTheDocument()
    expect(mic.requests).toHaveLength(0)
  })

  it('스피커 미대여: 추가 신청 버튼을 보이고 미리듣기만 된다', async () => {
    const { services } = await checkedInMember(false)
    renderPage(services)
    expect(await screen.findByRole('link', { name: '스피커 추가 신청' })).toHaveAttribute(
      'href',
      '/my-seat?panel=speaker&next=/experience',
    )
    expect(screen.queryByRole('button', { name: '마이크 연결' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '재생' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '10초 미리듣기' })).toBeInTheDocument()
  })

  it('입실 중: 마이크와 이어 듣기가 열리고, 화면을 떠나면 둘 다 멈춘다', async () => {
    const { services } = await checkedInMember()
    const first = renderPage(services)
    fireEvent.click(await screen.findByRole('button', { name: '마이크 연결' }))
    await screen.findByRole('button', { name: '측정 중지' })
    expect(first.mic.liveTracks()).toBe(1)
    first.view.unmount()
    expect(first.mic.liveTracks()).toBe(0)
    expect(services.audio.current()).toBeNull()

    const second = renderPage(services)
    fireEvent.click(await screen.findByRole('button', { name: '재생' }))
    expect(second.audio.activeGraphs()).toBe(1)
    second.view.unmount()
    expect(second.audio.activeGraphs()).toBe(0)
    expect(services.audio.current()).toBeNull()
  })

  it('외출 중: 소리를 멈추고 복귀 버튼을 보인다', async () => {
    const { services } = await checkedInMember()
    const { audio } = renderPage(services)
    fireEvent.click(await screen.findByRole('button', { name: '재생' }))
    await act(async () => {
      await services.sessions.startOuting({ requestId: 'exp-out' })
    })
    expect(audio.activeGraphs()).toBe(0)
    expect(screen.getByRole('link', { name: '내 좌석에서 복귀하기' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '마이크 연결' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '10초 미리듣기' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '재생' })).not.toBeInTheDocument()
    await act(async () => {
      await services.sessions.endOuting({ requestId: 'exp-return' })
    })
    expect(await screen.findByRole('button', { name: '재생' })).toBeEnabled()
    expect(audio.activeGraphs()).toBe(0)
  })

  it('만료: 예약 버튼을 보이고 마이크와 연속 재생이 닫힌다', async () => {
    const { services, clock } = await checkedInMember()
    clock.set(END)
    renderPage(services)
    expect(await screen.findByRole('link', { name: '좌석 예약하기' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '마이크 연결' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '재생' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '10초 미리듣기' })).toBeEnabled()
  })
})

describe('측정 동의와 자원 해제', () => {
  it('마이크 사용 중 두 재생을 막고, 동의한 뒤에만 측정 요약을 저장한다', async () => {
    const { services } = await checkedInMember()
    const save = vi.spyOn(services.measurements, 'save')
    const { mic, audio } = renderPage(services)
    const area = within(memberArea())
    fireEvent.click(await area.findByRole('button', { name: '마이크 연결' }))
    await area.findByRole('button', { name: '측정 중지' })
    expect(screen.getByRole('button', { name: '10초 미리듣기' })).toBeDisabled()
    fireEvent.click(area.getByRole('button', { name: '재생' }))
    expect(audio.contexts).toHaveLength(0)

    // 가짜 마이크에 1초 분량을 넣는다. 실제 장치나 계정은 쓰지 않는다.
    act(() => mic.emit(sine({ hz: 500, amplitude: 0.5, seconds: 1, rate: 8000 })))
    expect(await area.findByRole('img', { name: '입력 파형' })).toBeVisible()
    expect(area.getByText(/실제 입력/)).toBeVisible()
    fireEvent.click(area.getByRole('button', { name: '측정 중지' }))
    fireEvent.change(area.getByRole('combobox'), { target: { value: '노트북 내장 마이크' } })
    const submit = area.getByRole('button', { name: '요약 저장' })
    fireEvent.click(submit)
    expect(save).not.toHaveBeenCalled()
    fireEvent.click(area.getByRole('checkbox', { name: '측정 요약 저장에 동의해요' }))
    fireEvent.click(submit)
    await area.findByText('측정 요약을 저장했어요.')
    expect(save).toHaveBeenCalledOnce()
    const { summary } = save.mock.calls[0][0]
    expect(summary).toMatchObject({ durationMs: 1000, seatId: 'F16', source: 'measured' })
    expect(summary).not.toHaveProperty('waveform')
    expect(summary).not.toHaveProperty('samples')
    expect(area.getByRole('link', { name: '다시 측정하기' })).toHaveAttribute('href', '#measure')
    expect(area.getByRole('link', { name: '좌석 추천 보기' })).toHaveAttribute('href', '/noise-map')
  })

  it('이용 상태를 다시 읽지 못하면 이전에 허용했던 기능도 닫는다', async () => {
    const { services } = await checkedInMember()
    const { audio } = renderPage(services)
    fireEvent.click(await screen.findByRole('button', { name: '재생' }))
    vi.spyOn(services.sessions, 'getCurrent').mockResolvedValueOnce(fail('offline', '연결 끊김'))
    fireEvent.focus(window)
    const retry = await screen.findByRole('button', { name: '다시 확인하기' })
    expect(audio.activeGraphs()).toBe(0)
    expect(screen.queryByRole('button', { name: '마이크 연결' })).toBeNull()
    expect(screen.queryByRole('button', { name: '재생' })).toBeNull()
    expect(screen.getByRole('button', { name: '10초 미리듣기' })).toBeEnabled()
    fireEvent.click(retry)
    expect(await screen.findByRole('button', { name: '재생' })).toBeEnabled()
    expect(audio.activeGraphs()).toBe(0)
  })

  it('화면을 떠나면 미리듣기와 허용 대기 중이던 마이크도 정리한다', async () => {
    const { services } = await checkedInMember()
    const { mic, audio } = renderPage(services)
    const connect = await screen.findByRole('button', { name: '마이크 연결' })
    fireEvent.click(screen.getByRole('button', { name: '10초 미리듣기' }))
    fireEvent.click(connect)
    expect(mic.requests).toHaveLength(0)
    fireEvent(window, new Event('pagehide'))
    expect(audio.activeGraphs()).toBe(0)
    const grant = mic.holdPermission()
    fireEvent.click(connect)
    expect(mic.requests).toHaveLength(1)
    fireEvent(window, new Event('pagehide'))
    await act(async () => grant())
    expect(mic.liveTracks()).toBe(0)
    expect(mic.contexts[0].closed).toBe(true)
    expect(services.audio.current()).toBeNull()
  })
})

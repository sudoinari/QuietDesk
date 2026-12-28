import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ServicesProvider } from '@/app/services'
import { createDemoServices } from '@/data/createServices'
import { prepareField, sampleField, sampleGrid, seatSources } from '@/domain/acoustics'
import { seatLayout } from '@/domain/seats'
import { calculate, type Experiment, type Request } from './experiment'
import ResearchSpacePage from './index'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('화면의 목표·이웃 RMS, 감소량, 격자 비율, 지연 실험을 계산 모듈과 대조한다', () => {
  // 입력을 모으는 타이머를 직접 실행해 다른 테스트의 부하와 관계없이 결과를 확인한다.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const flushCalculation = () => act(() => { vi.runOnlyPendingTimers() })
  // 2D 캔버스가 없어도 숫자와 표를 확인할 수 있어야 한다.
  vi.stubGlobal('CanvasRenderingContext2D', undefined)
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
  const requests: Request[] = []
  vi.stubGlobal('Worker', class {
    onmessage!: (event: { data: Experiment }) => void
    postMessage(data: Request) {
      requests.push(data)
      this.onmessage({ data: calculate(data) })
    }
    terminate() {}
  })
  render(<ServicesProvider services={createDemoServices()}><ResearchSpacePage /></ServicesProvider>)
  expect(screen.getByText('음파를 계산하고 있습니다.')).toBeInTheDocument()
  flushCalculation()
  expect(screen.queryByText('음파를 계산하고 있습니다.')).not.toBeInTheDocument()
  const map = within(screen.getByLabelText('공간 지도'))
  expect(map.getByText('음원 3개')).toBeInTheDocument()
  const sources = seatSources({ mode: 'representative', seatIds: ['A05', 'C03', 'F08'] }, 42)
  const field = prepareField(sources.map(s => ({ ...s, frequencyHz: 250 })), {
    target: seatLayout('B02').ears.center, speaker: seatLayout('B02').speaker.position, maxAmplitude: 0.18,
  })
  for (const id of ['B02', 'B03'] as const) {
    const { before, after, reductionDb } = sampleField(field, seatLayout(id).ears.center)
    const summary = screen.getByText(new RegExp(id + ' · 감소량')).parentElement
    expect(summary).toHaveTextContent('RMS ' + before.rms.toFixed(3) + ' → ' + after.rms.toFixed(3))
    expect(summary).toHaveTextContent((id === 'B02' ? '+' : '') + reductionDb!.toFixed(2) + ' dB')
  }
  const grid = sampleGrid(field)
  expect(map.getByText('3 dB 이상 감소')).toHaveTextContent((grid.reducedRatio * 100).toFixed(1) + '%')
  expect(map.getByText('3 dB 이상 증가')).toHaveTextContent((grid.increasedRatio * 100).toFixed(1) + '%')
  expect(map.getByText('격자 간격 (m)')).toHaveTextContent(grid.stepX.toFixed(3) + ' × ' + grid.stepZ.toFixed(3))
  fireEvent.change(screen.getByLabelText('지연'), { target: { value: '2' } })
  expect(screen.getByText('-6.02 dB')).toBeInTheDocument()
  // 연속 조작은 마지막 조건만 계산한다. 50석 격자를 두 번 계산하지 않는다.
  const controls = within(screen.getByLabelText('실험 조건'))
  fireEvent.click(controls.getByText('50석 전체'))
  fireEvent.change(controls.getByLabelText('스피커 진폭 상한'), { target: { value: '0' } })
  flushCalculation()
  expect(requests).toHaveLength(2)
  expect(map.getByText('음원 50개')).toBeInTheDocument()
  expect(screen.getAllByText('0.00 dB')).toHaveLength(2)
  expect(getContext).not.toHaveBeenCalled()
})

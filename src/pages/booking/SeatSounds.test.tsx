import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import { ServicesProvider } from '@/app/services'
import { createDemoServices } from '@/data/createServices'
import { SeatSounds } from './SeatSounds'

it('재생 중에 스피커를 켜면 소리별 gain을 낮추고 끄면 원래 크기로 돌린다', () => {
  const targets: number[] = []
  const output = { connect: () => output }
  vi.stubGlobal('AudioContext', class {
    sampleRate = 4000
    currentTime = 0
    createBuffer = () => ({ copyToChannel: () => {} })
    createBufferSource = () => ({ ...output, start: () => {} })
    createGain = () => ({ ...output, gain: { setTargetAtTime: (value: number) => targets.push(value) } })
    createStereoPanner = () => ({ ...output, pan: { value: 0 } })
    close = async () => {}
  })

  function Harness() {
    const [speaker, setSpeaker] = useState(false)
    return <SeatSounds seat="A01" speaker={speaker} onSpeaker={setSpeaker} />
  }

  function expectLevels(levels: number[]) {
    expect(targets).toHaveLength(levels.length)
    levels.forEach((level, index) => expect(targets[index]).toBeCloseTo(level, 6))
    targets.length = 0
  }

  try {
    render(<ServicesProvider services={createDemoServices()}><Harness /></ServicesProvider>)
    fireEvent.click(screen.getByRole('button', { name: '소리 들어 보기' }))
    const speaker = screen.getByRole('switch')
    const off = [0.175, 0.105, 0.1225, 0.245]

    expectLevels(off)
    fireEvent.click(speaker)
    expectLevels([0.00875, 0.0126, 0.01225, 0.0735])
    fireEvent.click(speaker)
    expectLevels(off)
  } finally {
    vi.unstubAllGlobals()
  }
})

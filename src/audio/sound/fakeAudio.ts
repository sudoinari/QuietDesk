// 테스트 전용 가짜 오디오 장치. 소리를 내지 않고 어떤 노드가 연결돼 있는지만 기록한다.

export interface FakeSource {
  connected: boolean
  loop: boolean
  /** 마지막으로 예약한 정지 시각(초). 바로 멈추면 0. */
  stopAt: number | null
}

export interface FakeContext {
  closed: boolean
}

export function createFakeAudio(sampleRate = 4000) {
  const contexts: FakeContext[] = []
  const sources: FakeSource[] = []
  const levels: number[] = [] // 마지막 값이 가장 최근 목표 음량

  function create(): AudioContext {
    const context = {
      closed: false,
      currentTime: 0,
      sampleRate,
      destination: {},
      resume: async () => {},
      close: async () => {
        context.closed = true
      },
      createBuffer: () => ({ copyToChannel: () => {} }),
      createGain: () => ({
        gain: {
          value: 0,
          setValueAtTime: () => {},
          linearRampToValueAtTime: (value: number) => levels.push(value),
          cancelScheduledValues: () => {},
        },
        connect: () => {},
        disconnect: () => {},
      }),
      createBufferSource: () => {
        const source = {
          connected: false,
          loop: false,
          stopAt: null as number | null,
          buffer: null,
          connect: () => {
            source.connected = true
          },
          disconnect: () => {
            source.connected = false
          },
          start: () => {},
          stop: (when = 0) => {
            source.stopAt = when
          },
        }
        sources.push(source)
        return source
      },
    }
    contexts.push(context)
    return context as unknown as AudioContext
  }

  return {
    create,
    contexts,
    sources,
    /** 지금 연결돼 있는 소리 그래프 수. */
    activeGraphs: () => sources.filter((source) => source.connected).length,
    level: () => levels.at(-1),
  }
}

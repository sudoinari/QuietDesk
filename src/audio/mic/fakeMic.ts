// 테스트 전용 가짜 마이크. 실제 장치를 켜지 않고 트랙과 노드의 상태만 기록한다.
import type { MicEnvironment } from './environment'

export interface FakeTrack {
  stopped: boolean
  onended: (() => void) | null
}

export function createFakeMic(
  options: { sampleRate?: number; settings?: Record<string, unknown> } = {},
) {
  const sampleRate = options.sampleRate ?? 8000
  const settings = options.settings ?? { autoGainControl: false, echoCancellation: false, noiseSuppression: false }
  const tracks: FakeTrack[] = []
  const contexts: { closed: boolean }[] = []
  const sources: { target: unknown }[] = []
  const collectors: { connected: boolean; port: { onmessage: ((event: { data: Float32Array }) => void) | null } }[] = []
  const requests: MediaStreamConstraints[] = []
  let rejection: string | null = null
  let gate: Promise<void> | null = null

  const environment = (): MicEnvironment => ({
    async getUserMedia(constraints) {
      requests.push(constraints)
      await gate
      if (rejection) throw Object.assign(new Error(rejection), { name: rejection })
      const track = {
        stopped: false,
        onended: null as (() => void) | null,
        stop() {
          track.stopped = true
        },
        getSettings: () => settings,
      }
      tracks.push(track)
      return { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream
    },
    createContext() {
      const context = {
        closed: false,
        sampleRate,
        resume: async () => {},
        close: async () => {
          context.closed = true
        },
        createMediaStreamSource: () => {
          const source = {
            target: null as unknown,
            connect: (target: unknown) => {
              source.target = target
            },
            disconnect: () => {
              source.target = null
            },
          }
          sources.push(source)
          return source
        },
      }
      contexts.push(context)
      return context as unknown as AudioContext
    },
    loadCollector: async () => {},
    createCollector() {
      const collector = {
        connected: true,
        port: { onmessage: null },
        disconnect: () => {
          collector.connected = false
        },
      }
      collectors.push(collector)
      return collector as unknown as AudioWorkletNode
    },
  })

  return {
    environment,
    tracks,
    contexts,
    sources,
    collectors,
    requests,
    /** 지금 켜져 있는 마이크 트랙 수 */
    liveTracks: () => tracks.filter((track) => !track.stopped).length,
    /** 마이크에서 조각이 들어온 것처럼 넘긴다. */
    emit(samples: Float32Array) {
      collectors.at(-1)?.port.onmessage?.({ data: samples })
    },
    /** 다음 요청을 이 이름의 오류로 거절한다. */
    reject(name: string) {
      rejection = name
    },
    /** 허용 창이 떠 있는 상태를 만든다. 돌려준 함수를 부르면 허용한다. */
    holdPermission() {
      let grant = () => {}
      gate = new Promise((resolve) => {
        grant = resolve
      })
      return grant
    },
  }
}

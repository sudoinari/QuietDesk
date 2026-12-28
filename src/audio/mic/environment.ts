// 브라우저의 마이크 기능을 한곳에 모은다. 테스트에서는 이 자리에 가짜 장치를 넣는다.

/** 자동 이득, 반향 제거, 소음 억제를 끄도록 요청한다. 실제로 꺼졌는지는 켠 뒤에 다시 확인한다. */
export const MIC_CONSTRAINTS: MediaStreamConstraints = {
  audio: { autoGainControl: false, echoCancellation: false, noiseSuppression: false, channelCount: 1 },
  video: false,
}

export const COLLECTOR_NAME = 'quietdesk-mic-collector'
/** 한 번에 화면 쪽으로 넘기는 샘플 수. 48000Hz면 약 43ms다. */
export const CHUNK_SIZE = 2048

// 소리 처리 전용 스레드에서 도는 코드. 128개씩 들어오는 샘플을 고정 크기 버퍼에 모아
// 버퍼가 차면 복사본을 넘기고 처음부터 다시 채운다. 화면이 느려져도 수집은 이어진다.
export const COLLECTOR_SOURCE = `
class MicCollector extends AudioWorkletProcessor {
  constructor() {
    super()
    this.chunk = new Float32Array(${CHUNK_SIZE})
    this.fill = 0
  }
  process(inputs) {
    const channel = inputs[0] && inputs[0][0]
    if (channel) {
      for (let i = 0; i < channel.length; i += 1) {
        this.chunk[this.fill] = channel[i]
        this.fill += 1
        if (this.fill === this.chunk.length) {
          this.port.postMessage(this.chunk)
          this.fill = 0
        }
      }
    }
    return true
  }
}
registerProcessor('${COLLECTOR_NAME}', MicCollector)
`

export interface MicEnvironment {
  getUserMedia(constraints: MediaStreamConstraints): Promise<MediaStream>
  createContext(): AudioContext
  /** 수집 코드를 소리 처리 스레드에 올린다. */
  loadCollector(context: AudioContext): Promise<void>
  createCollector(context: AudioContext): AudioWorkletNode
}

/** 지원하지 않는 브라우저이거나 보안 연결(https)이 아니면 null. */
export function browserMicEnvironment(): MicEnvironment | null {
  const devices = typeof navigator === 'undefined' ? undefined : navigator.mediaDevices
  if (!devices?.getUserMedia || typeof AudioContext === 'undefined' || typeof AudioWorkletNode === 'undefined') {
    return null
  }
  return {
    getUserMedia: (constraints) => devices.getUserMedia(constraints),
    createContext: () => new AudioContext(),
    async loadCollector(context) {
      const url = URL.createObjectURL(new Blob([COLLECTOR_SOURCE], { type: 'text/javascript' }))
      try {
        await context.audioWorklet.addModule(url)
      } finally {
        URL.revokeObjectURL(url)
      }
    },
    // 출력이 없는 노드라서 마이크 소리가 스피커로 나갈 길이 없다.
    createCollector: (context) =>
      new AudioWorkletNode(context, COLLECTOR_NAME, {
        numberOfInputs: 1,
        numberOfOutputs: 0,
        channelCount: 1,
        channelCountMode: 'explicit',
      }),
  }
}

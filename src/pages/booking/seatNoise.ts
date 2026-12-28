// 자습실에서 자주 들리는 소리를 브라우저가 직접 만든다. 녹음 파일은 쓰지 않는다.
// remain은 스피커를 켰을 때 남는 크기의 비율(예시 값)이다.
// 상쇄는 낮고 일정한 소리에 잘 듣고, 갑자기 나는 짧은 소리에는 거의 듣지 않는다.
export const NOISES = [
  { id: 'hum', name: '냉난방기 소리', where: '천장', pan: 0, level: 0.5, remain: 0.05 },
  { id: 'chatter', name: '수군대는 소리', where: '오른쪽 뒤', pan: 0.8, level: 0.3, remain: 0.12 },
  { id: 'leg', name: '다리 떠는 소리', where: '오른쪽 옆', pan: 0.55, level: 0.35, remain: 0.1 },
  { id: 'pen', name: '펜 돌리는 소리', where: '왼쪽 옆', pan: -0.75, level: 0.7, remain: 0.3 },
] as const
export type NoiseId = (typeof NOISES)[number]['id']

const SECONDS = 4

function render(id: NoiseId, rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(rate * SECONDS)
  let seed = 7
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
  let low = 0
  let band = 0
  for (let i = 0; i < out.length; i += 1) {
    const t = i / rate
    const noise = random()
    if (id === 'hum') {
      low = low * 0.98 + noise * 0.02
      out[i] = low * 2.2 + 0.12 * Math.sin(2 * Math.PI * 100 * t) + 0.05 * Math.sin(2 * Math.PI * 200 * t)
    } else if (id === 'chatter') {
      // 말소리처럼 가운데 높이만 남기고 음절 박자로 크기를 바꾼다.
      low += (noise - low) * 0.12
      band += (low - band) * 0.02
      const syllable = Math.max(0, Math.sin(2 * Math.PI * 3.5 * t) * Math.sin(2 * Math.PI * 0.75 * t + 1))
      out[i] = (low - band) * 2.4 * syllable
    } else if (id === 'leg') {
      const beat = t % 0.2
      out[i] = (Math.sin(2 * Math.PI * 70 * beat) + 0.3 * noise) * Math.exp(-beat * 40) * (t % 4 < 3 ? 0.7 : 0)
    } else {
      // 딸깍거리다가 가끔 책상에 떨어뜨린다.
      const tick = t % 0.55
      const drop = t > 2.6 ? t - 2.6 : 9
      out[i] = noise * Math.exp(-tick * 260) * 0.8
        + Math.sin(2 * Math.PI * 1900 * drop) * Math.exp(-(drop % 0.13) * 70) * (drop < 0.4 ? 0.6 : 0)
    }
  }
  return out
}

/** 네 가지 소리를 동시에 반복 재생한다. setLevels로 소리별 크기를 바꾸고 close로 끝낸다. */
export function playNoises(context: AudioContext, master: number) {
  const gains = new Map<NoiseId, GainNode>()
  for (const noise of NOISES) {
    const data = render(noise.id, context.sampleRate)
    const buffer = context.createBuffer(1, data.length, context.sampleRate)
    buffer.copyToChannel(data, 0)
    const source = context.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const gain = context.createGain()
    gain.gain.value = 0
    const pan = context.createStereoPanner()
    pan.pan.value = noise.pan
    source.connect(gain).connect(pan).connect(context.destination)
    source.start()
    gains.set(noise.id, gain)
  }
  return {
    setLevels(speaker: boolean, off: ReadonlySet<NoiseId>) {
      for (const noise of NOISES) {
        const target = off.has(noise.id) ? 0 : noise.level * master * (speaker ? noise.remain : 1)
        gains.get(noise.id)!.gain.setTargetAtTime(target, context.currentTime, 0.12)
      }
    },
    close: () => void context.close(),
  }
}

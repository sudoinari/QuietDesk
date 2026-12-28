import type { Clock, UtcMs } from '@/contracts'

export interface ServerClock extends Clock {
  /** 서버 시각과 그 응답을 받은 무렵의 기기 시각으로 차이를 다시 계산한다. */
  adjust(serverNow: UtcMs, deviceNow: UtcMs): void
}

/** 통신에 걸린 시간 때문에 생기는 작은 차이로 시계가 흔들리지 않게 하는 기준 */
const IGNORED_DIFFERENCE_MS = 1_000

/**
 * 서버에 맞춘 시계. 예약과 만료는 서버 시각으로 판단하므로,
 * 기기 시계가 틀려도 화면의 남은 시간이 서버와 같아야 한다.
 */
export function createServerClock(device: Clock): ServerClock {
  let offset = 0
  return {
    now: () => device.now() + offset,
    adjust(serverNow, deviceNow) {
      const next = Math.round(serverNow - deviceNow)
      if (Math.abs(next - offset) > IGNORED_DIFFERENCE_MS) offset = next
    },
  }
}

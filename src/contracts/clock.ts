import type { UtcMs } from './common'

/** 현재 시각을 알려 주는 시계. 코드가 시각을 직접 읽지 않고 이 시계를 받아서 쓴다. */
export interface Clock {
  now(): UtcMs
}

/** 실제 화면에서 쓰는 시계. */
export const systemClock: Clock = { now: () => Date.now() }

/** 테스트에서 쓰는 시계. 원하는 시각으로 옮길 수 있다. */
export interface ManualClock extends Clock {
  set(at: UtcMs): void
  advance(ms: number): void
}

export function createManualClock(startAt: UtcMs): ManualClock {
  let current = startAt
  return {
    now: () => current,
    set: (at) => {
      current = at
    },
    advance: (ms) => {
      current += ms
    },
  }
}

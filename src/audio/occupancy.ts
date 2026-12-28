import type { AudioLease, AudioOccupancy, AudioStopReason, AudioUse } from '@/contracts'

interface Holder {
  readonly use: AudioUse
  readonly onStop: (reason: AudioStopReason) => void
}

/** 마이크와 소리 재생 가운데 한 번에 하나만 허용하는 관리자를 만든다. */
export function createAudioOccupancy(): AudioOccupancy {
  let holder: Holder | null = null
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((listener) => listener())

  return {
    current: () => holder?.use ?? null,

    acquire(use, onStop) {
      if (holder) return { ok: false, heldBy: holder.use }

      const mine: Holder = { use, onStop }
      holder = mine
      const lease: AudioLease = {
        use,
        isActive: () => holder === mine,
        release() {
          // 이미 다른 사람이 쓰고 있으면 그 표를 건드리지 않는다.
          if (holder !== mine) return
          holder = null
          notify()
        },
      }
      notify()
      return { ok: true, lease }
    },

    stopAll(reason) {
      if (!holder) return
      const stopped = holder
      // 먼저 비워서, 정리 중 오류가 나도 점유가 남지 않게 한다.
      holder = null
      try {
        stopped.onStop(reason)
      } finally {
        notify()
      }
    },

    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

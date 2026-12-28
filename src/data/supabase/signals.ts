import type { AudioStopReason, ChangeEvent, MemberId } from '@/contracts'

// 같은 알림이 두 번 오거나 순서가 바뀌어 와도 한 번만 처리하게 하는 부분.
//
// DB는 회원의 자료가 바뀔 때마다 변경 번호(revision)를 1씩 올린다.
// 마이크와 소리를 멈춰야 했던 마지막 번호(stop_revision)도 함께 준다.
// 그래서 중간 알림을 놓쳐도 마지막 알림 하나만 받으면 멈춰야 하는지 알 수 있다.

interface MemberSignal {
  readonly memberId: MemberId
  readonly revision: number
  readonly stopRevision: number
  readonly stopReason: AudioStopReason | null
}

const STOP_REASONS: readonly AudioStopReason[] = ['outing', 'checkout', 'expired', 'seat-moved', 'signed-out']

/** DB의 member_signals 한 줄을 읽는다. 모양이 다르면 null. */
function parseSignal(raw: unknown): MemberSignal | null {
  if (typeof raw !== 'object' || raw === null) return null
  const row = raw as Record<string, unknown>
  const revision = Number(row.revision)
  const stopRevision = Number(row.stop_revision)
  if (typeof row.member_id !== 'string' || !Number.isInteger(revision) || !Number.isInteger(stopRevision)) return null
  return {
    memberId: row.member_id,
    revision,
    stopRevision,
    stopReason: STOP_REASONS.find((reason) => reason === row.stop_reason) ?? null,
  }
}

export interface SignalTracker {
  /** 지켜볼 회원을 바꾸고 번호를 처음부터 센다. */
  follow(memberId: MemberId | null): void
  /** 새 소식이면 화면에 알릴 내용을, 이미 처리했거나 남의 것이면 null을 돌려준다. */
  accept(raw: unknown): ChangeEvent | null
}

export function createSignalTracker(): SignalTracker {
  let memberId: MemberId | null = null
  let lastRevision = 0
  return {
    follow(next) {
      memberId = next
      lastRevision = 0
    },
    accept(raw) {
      const signal = parseSignal(raw)
      if (!signal || signal.memberId !== memberId || signal.revision <= lastRevision) return null
      const audioStop = signal.stopRevision > lastRevision ? signal.stopReason : null
      lastRevision = signal.revision
      return { audioStop }
    },
  }
}

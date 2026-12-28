import {
  fail,
  type AudioStopReason,
  type ChangeEvent,
  type Clock,
  type Member,
  type RequestId,
  type Result,
  type Unsubscribe,
  type UtcMs,
} from '@/contracts'
import { settleExpired } from './rules'
import { STATE_VERSION, type DemoState } from './state'

/** 새로고침해도 데모를 이어 가려고 쓰는 저장 공간. 브라우저의 sessionStorage가 들어온다. */
export type StateStorage = Pick<Storage, 'getItem' | 'setItem'>

const STORAGE_KEY = 'quietdesk-demo-state'

export interface Transaction {
  /** 마음껏 바꿔도 되는 복사본. 요청이 실패하면 버려진다. */
  readonly draft: DemoState
  readonly now: UtcMs
  readonly member: Member
}

export interface MemoryStore {
  /** 만료를 먼저 정리한 최신 상태. */
  read(): DemoState
  currentMember(): Member | null
  /**
   * 상태를 바꾸는 요청 하나를 처리한다. run이 성공할 때만 바뀐 내용이 한꺼번에 반영된다.
   * requestId가 null이면 다시 보내도 새 요청으로 본다(일회용 코드 사용처럼 재전송도 거절해야 할 때).
   */
  transact<T>(
    operation: string,
    requestId: RequestId | null,
    run: (tx: Transaction) => Result<T>,
    audioStop?: AudioStopReason,
  ): Result<T>
  setSignedIn(memberId: string | null): void
  subscribe(listener: (event: ChangeEvent) => void): Unsubscribe
}

function loadState(storage: StateStorage | null): DemoState | null {
  try {
    const saved: unknown = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null')
    if (typeof saved !== 'object' || saved === null) return null
    // 같은 버전의 앱이 저장한 값만 믿는다.
    return (saved as DemoState).version === STATE_VERSION ? (saved as DemoState) : null
  } catch {
    return null
  }
}

export function createMemoryStore(options: {
  clock: Clock
  storage: StateStorage | null
  createInitialState: (now: UtcMs) => DemoState
}): MemoryStore {
  const { clock, storage, createInitialState } = options
  const listeners = new Set<(event: ChangeEvent) => void>()
  let state = loadState(storage) ?? createInitialState(clock.now())

  const currentMember = () => state.members.find((member) => member.id === state.signedInId) ?? null

  function commit(next: DemoState, audioStop: AudioStopReason | null) {
    state = next
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // 저장 공간이 막혀 있어도 이 화면 안에서는 계속 동작한다.
    }
    listeners.forEach((listener) => listener({ audioStop }))
  }

  /** 지금 로그인한 회원이 마이크와 소리를 쓸 근거(이용과 스피커)의 수. */
  function countMyRights(target: DemoState): number {
    const id = target.signedInId
    return (
      target.sessions.filter((item) => item.memberId === id && item.endedAt === null).length +
      target.speakers.filter((item) => item.memberId === id && item.status === 'active').length
    )
  }

  function read(): DemoState {
    const settled = settleExpired(state, clock.now())
    if (settled !== state) {
      const lostRight = countMyRights(settled) < countMyRights(state)
      commit(settled, lostRight ? 'expired' : null)
    }
    return state
  }

  return {
    read,
    currentMember,

    transact<T>(
      operation: string,
      requestId: RequestId | null,
      run: (tx: Transaction) => Result<T>,
      audioStop?: AudioStopReason,
    ): Result<T> {
      const latest = read()
      const member = currentMember()
      if (!member) return fail('not-signed-in', '로그인이 필요해요.')
      if (requestId === '') return fail('invalid-input', '요청 번호가 비어 있어요.')

      const key = requestId === null ? null : `${member.id}:${operation}:${requestId}`
      if (key !== null && Object.hasOwn(latest.processed, key)) {
        return { ok: true, value: latest.processed[key] as T }
      }

      const draft: DemoState = { ...latest }
      const result = run({ draft, now: clock.now(), member })
      if (!result.ok) return result

      if (key !== null) draft.processed = { ...draft.processed, [key]: result.value }
      commit(draft, audioStop ?? null)
      return result
    },

    setSignedIn(memberId) {
      if (state.signedInId === memberId) return
      commit({ ...state, signedInId: memberId }, 'signed-out')
    },

    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

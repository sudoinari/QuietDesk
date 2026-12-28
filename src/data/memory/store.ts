import {
  MS_PER_DAY,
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

/** 데모를 저장하는 공간. 브라우저의 localStorage가 들어와 같은 브라우저의 모든 탭이 함께 쓴다. */
export interface StateStorage extends Pick<Storage, 'getItem' | 'setItem'> {
  /** 다른 탭이 이 이름의 값을 바꾸면 알려 준다. 없으면 이 탭 혼자 쓰는 것으로 본다. */
  watch?(key: string, listener: () => void): void
}

const STORAGE_KEY = 'quietdesk-demo-state'

/** 하루가 지나면 합성 예시의 이용이 모두 끝나 있으므로 데모를 새로 시작한다. */
const KEEP_MS = MS_PER_DAY

export interface Transaction {
  /** 마음껏 바꿔도 되는 복사본. 요청이 실패하면 버려진다. */
  readonly draft: DemoState
  readonly now: UtcMs
  readonly member: Member
}

export interface MemoryStore {
  /** 다른 탭의 변경과 만료를 먼저 반영한 최신 상태. */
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
  /** 구글 계정처럼 처음 온 회원을 더한다. */
  addMember(member: DemoState['members'][number]): void
  setSignedIn(memberId: string | null): void
  subscribe(listener: (event: ChangeEvent) => void): Unsubscribe
}

function parseState(raw: string | null): DemoState | null {
  try {
    const saved: unknown = JSON.parse(raw ?? 'null')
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

  function readRaw(): string | null {
    try {
      return storage?.getItem(STORAGE_KEY) ?? null
    } catch {
      return null
    }
  }

  /** 마지막으로 읽거나 쓴 저장값. 저장 공간의 값이 이와 다르면 다른 탭이 바꾼 것이다. */
  let lastRaw = readRaw()
  const saved = parseState(lastRaw)
  let state = saved && clock.now() - saved.createdAt < KEEP_MS ? saved : createInitialState(clock.now())

  const currentMember = () => state.members.find((member) => member.id === state.signedInId) ?? null

  function emit(audioStop: AudioStopReason | null) {
    listeners.forEach((listener) => listener({ audioStop }))
  }

  /** 다른 탭이 바꾼 내용을 가져온다. 그 사이 소리를 멈출 일이 있었으면 이 탭에도 알린다. */
  function catchUp() {
    const raw = readRaw()
    if (raw === null || raw === lastRaw) return
    lastRaw = raw
    const next = parseState(raw)
    if (!next) return
    const stopped = next.stops.count !== state.stops.count
    state = next
    emit(stopped ? (next.stops.reason ?? 'signed-out') : null)
  }

  function commit(next: DemoState, audioStop: AudioStopReason | null) {
    // 멈춘 횟수를 함께 저장해야 다른 탭이 중간 변경을 놓쳐도 멈출 수 있다.
    state = audioStop ? { ...next, stops: { count: next.stops.count + 1, reason: audioStop } } : next
    try {
      const raw = JSON.stringify(state)
      storage?.setItem(STORAGE_KEY, raw)
      if (storage) lastRaw = raw
    } catch {
      // 저장 공간이 막혀 있어도 이 화면 안에서는 계속 동작한다.
    }
    emit(audioStop)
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
    catchUp()
    const settled = settleExpired(state, clock.now())
    if (settled !== state) {
      const lostRight = countMyRights(settled) < countMyRights(state)
      commit(settled, lostRight ? 'expired' : null)
    }
    return state
  }

  storage?.watch?.(STORAGE_KEY, catchUp)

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

    addMember(member) {
      catchUp()
      commit({ ...state, members: [...state.members, member] }, null)
    },

    setSignedIn(memberId) {
      catchUp()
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

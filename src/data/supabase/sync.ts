import type { ChangeEvent, ConnectionState, MemberId, Result, SyncChannel } from '@/contracts'
import { createSignalTracker } from './signals'

// 다른 기기의 변경을 받아 화면에 "다시 읽으세요"라고 알린다.
// 알림의 내용으로 화면을 고치지 않고 항상 DB를 다시 읽으므로, 알림의 순서가 바뀌어도 화면은 최신 상태가 된다.

export interface LiveHandlers {
  /** 누군가의 좌석 상태가 바뀜 */
  onSeats(): void
  /** 내 변경 번호가 바뀜 */
  onSignal(raw: unknown): void
  onStatus(state: 'online' | 'offline'): void
}

/** 실시간 연결. 앱에서는 Supabase Realtime, 테스트에서는 가짜를 넣는다. */
export interface LivePort {
  /** 돌려받은 함수를 부르면 구독을 끊는다. */
  open(memberId: MemberId | null, handlers: LiveHandlers): () => void
}

/** 창으로 돌아오거나 네트워크가 살아나거나 끊긴 것을 알려 준다. */
export type WatchWake = (handlers: { onWake(): void; onOffline(): void }) => void

export interface SyncOptions {
  readonly live: LivePort
  /** 서버에서 내 최신 변경 번호를 읽는다. */
  readonly loadSignal: () => Promise<Result<unknown>>
  readonly watchWake: WatchWake
}

export interface ServerSync extends SyncChannel {
  /** 로그인한 회원에 맞춰 구독을 새로 연다. */
  setMember(memberId: MemberId | null): void
  /** 변경 번호를 받았을 때 부른다. 내 요청의 응답과 실시간 알림 가운데 먼저 온 것만 화면에 전해진다. */
  acceptSignal(raw: unknown): void
}

/** 여러 자리가 한꺼번에 바뀌면 이 시간 동안 모아 한 번만 알린다. */
const SEAT_EVENT_GATHER_MS = 200

export function createSync({ live, loadSignal, watchWake }: SyncOptions): ServerSync {
  const tracker = createSignalTracker()
  const connectionListeners = new Set<() => void>()
  const changeListeners = new Set<(event: ChangeEvent) => void>()
  let connection: ConnectionState = 'connecting'
  let memberId: MemberId | null | undefined // undefined: 로그인 상태를 아직 모름
  let closeLive: (() => void) | null = null
  let opened = 0
  let seatTimer: ReturnType<typeof setTimeout> | null = null
  let resyncing: Promise<void> | null = null
  let resyncAgain = false

  function setConnection(next: ConnectionState) {
    if (connection === next) return
    connection = next
    connectionListeners.forEach((listener) => listener())
  }

  function emit(event: ChangeEvent) {
    changeListeners.forEach((listener) => listener(event))
  }

  function acceptSignal(raw: unknown) {
    const event = tracker.accept(raw)
    if (event) emit(event)
  }

  function gatherSeatEvents() {
    seatTimer ??= setTimeout(() => {
      seatTimer = null
      emit({ audioStop: null })
    }, SEAT_EVENT_GATHER_MS)
  }

  /**
   * 끊긴 동안 놓친 변경을 따라잡는다. 한 번에 하나만 읽고,
   * 읽는 동안 또 부르면 끝난 뒤 한 번만 더 읽는다. 먼저 읽은 값에는 그 사이의 변경이 없을 수 있기 때문이다.
   */
  function resync() {
    if (resyncing) {
      resyncAgain = true
      return
    }
    resyncAgain = false
    const current = loadSignal().then((result) => {
      if (resyncing !== current) return // 읽는 동안 계정이 바뀌었다.
      resyncing = null
      // 내 자료가 그대로여도 다른 사람의 좌석이 바뀌었을 수 있어 항상 알린다.
      if (result.ok) emit(tracker.accept(result.value) ?? { audioStop: null })
      if (resyncAgain) resync()
    })
    resyncing = current
  }

  function connect() {
    if (memberId === undefined) return
    closeLive?.()
    opened += 1
    const mine = opened
    /** 이미 닫은 구독에서 늦게 온 소식은 무시한다. */
    const ifCurrent =
      <A extends unknown[]>(run: (...args: A) => void) =>
      (...args: A) => {
        if (mine === opened) run(...args)
      }
    setConnection('connecting')
    closeLive = live.open(memberId, {
      onSeats: ifCurrent(gatherSeatEvents),
      onSignal: ifCurrent(acceptSignal),
      onStatus: ifCurrent((state) => {
        setConnection(state)
        // 처음 연결과 재접속 모두 구독이 준비된 다음 다시 읽어야 그 사이의 변경을 놓치지 않는다.
        if (state === 'online') resync()
      }),
    })
  }

  watchWake({
    onWake() {
      if (memberId === undefined) return
      if (connection === 'offline') connect()
      resync()
    },
    onOffline: () => setConnection('offline'),
  })

  return {
    getConnection: () => connection,
    subscribeConnection(listener) {
      connectionListeners.add(listener)
      return () => {
        connectionListeners.delete(listener)
      }
    },
    subscribeChanges(listener) {
      changeListeners.add(listener)
      return () => {
        changeListeners.delete(listener)
      }
    },
    acceptSignal,
    setMember(next) {
      if (memberId === next) return
      const isFirst = memberId === undefined
      memberId = next
      tracker.follow(next)
      resyncing = null
      connect()
      // 계정이 바뀌면 앞 사람이 켜 둔 마이크와 소리를 멈춘다.
      if (!isFirst) emit({ audioStop: 'signed-out' })
    },
  }
}

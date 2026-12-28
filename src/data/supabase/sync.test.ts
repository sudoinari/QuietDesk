import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fail, ok, type ChangeEvent, type MemberId, type Result } from '@/contracts'
import { createSync, type LiveHandlers } from './sync'

// 가짜 실시간 연결로 순서와 중복만 확인한다. 실제 Supabase Realtime은 원격 적용 전이라 미확인이다.

const signal = (revision: number, stopRevision = 0, stopReason: string | null = null, memberId = 'm1') => ({
  member_id: memberId,
  revision,
  stop_revision: stopRevision,
  stop_reason: stopReason,
})

function setup() {
  const opened: { memberId: MemberId | null; handlers: LiveHandlers; closed: boolean }[] = []
  let wake = { onWake() {}, onOffline() {} }
  const loadSignal = vi.fn(async (): Promise<Result<unknown>> => ok(null))
  const sync = createSync({
    live: {
      open(memberId, handlers) {
        const entry = { memberId, handlers, closed: false }
        opened.push(entry)
        return () => {
          entry.closed = true
        }
      },
    },
    loadSignal,
    watchWake: (handlers) => {
      wake = handlers
    },
  })
  const events: ChangeEvent[] = []
  sync.subscribeChanges((event) => events.push(event))
  return { sync, opened, events, loadSignal, wake: () => wake.onWake(), goOffline: () => wake.onOffline() }
}

const settle = () => vi.advanceTimersByTimeAsync(0)

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('실시간 동기화', () => {
  it('연결되면 online이 되고 최신 상태를 다시 읽게 한다', async () => {
    const { sync, opened, events, loadSignal } = setup()
    expect(sync.getConnection()).toBe('connecting')
    sync.setMember(null)
    expect(opened).toHaveLength(1)
    opened[0].handlers.onStatus('online')
    await settle()
    expect(sync.getConnection()).toBe('online')
    expect(loadSignal).toHaveBeenCalledTimes(1)
    expect(events).toEqual([{ audioStop: null }])
  })

  it('같은 알림이 두 번 오거나 예전 알림이 늦게 와도 한 번만 전한다', () => {
    const { sync, opened, events } = setup()
    sync.setMember('m1')
    const { onSignal } = opened[0].handlers
    onSignal(signal(2, 2, 'outing'))
    onSignal(signal(2, 2, 'outing'))
    onSignal(signal(1))
    onSignal(signal(3, 2, 'outing')) // 복귀: 외출 때문에 다시 멈추지 않는다.
    expect(events).toEqual([{ audioStop: 'outing' }, { audioStop: null }])
  })

  it('내 요청의 응답과 그 실시간 알림을 한 번으로 센다', () => {
    const { sync, opened, events } = setup()
    sync.setMember('m1')
    sync.acceptSignal(signal(1, 1, 'checkout'))
    opened[0].handlers.onSignal(signal(1, 1, 'checkout'))
    expect(events).toEqual([{ audioStop: 'checkout' }])
  })

  it('중간 알림을 놓쳐도 마지막 알림으로 소리를 멈춘다', () => {
    const { sync, opened, events } = setup()
    sync.setMember('m1')
    opened[0].handlers.onSignal(signal(1))
    opened[0].handlers.onSignal(signal(5, 4, 'seat-moved'))
    expect(events).toEqual([{ audioStop: null }, { audioStop: 'seat-moved' }])
  })

  it('남의 알림과 모양이 이상한 알림은 무시한다', () => {
    const { sync, opened, events } = setup()
    sync.setMember('m1')
    for (const raw of [signal(9, 9, 'outing', 'm2'), null, 'text', {}, { member_id: 'm1', revision: 'x' }]) {
      opened[0].handlers.onSignal(raw)
    }
    expect(events).toEqual([])
  })

  it('좌석 여러 개가 한꺼번에 바뀌면 모아서 한 번 알린다', () => {
    const { sync, opened, events } = setup()
    sync.setMember(null)
    for (let i = 0; i < 20; i += 1) opened[0].handlers.onSeats()
    expect(events).toEqual([])
    vi.advanceTimersByTime(200)
    expect(events).toEqual([{ audioStop: null }])
  })

  it('끊겼다가 다시 연결되면 그 사이의 변경을 따라잡는다', async () => {
    const { sync, opened, events, loadSignal } = setup()
    const states: string[] = []
    sync.subscribeConnection(() => states.push(sync.getConnection()))
    sync.setMember('m1')
    opened[0].handlers.onStatus('online')
    await settle()
    opened[0].handlers.onStatus('offline')
    loadSignal.mockResolvedValueOnce(ok(signal(7, 6, 'expired')))
    opened[0].handlers.onStatus('online')
    await settle()
    expect(states).toEqual(['online', 'offline', 'online'])
    expect(events).toEqual([{ audioStop: null }, { audioStop: 'expired' }])
  })

  it('창으로 돌아오는 신호가 겹쳐도 읽기는 많아야 두 번이다', async () => {
    const { sync, opened, loadSignal, wake } = setup()
    sync.setMember(null)
    opened[0].handlers.onStatus('online')
    await settle()
    loadSignal.mockClear()
    wake()
    wake()
    wake()
    await settle()
    expect(loadSignal).toHaveBeenCalledTimes(2)
    expect(opened).toHaveLength(1)
  })

  it('네트워크가 끊기면 offline을 표시하고, 돌아오면 구독을 새로 연다', async () => {
    const { sync, opened, events, loadSignal, wake, goOffline } = setup()
    sync.setMember(null)
    opened[0].handlers.onStatus('online')
    await settle()
    events.length = 0
    goOffline()
    expect(sync.getConnection()).toBe('offline')
    loadSignal.mockResolvedValueOnce(fail('offline', '연결 끊김'))
    wake()
    await settle()
    expect(opened.map((entry) => entry.closed)).toEqual([true, false])
    expect(events).toEqual([]) // 못 읽었으면 최신이라고 알리지 않는다.
    opened[0].handlers.onStatus('online') // 이미 닫은 구독의 늦은 소식
    expect(sync.getConnection()).toBe('connecting')
  })

  it('계정이 바뀌면 소리를 멈추고, 앞 사람의 알림과 늦은 응답을 버린다', async () => {
    const { sync, opened, events, loadSignal } = setup()
    sync.setMember('m1')
    let answer: (result: Result<unknown>) => void = () => {}
    loadSignal.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    opened[0].handlers.onStatus('online')
    sync.setMember(null)
    expect(opened.map((entry) => [entry.memberId, entry.closed])).toEqual([['m1', true], [null, false]])
    answer(ok(signal(3, 3, 'outing')))
    opened[0].handlers.onSignal(signal(4, 4, 'outing'))
    await settle()
    expect(events).toEqual([{ audioStop: 'signed-out' }])
  })
})

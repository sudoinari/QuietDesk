import { describe, expect, it, vi } from 'vitest'
import { MS_PER_DAY, MS_PER_MINUTE, createManualClock, type AppServices, type AudioStopReason, type Result } from '@/contracts'
import { createDemoServices } from '@/data/createServices'
import { createSharedStorage } from '@/test/sharedStorage'

// 데모 모드에서 같은 브라우저의 탭 두 개가 같은 상태를 보고 함께 멈추는지 확인한다.

const START = Date.UTC(2026, 11, 28, 1, 0)
const END = START + 120 * MS_PER_MINUTE

function must<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error.message)
  return result.value
}

/** 두 탭을 열고 첫 탭에서 스피커와 함께 입실한다. */
async function twoTabs({ notify = true } = {}) {
  const clock = createManualClock(START)
  const storage = createSharedStorage()
  const first = createDemoServices({ clock, storage: storage.openTab() })
  const second = createDemoServices({ clock, storage: storage.openTab({ notify }) })
  must(await first.auth.signIn({ kind: 'demo', accountId: 'demo-sky' }))
  const booked = must(
    await first.reservations.confirm({
      requestId: 'book', seatId: 'A01', range: { startAt: START, endAt: END }, funding: { kind: 'mock-payment' },
      withSpeaker: true, expectedTotalWon: 4_500, payment: 'approve',
    }),
  )
  must(await first.sessions.checkIn({ requestId: 'in', reservationId: booked.id }))
  if (!notify) await second.sessions.getCurrent()

  const stops: (AudioStopReason | null)[] = []
  second.sync.subscribeChanges((event) => stops.push(event.audioStop))
  return { clock, storage, first, second, stops }
}

describe('두 탭', () => {
  it.each<[AudioStopReason, (first: AppServices, setNow: (at: number) => void) => Promise<unknown>]>([
    ['outing', (first) => first.sessions.startOuting({ requestId: 'x' })],
    ['seat-moved', (first) => first.sessions.move({ requestId: 'x', toSeatId: 'F01' })],
    ['checkout', (first) => first.sessions.checkOut({ requestId: 'x' })],
    ['signed-out', (first) => first.auth.signOut()],
    [
      'expired',
      (first, setNow) => {
        setNow(END)
        return first.sessions.getCurrent()
      },
    ],
  ])('한 탭의 %s가 다른 탭에 멈춤으로 전해진다', async (reason, act) => {
    const { clock, first, second, stops } = await twoTabs()
    await act(first, (at) => clock.set(at))
    expect(stops).toEqual([reason])
    expect(must(await first.sessions.getCurrent().then((r) => (r.ok ? r : { ok: true as const, value: null })))).toEqual(
      must(await second.sessions.getCurrent().then((r) => (r.ok ? r : { ok: true as const, value: null }))),
    )
  })

  it('소리와 상관없는 변경은 멈추지 않고 다시 읽게만 한다', async () => {
    const { first, second, stops } = await twoTabs()
    must(await first.sessions.extend({ requestId: 'x', addMinutes: 30, extendSpeaker: true, expectedTotalWon: 880, payment: 'approve' }))
    expect(stops).toEqual([null])
    expect(must(await second.sessions.getCurrent())?.session.endsAt).toBe(END + 30 * MS_PER_MINUTE)
  })

  it('알림을 놓쳐도 다음에 읽을 때 그 사이의 외출을 알아챈다', async () => {
    const { first, second, stops } = await twoTabs({ notify: false })
    must(await first.sessions.startOuting({ requestId: 'out' }))
    must(await first.sessions.endOuting({ requestId: 'back' }))
    expect(stops).toEqual([])
    expect(must(await second.sessions.getCurrent())?.session.state).toBe('in-use')
    expect(stops).toEqual(['outing'])
  })

  it('두 탭이 동시에 같은 자리를 잡아도 한 건만 남는다', async () => {
    const { first, second } = await twoTabs({ notify: false })
    const command = {
      seatId: 'F01', range: { startAt: END, endAt: END + 60 * MS_PER_MINUTE }, funding: { kind: 'mock-payment' },
      withSpeaker: false, expectedTotalWon: 2_000, payment: 'approve',
    } as const
    expect((await first.reservations.confirm({ ...command, requestId: 'one' })).ok).toBe(true)
    expect(await second.reservations.confirm({ ...command, requestId: 'two' })).toMatchObject({ error: { code: 'seat-taken' } })
    // 같은 요청 번호면 다른 탭에서 다시 보내도 처음 결과를 돌려준다.
    expect((await second.reservations.confirm({ ...command, requestId: 'one' })).ok).toBe(true)
  })

  it('로그인과 로그아웃이 다른 탭의 화면에도 반영된다', async () => {
    const { first, second } = await twoTabs()
    expect(second.auth.getState()).toMatchObject({ status: 'signed-in', member: { id: 'demo-sky' } })
    const listener = vi.fn()
    second.auth.subscribe(listener)
    await first.auth.signOut()
    expect(second.auth.getState()).toEqual({ status: 'signed-out' })
    expect(listener).toHaveBeenCalledTimes(1)
  })
})

describe('저장된 데모', () => {
  it('하루 안에 다시 열면 이어지고, 하루가 지나면 새로 시작한다', async () => {
    const { clock, storage } = await twoTabs()
    clock.set(START + MS_PER_DAY - 1)
    expect(createDemoServices({ clock, storage: storage.openTab() }).auth.getState().status).toBe('signed-in')
    clock.set(START + MS_PER_DAY)
    const fresh = createDemoServices({ clock, storage: storage.openTab() })
    expect(fresh.auth.getState().status).toBe('signed-out')
    // 버린 옛 상태가 다음 조회에서 되살아나지 않는다.
    must(await fresh.reservations.listOccupancy({ startAt: clock.now(), endAt: clock.now() + 1 }))
    expect(fresh.auth.getState().status).toBe('signed-out')
  })

  it('망가진 값이 있어도 새 데모로 시작한다', () => {
    const { values, openTab } = createSharedStorage()
    for (const broken of ['{', 'null', '{"version":1}']) {
      values.set('quietdesk-demo-state', broken)
      expect(createDemoServices({ clock: createManualClock(START), storage: openTab() }).auth.getState().status).toBe('signed-out')
    }
  })
})

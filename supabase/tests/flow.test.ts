import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { MS_PER_MINUTE, type AudioStopReason, type MemberId, type Result } from '@/contracts'
import { createRpc } from '@/data/supabase/rpc'
import { createSync } from '@/data/supabase/sync'
import { createTestDb, type TestDb } from './testDb'

// 서버 모드의 전체 흐름. 한 기기에서 조작하고, 같은 회원의 다른 기기가 멈춤을 받는지 함께 본다.
// 실제 Realtime 대신 창으로 돌아왔을 때처럼 변경 번호를 다시 읽게 한다.

const NOW = Date.UTC(2026, 11, 28, 1, 0)
const at = (minutes: number) => NOW + minutes * MS_PER_MINUTE
const pay = { payment: 'approve' } as const

let test: TestDb

function must<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`)
  return result.value
}

beforeAll(async () => {
  test = await createTestDb()
  await test.setNow(NOW)
}, 60_000)
afterAll(() => test.close())

/** 같은 회원으로 로그인한 두 번째 기기 */
async function openOtherDevice(memberId: MemberId) {
  const rpc = createRpc(test.transportFor(memberId))
  let wake = () => {}
  const sync = createSync({
    live: {
      open(_member, handlers) {
        handlers.onStatus('online')
        return () => {}
      },
    },
    async loadSignal() {
      const state = await rpc('get_live_state')
      return state.ok ? { ok: true, value: (state.value as { signal: unknown }).signal } : state
    },
    watchWake: (handlers) => {
      wake = handlers.onWake
    },
  })
  const events: (AudioStopReason | null)[] = []
  sync.subscribeChanges((event) => events.push(event.audioStop))
  sync.setMember(memberId)
  await vi.waitFor(() => expect(events).toHaveLength(1))
  return {
    /** 다시 읽었을 때 받은 멈춤 이유 */
    async nextStop() {
      const before = events.length
      wake()
      await vi.waitFor(() => expect(events.length).toBeGreaterThan(before))
      return events[events.length - 1]
    },
  }
}

it('예약부터 퇴실, 로그아웃까지 이어지고 다른 기기가 멈춤을 받는다', async () => {
  const id = await test.addMember('하늘')
  const app = test.appFor(id)
  const other = await openOtherDevice(id)

  const booked = must(
    await app.reservations.confirm({
      requestId: 'book', seatId: 'A01', range: { startAt: NOW, endAt: at(120) }, funding: { kind: 'mock-payment' },
      withSpeaker: false, expectedTotalWon: 3_500, ...pay,
    }),
  )
  must(await app.sessions.checkIn({ requestId: 'in', reservationId: booked.id }))
  must(await app.speakers.add({ requestId: 'speaker', reservationId: booked.id, expectedTotalWon: 1_000, ...pay }))
  must(
    await app.measurements.save({
      requestId: 'save', consent: true,
      summary: {
        seatId: 'A01', source: 'measured', startedAt: NOW, durationMs: 10_000, deviceGroup: '노트북 내장 마이크',
        sampleRateHz: 48_000, sampleCount: 480_000,
        processing: { autoGainControl: false, echoCancellation: false, noiseSuppression: false },
        averageDbfs: -42.5, maxDbfs: -30, minDbfs: -55, levelStdDevDb: 2.5, clippedSampleRatio: 0,
        suddenEventCount: 1, peaks: [], noiseKind: 'steady-low', conditionNote: '',
      },
    }),
  )
  expect(await other.nextStop()).toBeNull()

  must(await app.sessions.startOuting({ requestId: 'out' }))
  expect(await other.nextStop()).toBe('outing')
  await test.setNow(at(50))
  must(await app.sessions.endOuting({ requestId: 'back' }))
  expect(await other.nextStop()).toBeNull()

  must(await app.sessions.move({ requestId: 'move', toSeatId: 'F01' }))
  expect(await other.nextStop()).toBe('seat-moved')
  const extended = must(
    await app.sessions.extend({ requestId: 'extend', addMinutes: 30, extendSpeaker: true, expectedTotalWon: 880, ...pay }),
  )
  expect(extended).toMatchObject({ session: { seatId: 'F01', endsAt: at(150) }, speaker: { range: { endAt: at(150) } } })
  expect(await other.nextStop()).toBeNull()

  expect(must(await app.sessions.checkOut({ requestId: 'leave' })).settlement).toEqual({ netSeatedMinutes: 0, chargedMinutes: 50 })
  expect(await other.nextStop()).toBe('checkout')
  expect(must(await app.payments.listMine()).map((item) => item.amountWon).sort((a, b) => a - b)).toEqual([880, 1_000, 3_500])

  must(await createRpc(test.transportFor(id))('announce_sign_out'))
  expect(await other.nextStop()).toBe('signed-out')
})

it('이용 시간이 끝나면 다른 기기도 만료로 멈춘다', async () => {
  await test.setNow(NOW)
  const id = await test.addMember('구름')
  const app = test.appFor(id)
  const other = await openOtherDevice(id)
  const booked = must(
    await app.reservations.confirm({
      requestId: 'book', seatId: 'B01', range: { startAt: NOW, endAt: at(60) }, funding: { kind: 'mock-payment' },
      withSpeaker: true, expectedTotalWon: 2_500, ...pay,
    }),
  )
  must(await app.sessions.checkIn({ requestId: 'in', reservationId: booked.id }))
  expect(await other.nextStop()).toBeNull()
  await test.setNow(at(60))
  expect(must(await app.sessions.getCurrent())).toBeNull()
  expect(await other.nextStop()).toBe('expired')
})

it('이용권을 산 회원은 다시 와도 결제 없이 남은 시간으로 이용한다', async () => {
  await test.setNow(NOW)
  const app = test.appFor(await test.addMember('바다'))
  const pass = must(
    await app.passes.purchase({
      requestId: 'pass', expectedTotalWon: 85_000, ...pay, item: { kind: 'product', productId: 'charge-50', seatId: null },
    }),
  )
  let from = 0
  for (const [visit, left] of [['first', 2_970], ['second', 2_940]] as const) {
    const booked = must(
      await app.reservations.confirm({
        requestId: `book-${visit}`, seatId: 'C01', range: { startAt: at(from), endAt: at(from + 120) },
        funding: { kind: 'pass', passId: pass.id }, withSpeaker: false, expectedTotalWon: 0, ...pay,
      }),
    )
    must(await app.sessions.checkIn({ requestId: `in-${visit}`, reservationId: booked.id }))
    from += 30
    await test.setNow(at(from))
    must(await app.sessions.checkOut({ requestId: `leave-${visit}` }))
    expect(must(await app.passes.listMine())[0].remainingMinutes).toBe(left)
  }
  expect(must(await app.payments.listMine())).toHaveLength(1)
})

it('로그아웃 알림은 로그인한 본인의 변경 번호만 올린다', async () => {
  const [mine, theirs] = [await test.addMember('나'), await test.addMember('남')]
  const revisions = async () =>
    (await test.db.query<{ member_id: string; revision: number }>('select member_id, revision from public.member_signals')).rows
  const before = await revisions()
  expect((await createRpc(test.transportFor(null))('announce_sign_out')).ok).toBe(false)
  expect(await revisions()).toEqual(before)

  must(await createRpc(test.transportFor(mine))('announce_sign_out'))
  const after = await revisions()
  const revisionOf = (rows: typeof before, id: string) => Number(rows.find((row) => row.member_id === id)?.revision)
  expect(revisionOf(after, mine)).toBe(revisionOf(before, mine) + 1)
  expect(revisionOf(after, theirs)).toBe(revisionOf(before, theirs))
})

import { afterAll, beforeAll, expect, it } from 'vitest'
import { MS_PER_MINUTE, createManualClock, type Result } from '@/contracts'
import { createDemoServices } from '@/data/createServices'
import type { ServerRepositories } from '@/data/supabase/repositories'
import { createTestDb, type TestDb } from './testDb'

// 같은 조작을 데모 저장소와 서버 SQL에 똑같이 하고 결과를 비교한다.
// 화면은 두 모드를 구분하지 않으므로 값, 오류 코드, 문장이 모두 같아야 한다.

const NOW = Date.UTC(2026, 11, 28, 1, 0)
const at = (minutes: number) => NOW + minutes * MS_PER_MINUTE

let test: TestDb
beforeAll(async () => {
  test = await createTestDb()
}, 60_000)
afterAll(() => test.close())

/** 저장소마다 다르게 붙는 번호를 '처음 나온 순서'로 바꾼다. */
function hideIds(value: unknown): unknown {
  const seen = new Map<unknown, string>()
  const idKeys = new Set(['id', 'memberId', 'reservationId', 'passId'])
  function walk(item: unknown, key: string): unknown {
    if (idKeys.has(key) && item !== null) {
      if (!seen.has(item)) seen.set(item, `번호 ${seen.size + 1}`)
      return seen.get(item)
    }
    if (Array.isArray(item)) return item.map((child) => walk(child, ''))
    if (typeof item !== 'object' || item === null) return item
    // 칸의 순서는 저장소마다 다르므로 이름순으로 돌며 번호를 붙인다.
    const entries = Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1))
    return Object.fromEntries(entries.map(([name, child]) => [name, walk(child, name)]))
  }
  return walk(value, '')
}

async function play(app: ServerRepositories, setNow: (at: number) => Promise<void>) {
  const log: [string, Result<unknown>][] = []
  async function step<T>(name: string, run: Promise<Result<T>>): Promise<T> {
    const result = await run
    log.push([name, result])
    return (result.ok ? result.value : undefined) as T
  }
  const pay = (requestId: string, expectedTotalWon: number) => ({ requestId, expectedTotalWon, payment: 'approve' as const })
  const cash = { kind: 'mock-payment' } as const

  await setNow(NOW)
  const pass = await step('충전권 구매', app.passes.purchase({ ...pay('1', 85_000), item: { kind: 'product', productId: 'charge-50', seatId: null } }))
  await step('직접 입력 시간권', app.passes.purchase({ ...pay('2', 7_000), item: { kind: 'custom-time', minutes: 300 } }))
  await step('고정석 자리 없음', app.passes.purchase({ ...pay('3', 200_000), item: { kind: 'product', productId: 'fixed-30', seatId: null } }))
  await step('사물함을 이용권으로', app.passes.purchase({ ...pay('4', 10_000), item: { kind: 'product', productId: 'locker-30', seatId: null } }))
  await step('없는 상품', app.passes.purchase({ ...pay('5', 1), item: { kind: 'product', productId: 'charge-500', seatId: null } }))
  const range = { startAt: NOW, endAt: at(180) }
  const funding = { kind: 'pass', passId: pass.id } as const
  await step('금액 미리 보기', app.reservations.quote({ range, funding, withSpeaker: true }))
  await step('현금 금액 미리 보기', app.reservations.quote({ range: { startAt: NOW, endAt: at(210) }, funding: cash, withSpeaker: true }))
  await step('잘못된 시간', app.reservations.quote({ range: { startAt: NOW, endAt: at(45) }, funding: cash, withSpeaker: false }))
  const booking = { ...pay('6', 1_500), seatId: 'A01', range, funding, withSpeaker: true } as const
  await step('금액 다름', app.reservations.confirm({ ...booking, expectedTotalWon: 0 }))
  const reservation = await step('예약', app.reservations.confirm(booking))
  await step('예약 재전송', app.reservations.confirm(booking))
  await step('내 예약과 겹침', app.reservations.confirm({ ...booking, requestId: '7', seatId: 'A03' }))
  await step('다음 예약', app.reservations.confirm({ ...pay('8', 2_000), seatId: 'A03', range: { startAt: at(240), endAt: at(300) }, funding: cash, withSpeaker: false }))
  await step('입실 전 외출', app.sessions.startOuting({ requestId: '9' }))
  await setNow(at(3))
  await step('입실', app.sessions.checkIn({ requestId: '10', reservationId: reservation.id }))
  await step('입실 뒤 취소', app.reservations.cancel({ requestId: '11', reservationId: reservation.id }))
  await setNow(at(20))
  await step('외출', app.sessions.startOuting({ requestId: '12' }))
  await step('외출 중 이동', app.sessions.move({ requestId: '13', toSeatId: 'W01' }))
  await step('외출 중 연장 금액', app.sessions.quoteExtension({ addMinutes: 30, extendSpeaker: false }))
  await setNow(at(30))
  await step('복귀', app.sessions.endOuting({ requestId: '14' }))
  await step('두 번 복귀', app.sessions.endOuting({ requestId: '15' }))
  await step('연장 한도', app.sessions.getExtensionLimit())
  await step('한도 넘는 연장', app.sessions.quoteExtension({ addMinutes: 90, extendSpeaker: false }))
  await step('연장 금액', app.sessions.quoteExtension({ addMinutes: 60, extendSpeaker: true }))
  await step('연장', app.sessions.extend({ ...pay('16', 500), addMinutes: 60, extendSpeaker: true }))
  await setNow(at(60))
  await step('이동', app.sessions.move({ requestId: '17', toSeatId: 'W01' }))
  await step('같은 자리로 이동', app.sessions.move({ requestId: '18', toSeatId: 'W01' }))
  await step('스피커 두 번', app.speakers.quoteAdd(reservation.id))
  await step('현재 이용', app.sessions.getCurrent())
  await setNow(at(90) + 1)
  await step('퇴실', app.sessions.checkOut({ requestId: '19' }))
  await step('두 번 퇴실', app.sessions.checkOut({ requestId: '20' }))
  await step('끝난 예약에 스피커', app.speakers.quoteAdd(reservation.id))
  const rental = await step('사물함', app.lockers.rent({ ...pay('21', 10_000), lockerNumber: 5 }))
  await step('같은 사물함', app.lockers.rent({ ...pay('22', 10_000), lockerNumber: 5 }))
  await step('사물함 상태', app.lockers.listAvailability())
  await step('반납', app.lockers.giveBack({ requestId: '23', rentalId: rental.id }))
  await step('두 번 반납', app.lockers.giveBack({ requestId: '24', rentalId: rental.id }))
  await step('관리자 집계', app.admin.getSummary())
  await setNow(at(300))
  await step('없는 현재 이용', app.sessions.getCurrent())
  await step('내 예약', app.reservations.listMine())
  await step('내 이용', app.sessions.listMine())
  await step('내 이용권', app.passes.listMine())
  await step('내 결제', app.payments.listMine())
  await step('내 스피커', app.speakers.listMine())
  await step('내 사물함', app.lockers.listMine())
  return log.map(([name, result]) => [name, hideIds(result)])
}

it('데모와 서버가 같은 조작에 같은 결과를 낸다', async () => {
  const clock = createManualClock(NOW)
  const demo = createDemoServices({ clock })
  await demo.auth.signIn({ kind: 'demo', accountId: 'demo-sky' })
  const demoLog = await play(demo, async (now) => clock.set(now))

  const memberId = await test.addMember('하늘')
  const serverLog = await play(test.appFor(memberId), test.setNow)

  expect(serverLog).toEqual(demoLog)
  // 두 쪽이 똑같이 실패만 해서 통과한 것이 아닌지 확인한다.
  expect(demoLog.filter(([, result]) => (result as Result<unknown>).ok).length).toBeGreaterThan(25)
})

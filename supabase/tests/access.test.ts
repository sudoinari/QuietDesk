import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { MS_PER_MINUTE, SEATS, type MemberId, type Result } from '@/contracts'
import { pricingPolicy } from '@/domain/pricing'
import { createTestDb, type TestDb } from './testDb'

// 누가 무엇을 읽고 쓸 수 있는지, 기준 자료가 앱과 같은지 확인한다.

const NOW = Date.UTC(2026, 11, 28, 1, 0)
const HOUR = 60 * MS_PER_MINUTE
const MY_TABLES = [
  'members', 'passes', 'reservations', 'usage_sessions', 'outings', 'seat_moves', 'mock_payments',
  'speaker_rentals', 'locker_rentals', 'measurements', 'member_signals',
]

let test: TestDb
let owner: MemberId
let other: MemberId

function must<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`)
  return result.value
}

beforeAll(async () => {
  test = await createTestDb()
  await test.setNow(NOW)
  owner = await test.addMember('하늘')
  other = await test.addMember('바다')

  // owner의 줄이 모든 표에 하나씩 생기게 한다.
  const app = test.appFor(owner)
  const pay = { payment: 'approve' } as const
  must(await app.passes.purchase({ requestId: 'p', expectedTotalWon: 2_000, ...pay, item: { kind: 'product', productId: 'time-1', seatId: null } }))
  must(await app.lockers.rent({ requestId: 'l', expectedTotalWon: 10_000, ...pay, lockerNumber: 3 }))
  const reservation = must(
    await app.reservations.confirm({
      requestId: 'r', seatId: 'A01', range: { startAt: NOW, endAt: NOW + 2 * HOUR },
      funding: { kind: 'mock-payment' }, withSpeaker: true, expectedTotalWon: 4_500, ...pay,
    }),
  )
  must(await app.sessions.checkIn({ requestId: 'i', reservationId: reservation.id }))
  must(await app.sessions.move({ requestId: 'm', toSeatId: 'A02' }))
  must(
    await app.measurements.save({
      requestId: 's', consent: true,
      summary: {
        seatId: 'A02', source: 'measured', startedAt: NOW, durationMs: 10_000, deviceGroup: '노트북 내장 마이크',
        sampleRateHz: 48_000, sampleCount: 480_000,
        processing: { autoGainControl: false, echoCancellation: null, noiseSuppression: false },
        averageDbfs: -42.5, maxDbfs: -30, minDbfs: -55, levelStdDevDb: 2.5, clippedSampleRatio: 0,
        suddenEventCount: 1, peaks: [{ frequencyHz: 120, levelDbfs: -48 }], noiseKind: 'steady-low', conditionNote: '창문 닫음',
      },
    }),
  )
  must(await app.entryCodes.issue({ requestId: 'e', reservationId: reservation.id }))
  must(await app.sessions.startOuting({ requestId: 'o' }))
}, 60_000)

afterAll(() => test.close())

describe('기준 자료가 앱과 같다', () => {
  it('좌석 50개의 번호와 종류', async () => {
    const { rows } = await test.db.query('select id, zone from public.seats order by id')
    expect(rows).toEqual([...SEATS].sort((a, b) => (a.id < b.id ? -1 : 1)))
  })

  it('이용권 상품', async () => {
    const { rows } = await test.db.query(
      `select id, kind, name, price_won as "priceWon", grant_minutes as "grantMinutes", valid_days as "validDays"
       from public.products order by id`,
    )
    expect(rows).toEqual([...pricingPolicy.products].sort((a, b) => (a.id < b.id ? -1 : 1)))
  })

  it('1시간부터 12시간까지 30분마다 좌석과 스피커 요금', async () => {
    const { rows } = await test.db.query(
      `select n as minutes, private.seat_price(n) as seat, private.speaker_price(n / 30) as speaker
       from generate_series(60, 720, 30) as n`,
    )
    expect(rows).toHaveLength(23)
    for (const row of rows as { minutes: number; seat: number; speaker: number }[]) {
      expect({ ok: true, value: row.seat }).toEqual(pricingPolicy.seatPrice(row.minutes))
      expect({ ok: true, value: row.speaker }).toEqual(pricingPolicy.speakerPrice(row.minutes))
    }
  })
})

describe('본인 자료만 읽는다', () => {
  it.each(MY_TABLES)('%s: 주인에게는 보이고 다른 회원에게는 보이지 않는다', async (table) => {
    const column = table === 'members' ? 'id' : 'member_id'
    const sql = `select ${column} as id from public.${table}`
    const mine = await test.queryAs<{ id: string }>(owner, sql)
    expect(mine.length).toBeGreaterThan(0)
    expect(mine.every((row) => row.id === owner)).toBe(true)
    const seenByOther = await test.queryAs<{ id: string }>(other, sql)
    expect(seenByOther.filter((row) => row.id !== other)).toEqual([])
    await expect(test.queryAs(null, sql)).rejects.toThrow(/permission denied/)
  })

  it('다른 회원의 앱에서는 목록이 비어 있고 남의 예약을 건드릴 수 없다', async () => {
    const app = test.appFor(other)
    expect(await app.reservations.listMine()).toEqual({ ok: true, value: [] })
    expect(await app.sessions.getCurrent()).toEqual({ ok: true, value: null })
    expect(await app.payments.listMine()).toEqual({ ok: true, value: [] })
    expect(await app.measurements.listMine()).toEqual({ ok: true, value: [] })
    const [reservation] = must(await test.appFor(owner).reservations.listMine())
    expect(await app.reservations.cancel({ requestId: 'x', reservationId: reservation.id })).toMatchObject({ error: { code: 'not-found' } })
    expect(await app.speakers.quoteAdd(reservation.id)).toMatchObject({ error: { code: 'not-found' } })
  })

  it('로그인하지 않으면 내 자료와 변경 함수를 쓸 수 없다', async () => {
    const app = test.appFor(null)
    expect(await app.reservations.listMine()).toMatchObject({ error: { code: 'not-signed-in' } })
    expect(await app.sessions.checkOut({ requestId: 'x' })).toMatchObject({ error: { code: 'not-signed-in' } })
  })
})

describe('표를 직접 고칠 수 없다', () => {
  it.each([
    `update public.members set role = 'admin'`,
    `update public.passes set remaining_minutes = 60`,
    `delete from public.reservations`,
    `insert into public.seat_occupancy values ('A09', now(), now(), 'fixed')`,
    `update public.products set price_won = 1`,
    `select * from private.seat_claims`,
    `select * from private.command_log`,
    `select * from private.entry_codes`,
    `select private.bump_signal(gen_random_uuid(), null)`,
    `select private.settle_member(gen_random_uuid(), now())`,
  ])('%s', async (sql) => {
    await expect(test.queryAs(owner, sql)).rejects.toThrow(/permission denied/)
    await expect(test.queryAs(null, sql)).rejects.toThrow(/permission denied/)
  })

  it('가입 정보에 관리자라고 적어 보내도 일반 회원이다', async () => {
    const { rows } = await test.db.query<{ id: string }>(
      `insert into auth.users (raw_user_meta_data) values ('{"nickname":"  아주아주아주아주긴별명입니다요  ","role":"admin"}') returning id`,
    )
    const member = await test.db.query('select nickname, role from public.members where id = $1', [rows[0].id])
    expect(member.rows).toEqual([{ nickname: '아주아주아주아주긴별명입', role: 'member' }])
  })
})

describe('공개 자료', () => {
  it('좌석 상태는 좌석 번호, 구간, 상태만 담고 로그인 없이 볼 수 있다', async () => {
    const range = { startAt: NOW, endAt: NOW + HOUR }
    expect(must(await test.appFor(null).reservations.listOccupancy(range))).toEqual([
      { seatId: 'A02', startAt: NOW, endAt: NOW + 2 * HOUR, state: 'away' },
    ])
    const { rows } = await test.db.query<{ column_name: string }>(
      `select column_name from information_schema.columns
       where table_schema = 'public' and table_name = 'seat_occupancy' order by ordinal_position`,
    )
    expect(rows.map((row) => row.column_name)).toEqual(['seat_id', 'start_at', 'end_at', 'state'])
  })

  it('소음 지도용 측정에는 회원 번호가 없다', async () => {
    const [shared] = must(await test.appFor(null).measurements.listShared())
    expect(shared).toMatchObject({ seatId: 'A02', source: 'measured', averageDbfs: -42.5 })
    expect(JSON.stringify(shared)).not.toContain(owner)
  })

  it('사물함은 누가 빌렸는지 알려 주지 않는다', async () => {
    const stateFor = async (id: MemberId | null) => must(await test.appFor(id).lockers.listAvailability())[2]
    expect(await stateFor(owner)).toEqual({ lockerNumber: 3, state: 'mine' })
    expect(await stateFor(other)).toEqual({ lockerNumber: 3, state: 'rented' })
    expect(await stateFor(null)).toEqual({ lockerNumber: 3, state: 'rented' })
  })

  it('실시간으로 내보내는 표는 공개 좌석 상태와 변경 번호뿐이다', async () => {
    const { rows } = await test.db.query(
      `select tablename from pg_publication_tables where pubname = 'supabase_realtime' order by tablename`,
    )
    expect(rows).toEqual([{ tablename: 'member_signals' }, { tablename: 'seat_occupancy' }])
  })
})

describe('관리자 집계', () => {
  it('일반 회원과 로그인하지 않은 사람은 거절한다', async () => {
    expect(await test.appFor(owner).admin.getSummary()).toMatchObject({ error: { code: 'forbidden' } })
    expect(await test.appFor(null).admin.getSummary()).toMatchObject({ error: { code: 'not-signed-in' } })
  })

  it('관리자에게 숫자만 보여 주고 다른 회원의 줄은 여전히 숨긴다', async () => {
    const admin = await test.addMember('관리자')
    await test.db.query(`update public.members set role = 'admin' where id = $1`, [admin])
    expect(must(await test.appFor(admin).admin.getSummary())).toEqual({
      source: 'measured', at: NOW, totalSeats: 50, inUseSeats: 0, awaySeats: 1, reservedSeats: 0,
      speakerRentalRate: 1, utilizationRate: 0.02,
    })
    expect(await test.queryAs(admin, 'select id from public.reservations')).toEqual([])
  })
})

describe('빠뜨린 보호가 없는지', () => {
  it('모든 표에 RLS가 켜져 있다', async () => {
    const { rows } = await test.db.query(
      `select relname from pg_class where relkind = 'r' and not relrowsecurity and relname <> 'test_clock'
       and relnamespace in ('public'::regnamespace, 'private'::regnamespace)`,
    )
    expect(rows).toEqual([])
  })

  it('권한을 빌려 실행하는 함수는 모두 검색 경로를 고정했다', async () => {
    const { rows } = await test.db.query(
      `select proname from pg_proc where prosecdef and pronamespace in ('public'::regnamespace, 'private'::regnamespace)
       and not coalesce(proconfig, '{}') @> array['search_path=""']`,
    )
    expect(rows).toEqual([])
  })

  it('로그인하지 않은 사람이 부를 수 있는 공개 함수는 정한 다섯 개뿐이다', async () => {
    const { rows } = await test.db.query<{ proname: string }>(
      `select proname from pg_proc where pronamespace = 'public'::regnamespace
       and has_function_privilege('anon', oid, 'execute')
       and not exists (select 1 from pg_depend d where d.objid = pg_proc.oid and d.deptype = 'e') order by proname`,
    )
    expect(rows.map((row) => row.proname)).toEqual([
      'get_live_state', 'list_lockers', 'list_occupancy', 'list_shared_measurements', 'quote_reservation',
    ])
  })
})

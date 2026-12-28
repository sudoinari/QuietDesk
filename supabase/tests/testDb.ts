import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist'
import type { MemberId, UtcMs } from '@/contracts'
import { createRepositories, type ServerRepositories } from '@/data/supabase/repositories'
import { createRpc, type RpcTransport } from '@/data/supabase/rpc'

// 테스트용 격리 DB. 메모리 안에서만 도는 진짜 Postgres(PGlite)이며 원격 서버에 연결하지 않는다.

const MIGRATIONS = fileURLToPath(new URL('../migrations/', import.meta.url))

/** Supabase가 미리 만들어 두는 것 가운데 우리 SQL이 쓰는 부분만 흉내 낸다. */
const SUPABASE_BASE = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    raw_user_meta_data jsonb
  );
  -- 로그인한 회원 번호. 실제로는 Supabase API가 로그인 토큰에서 꺼내 넣어 준다.
  create function auth.uid() returns uuid language sql stable as $$
    select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
  $$;
  grant usage on schema auth, public to anon, authenticated;
  -- Supabase는 public에 새로 만든 표와 함수를 기본으로 열어 둔다. 우리 SQL이 다시 닫는지 확인하려고 똑같이 만든다.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
  create publication supabase_realtime;
`

export interface TestDb {
  readonly db: PGlite
  setNow(at: UtcMs): Promise<void>
  /** 가입한 회원을 만들고 번호를 돌려준다. */
  addMember(nickname: string): Promise<MemberId>
  /** 이 회원으로 로그인한 앱. null이면 로그인하지 않은 앱. */
  appFor(memberId: MemberId | null, onSignal?: (signal: unknown) => void): ServerRepositories
  transportFor(memberId: MemberId | null): RpcTransport
  /** 이 회원의 권한으로 SQL을 직접 실행한다. */
  queryAs<T>(memberId: MemberId | null, sql: string): Promise<T[]>
  /** 회원과 관련된 자료를 모두 지운다. 좌석과 요금은 남는다. */
  reset(): Promise<void>
  close(): Promise<void>
}

export async function createTestDb(): Promise<TestDb> {
  const db = await PGlite.create({ extensions: { btree_gist } })
  await db.exec(SUPABASE_BASE)
  for (const file of readdirSync(MIGRATIONS).sort()) {
    await db.exec(readFileSync(`${MIGRATIONS}${file}`, 'utf8'))
  }
  // 서버 시각 함수만 바꿔 원하는 시각으로 옮긴다. 실제 SQL에는 시각을 바꾸는 통로가 없다.
  await db.exec(`
    create table private.test_clock (now_at timestamptz not null);
    insert into private.test_clock values (now());
    create or replace function private.server_now() returns timestamptz
    language sql volatile security definer set search_path = '' as $$ select now_at from private.test_clock $$;
  `)

  async function asMember<T>(memberId: MemberId | null, run: (query: PGlite['query']) => Promise<T>): Promise<T> {
    return db.transaction(async (tx) => {
      const claims = memberId === null ? { role: 'anon' } : { role: 'authenticated', sub: memberId }
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)])
      await tx.exec(`set local role ${claims.role}`)
      return run(tx.query.bind(tx) as PGlite['query'])
    })
  }

  const transportFor =
    (memberId: MemberId | null): RpcTransport =>
    async (name, args) => {
      const names = Object.keys(args)
      const call = names.map((key, index) => `${key} => $${index + 1}`).join(', ')
      try {
        const rows = await asMember(memberId, (query) =>
          query<{ data: unknown }>(`select public.${name}(${call}) as data`, Object.values(args)),
        )
        return { data: rows.rows[0].data, failure: null }
      } catch (error) {
        const { code = '', message, detail = null } = error as { code?: string; message: string; detail?: string }
        // Supabase API는 로그인하지 않은 사람의 권한 오류를 401로 돌려준다.
        const status = code === '42501' && memberId === null ? 401 : 400
        return { data: null, failure: { code, message, details: detail, status } }
      }
    }

  return {
    db,
    transportFor,
    async setNow(at) {
      await db.query(`update private.test_clock set now_at = timestamptz 'epoch' + $1 * interval '1 millisecond'`, [at])
    },
    async addMember(nickname) {
      const { rows } = await db.query<{ id: string }>(
        `insert into auth.users (raw_user_meta_data) values ($1) returning id`,
        [{ nickname }],
      )
      return rows[0].id
    },
    appFor: (memberId, onSignal = () => {}) =>
      createRepositories({
        rpc: createRpc(transportFor(memberId)),
        features: { entryCode: true, fixedSeat: true, locker: true },
        onSignal,
      }),
    queryAs: async <T>(memberId: MemberId | null, sql: string) =>
      (await asMember(memberId, (query) => query<T>(sql))).rows,
    async reset() {
      await db.exec('delete from auth.users')
    },
    close: () => db.close(),
  }
}

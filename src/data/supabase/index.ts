import { ok, type AppServices, type Member, type Result, type UtcMs } from '@/contracts'
import { createAuth } from './auth'
import { connectSupabase, createAuthGateway, createLivePort, createTransport, watchBrowserWake } from './client'
import { createRepositories } from './repositories'
import { createRpc } from './rpc'
import { createServerClock } from './serverClock'
import { createSync } from './sync'

export interface SupabaseConfig {
  readonly url: string
  /** 브라우저에 공개되는 키. 관리자 키를 넣지 않는다. */
  readonly anonKey: string
}

export type SupabaseServicesOptions = Pick<AppServices, 'clock' | 'audio' | 'features'>

/**
 * 서버 모드 서비스를 만든다.
 * 연결에 실패하면 예외를 던진다. 조용히 데모로 바꾸면 가짜 예약을 진짜로 믿게 되기 때문이다.
 */
export async function createSupabaseServices(
  config: SupabaseConfig,
  { clock: deviceClock, audio, features }: SupabaseServicesOptions,
): Promise<AppServices> {
  const client = connectSupabase(config.url, config.anonKey)
  const rpc = createRpc(createTransport(client))
  const gateway = createAuthGateway(client)
  const clock = createServerClock(deviceClock)

  /** 서버 시각에 시계를 맞추고 내 변경 번호를 돌려준다. */
  async function loadSignal(): Promise<Result<unknown>> {
    const sentAt = deviceClock.now()
    const result = await rpc('get_live_state')
    if (!result.ok) return result
    const { serverNow, signal } = result.value as { serverNow: UtcMs; signal: unknown }
    clock.adjust(serverNow, (sentAt + deviceClock.now()) / 2)
    return ok(signal)
  }

  // 화면을 그리기 전에 서버와 SQL이 준비됐는지 확인한다.
  let first = await loadSignal()
  if (!first.ok && first.error.code === 'not-signed-in') {
    // 저장된 로그인이 더는 유효하지 않으면 지우고 로그인하지 않은 상태로 시작한다.
    await gateway.signOut()
    first = await loadSignal()
  }
  if (!first.ok) throw new Error(first.error.message)

  const sync = createSync({
    live: createLivePort(client),
    loadSignal,
    watchWake: (handlers) =>
      watchBrowserWake({
        ...handlers,
        onWake() {
          auth.retry()
          handlers.onWake()
        },
      }),
  })
  const auth = createAuth({
    gateway,
    loadMember: async () => (await rpc('get_my_profile')) as Result<Member | null>,
    onMemberChange: (memberId) => sync.setMember(memberId),
    announceSignOut: () => rpc('announce_sign_out'),
  })
  const repositories = createRepositories({ rpc, features, onSignal: (signal) => sync.acceptSignal(signal) })

  return { mode: 'server', clock, audio, features, auth, sync, ...repositories }
}

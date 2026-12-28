import { createClient, isAuthError, type AuthError, type SupabaseClient } from '@supabase/supabase-js'
import { fail, ok, type Result } from '@/contracts'
import type { AuthGateway } from './auth'
import type { RpcTransport } from './rpc'
import type { LivePort, WatchWake } from './sync'

// Supabase 라이브러리와 브라우저를 직접 다루는 코드는 이 파일에만 둔다.

/** 응답이 이보다 늦으면 연결이 끊긴 것으로 본다(예시 값). */
const REQUEST_TIMEOUT_MS = 15_000

export function connectSupabase(url: string, anonKey: string): SupabaseClient {
  return createClient(url, anonKey, {
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS) }),
    },
  })
}

export function createTransport(client: SupabaseClient): RpcTransport {
  return async (name, args) => {
    const { data, error, status } = await client.rpc(name, args)
    return {
      data: data as unknown,
      failure: error
        ? { code: error.code ?? '', message: error.message, details: error.details ?? null, status }
        : null,
    }
  }
}

/** 어느 이메일이 가입되어 있는지 드러나지 않는 문장으로 바꾼다. */
function describeAuthError(error: AuthError): Result<never> {
  switch (error.code) {
    case 'invalid_credentials':
      return fail('invalid-input', '이메일이나 비밀번호가 맞지 않아요.')
    case 'email_not_confirmed':
      return fail('not-signed-in', '메일의 확인 링크를 누른 뒤 로그인해 주세요.')
    case 'weak_password':
      return fail('invalid-input', '더 길고 추측하기 어려운 비밀번호를 써 주세요.')
    case 'email_address_invalid':
    case 'validation_failed':
      return fail('invalid-input', '이메일과 비밀번호의 형식을 확인해 주세요.')
    case 'email_exists':
    case 'user_already_exists':
      return fail('invalid-input', '이 정보로는 가입할 수 없어요. 이미 가입했다면 로그인해 주세요.')
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return fail('limit-exceeded', '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요.')
    case 'signup_disabled':
      return fail('feature-disabled', '지금은 가입을 받지 않아요.')
  }
  // 서버에 닿지 못했거나 서버가 잠시 멈춘 경우
  if (error.name === 'AuthRetryableFetchError') {
    return fail('offline', '서버에 연결되지 않았어요. 연결을 확인하고 다시 시도해 주세요.')
  }
  return fail('unknown', '로그인 요청을 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.')
}

export function createAuthGateway({ auth }: SupabaseClient): AuthGateway {
  return {
    watch(listener) {
      auth.onAuthStateChange((_event, session) => {
        const userId = session?.user.id ?? null
        // 이 알림 안에서 바로 DB를 부르면 Supabase가 멈출 수 있어 한 박자 늦춘다.
        setTimeout(() => listener(userId), 0)
      })
    },
    async signIn(email, password) {
      const { data, error } = await auth.signInWithPassword({ email, password })
      return error ? describeAuthError(error) : ok(data.user.id)
    },
    async signUp(email, password, nickname) {
      const { data, error } = await auth.signUp({ email, password, options: { data: { nickname } } })
      if (error) return describeAuthError(error)
      return ok(data.session?.user.id ?? null)
    },
    async signOut() {
      // 'local'은 이 기기의 로그인만 지운다. 네트워크가 끊겨도 기기에서는 먼저 지워진다.
      const { error } = await auth.signOut({ scope: 'local' })
      if (!error) return ok(undefined)
      const { data } = await auth.getSession()
      if (!data.session) return ok(undefined)
      return isAuthError(error) ? describeAuthError(error) : fail('unknown', '로그아웃하지 못했어요.')
    },
  }
}

export function createLivePort(client: SupabaseClient): LivePort {
  let count = 0
  return {
    open(memberId, handlers) {
      count += 1
      // wait: DB 변경 구독이 실제로 준비된 다음에 연결됨을 알려 준다.
      const channel = client.channel(`quietdesk-${count}`, { config: { postgres_changes_options: { wait: true } } })
      channel.on('postgres_changes', { event: '*', schema: 'public', table: 'seat_occupancy' }, () =>
        handlers.onSeats(),
      )
      if (memberId !== null) {
        channel.on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'member_signals', filter: `member_id=eq.${memberId}` },
          (payload) => handlers.onSignal(payload.new),
        )
      }
      // 끊기면 라이브러리가 스스로 다시 연결하고, 그때마다 SUBSCRIBED가 다시 온다.
      channel.subscribe((status) => handlers.onStatus(status === 'SUBSCRIBED' ? 'online' : 'offline'))
      return () => {
        void client.removeChannel(channel)
      }
    },
  }
}

/** 앱이 켜져 있는 동안 계속 지켜보므로 해제하지 않는다. */
export const watchBrowserWake: WatchWake = ({ onWake, onOffline }) => {
  window.addEventListener('focus', onWake)
  window.addEventListener('online', onWake)
  window.addEventListener('offline', onOffline)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') onWake()
  })
}

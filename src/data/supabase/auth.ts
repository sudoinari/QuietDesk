import { fail, ok, type AuthRepository, type AuthState, type Member, type MemberId, type Result } from '@/contracts'

// 가입, 로그인, 로그아웃, 새로고침 뒤 로그인 복원.
// Supabase Auth가 아는 것은 계정 번호뿐이라 별명과 역할은 DB에서 따로 읽는다.

/** 인증 서버와의 통신. 앱에서는 Supabase Auth, 테스트에서는 가짜를 넣는다. */
export interface AuthGateway {
  /** 저장된 로그인을 확인했을 때와 로그인이 바뀔 때마다 계정 번호를 알려 준다. 없으면 null. */
  watch(listener: (userId: MemberId | null) => void): void
  signIn(email: string, password: string): Promise<Result<MemberId>>
  /** 메일 확인이 필요하면 아직 로그인되지 않아 null이다. */
  signUp(email: string, password: string, nickname: string): Promise<Result<MemberId | null>>
  /** 이 기기에서만 로그아웃한다. */
  signOut(): Promise<Result<void>>
}

export interface AuthOptions {
  readonly gateway: AuthGateway
  /** 지금 로그인한 회원의 정보. 회원 줄이 없으면 null. */
  readonly loadMember: () => Promise<Result<Member | null>>
  /** 처음 상태가 정해질 때와 회원이 바뀔 때 부른다. */
  readonly onMemberChange: (memberId: MemberId | null) => void
  /** 로그아웃하기 직전에 내 다른 기기의 마이크와 소리를 멈추라고 서버에 알린다. */
  readonly announceSignOut: () => Promise<unknown>
}

export interface ServerAuth extends AuthRepository {
  /** 연결이 끊겨 회원 정보를 못 읽었으면 다시 읽는다. */
  retry(): void
}

const NICKNAME_MAX = 12
/** 연결이 느려도 로그아웃이 이보다 늦어지지 않는다. */
const ANNOUNCE_LIMIT_MS = 2_000

export function createAuth({ gateway, loadMember, onMemberChange, announceSignOut }: AuthOptions): ServerAuth {
  let state: AuthState = { status: 'loading' }
  /** 인증 서버가 알려 준 지금 계정 */
  let userId: MemberId | null = null
  let loading: { readonly userId: MemberId; readonly result: Promise<Result<Member>> } | null = null
  const listeners = new Set<() => void>()

  function setState(next: AuthState) {
    state = next
    if (next.status !== 'loading') onMemberChange(next.status === 'signed-in' ? next.member.id : null)
    listeners.forEach((listener) => listener())
  }

  function leave() {
    userId = null
    if (state.status !== 'signed-out') setState({ status: 'signed-out' })
  }

  async function loadProfile(id: MemberId): Promise<Result<Member>> {
    const loaded = await loadMember()
    // 읽는 동안 로그아웃하거나 다른 계정으로 바꿨으면 버린다.
    if (userId !== id) return fail('invalid-state', '계정이 바뀌었어요. 다시 로그인해 주세요.')
    if (!loaded.ok) return loaded
    if (!loaded.value) {
      await gateway.signOut()
      leave()
      return fail('not-found', '회원 정보를 찾을 수 없어요. 다시 가입해 주세요.')
    }
    setState({ status: 'signed-in', member: loaded.value })
    return ok(loaded.value)
  }

  /** 로그인 버튼과 인증 서버의 알림이 거의 동시에 불러도 회원 정보는 한 번만 읽는다. */
  function enter(id: MemberId): Promise<Result<Member>> {
    userId = id
    if (state.status === 'signed-in' && state.member.id === id) return Promise.resolve(ok(state.member))
    if (loading?.userId === id) return loading.result
    // 다른 탭에서 계정을 바꿨으면 앞 사람의 화면을 먼저 치운다.
    if (state.status === 'signed-in') setState({ status: 'signed-out' })
    const result = loadProfile(id).finally(() => {
      if (loading?.result === result) loading = null
    })
    loading = { userId: id, result }
    return result
  }

  gateway.watch((id) => {
    if (id === null) leave()
    else void enter(id)
  })

  /** 로그인에 성공했지만 회원 정보를 못 읽었으면 로그인도 되돌린다. 공용 기기에 반쯤 로그인된 채 남지 않게 한다. */
  async function enterOrUndo(id: MemberId): Promise<Result<Member>> {
    const entered = await enter(id)
    if (!entered.ok && userId === id) {
      await gateway.signOut()
      leave()
    }
    return entered
  }

  return {
    demoAccounts: [],
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    async signIn(credentials) {
      if (credentials.kind !== 'password') return fail('invalid-input', '이메일과 비밀번호로 로그인해 주세요.')
      const signedIn = await gateway.signIn(credentials.email.trim(), credentials.password)
      return signedIn.ok ? enterOrUndo(signedIn.value) : signedIn
    },
    async signUp({ email, password, nickname }) {
      const name = nickname.trim()
      if (name.length < 1 || name.length > NICKNAME_MAX) {
        return fail('invalid-input', `별명은 1자부터 ${NICKNAME_MAX}자까지 쓸 수 있어요.`)
      }
      const signedUp = await gateway.signUp(email.trim(), password, name)
      if (!signedUp.ok) return signedUp
      if (signedUp.value === null) {
        return fail('not-signed-in', '확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.')
      }
      return enterOrUndo(signedUp.value)
    },
    async signOut() {
      // 로그아웃한 뒤에는 서버가 누구인지 몰라 알릴 수 없다. 알리지 못해도 이 기기의 로그아웃은 막지 않는다.
      await Promise.race([
        announceSignOut().catch(() => null),
        new Promise((resolve) => setTimeout(resolve, ANNOUNCE_LIMIT_MS)),
      ])
      const result = await gateway.signOut()
      if (result.ok) leave()
      return result
    },
    retry() {
      if (userId !== null && state.status !== 'signed-in') void enter(userId)
    },
  }
}

import { describe, expect, it, vi } from 'vitest'
import { fail, ok, type Member, type MemberId, type Result } from '@/contracts'
import { createAuth, type AuthGateway } from './auth'

const member = (id: MemberId): Member => ({ id, nickname: `별명 ${id}`, role: 'member', createdAt: 0 })
const password = { kind: 'password', email: ' a@example.com ', password: 'long-password' } as const

function setup(change: Partial<AuthGateway> = {}) {
  let session: MemberId | null = null
  let notify: (userId: MemberId | null) => void = () => {}
  const gateway: AuthGateway = {
    watch: (listener) => {
      notify = listener
    },
    signIn: vi.fn(async () => {
      session = 'm1'
      notify('m1') // 실제 서버처럼 로그인 응답보다 알림이 먼저 온다.
      return ok('m1')
    }),
    signUp: vi.fn(async () => ok(null)),
    signOut: vi.fn(async () => {
      session = null
      return ok(undefined)
    }),
    ...change,
  }
  const loadMember = vi.fn(async (): Promise<Result<Member | null>> => ok(session ? member(session) : null))
  const onMemberChange = vi.fn()
  const announceSignOut = vi.fn(async (): Promise<unknown> => ok(null))
  const auth = createAuth({ gateway, loadMember, onMemberChange, announceSignOut })
  return {
    auth,
    announceSignOut,
    gateway,
    loadMember,
    onMemberChange,
    /** 저장된 로그인을 찾았거나 다른 탭에서 로그인이 바뀐 상황 */
    restore(id: MemberId | null) {
      session = id
      notify(id)
    },
  }
}

describe('서버 로그인', () => {
  it('저장된 로그인을 확인하는 동안 loading이고, 확인되면 회원으로 복원한다', async () => {
    const { auth, restore, onMemberChange } = setup()
    expect(auth.getState()).toEqual({ status: 'loading' })
    restore('m1')
    await vi.waitFor(() => expect(auth.getState()).toEqual({ status: 'signed-in', member: member('m1') }))
    expect(onMemberChange.mock.calls).toEqual([['m1']])
  })

  it('저장된 로그인이 없으면 로그인하지 않은 상태가 된다', () => {
    const { auth, restore, onMemberChange } = setup()
    restore(null)
    expect(auth.getState()).toEqual({ status: 'signed-out' })
    expect(onMemberChange.mock.calls).toEqual([[null]])
  })

  it('로그인 응답과 알림이 겹쳐도 회원 정보는 한 번만 읽고 화면도 한 번만 알린다', async () => {
    const { auth, gateway, loadMember, restore } = setup()
    restore(null)
    const listener = vi.fn()
    auth.subscribe(listener)
    expect(await auth.signIn(password)).toEqual(ok(member('m1')))
    expect(gateway.signIn).toHaveBeenCalledWith('a@example.com', 'long-password')
    expect(loadMember).toHaveBeenCalledTimes(1)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('토큰만 새로 고친 알림에는 상태 객체를 바꾸지 않는다', async () => {
    const { auth, restore, loadMember } = setup()
    await auth.signIn(password)
    const before = auth.getState()
    restore('m1')
    expect(auth.getState()).toBe(before)
    expect(loadMember).toHaveBeenCalledTimes(1)
  })

  it('회원 정보를 못 읽으면 로그인도 되돌린다', async () => {
    const { auth, gateway, loadMember, restore } = setup()
    restore(null)
    loadMember.mockResolvedValue(fail('offline', '연결 끊김'))
    expect(await auth.signIn(password)).toMatchObject({ error: { code: 'offline' } })
    expect(gateway.signOut).toHaveBeenCalled()
    expect(auth.getState()).toEqual({ status: 'signed-out' })
  })

  it('복원하다 연결이 끊기면 loading으로 두고, 다시 시도하면 이어진다', async () => {
    const { auth, loadMember, restore } = setup()
    loadMember.mockResolvedValueOnce(fail('offline', '연결 끊김'))
    restore('m1')
    await vi.waitFor(() => expect(loadMember).toHaveBeenCalledTimes(1))
    await Promise.resolve()
    expect(auth.getState()).toEqual({ status: 'loading' })
    await vi.waitFor(() => {
      auth.retry()
      expect(auth.getState().status).toBe('signed-in')
    })
  })

  it('다른 탭에서 계정이 바뀌면 앞 사람을 먼저 치우고 새 회원으로 바꾼다', async () => {
    const { auth, restore, onMemberChange } = setup()
    await auth.signIn(password)
    restore('m2')
    expect(auth.getState()).toEqual({ status: 'signed-out' })
    await vi.waitFor(() => expect(auth.getState()).toMatchObject({ member: { id: 'm2' } }))
    expect(onMemberChange.mock.calls).toEqual([['m1'], [null], ['m2']])
  })

  it('회원 정보를 읽는 동안 로그아웃하면 늦게 온 응답을 버린다', async () => {
    const { auth, loadMember, restore } = setup()
    let answer: (result: Result<Member | null>) => void = () => {}
    loadMember.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    restore('m1')
    restore(null)
    answer(ok(member('m1')))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(auth.getState()).toEqual({ status: 'signed-out' })
  })

  it('메일 확인이 필요하면 로그인된 것처럼 보이지 않는다', async () => {
    const { auth, gateway, restore } = setup()
    restore(null)
    expect(await auth.signUp({ email: 'a@example.com', password: 'long-password', nickname: ' 하늘 ' })).toMatchObject({
      error: { code: 'not-signed-in' },
    })
    expect(gateway.signUp).toHaveBeenCalledWith('a@example.com', 'long-password', '하늘')
    expect(auth.getState()).toEqual({ status: 'signed-out' })
  })

  it('별명이 비었거나 12자를 넘으면 서버에 보내지 않고, 데모 계정은 받지 않는다', async () => {
    const { auth, gateway } = setup()
    for (const nickname of ['  ', '가'.repeat(13)]) {
      expect(await auth.signUp({ email: 'a@example.com', password: 'x', nickname })).toMatchObject({ error: { code: 'invalid-input' } })
    }
    expect(gateway.signUp).not.toHaveBeenCalled()
    expect(await auth.signIn({ kind: 'demo', accountId: 'demo-sky' })).toMatchObject({ error: { code: 'invalid-input' } })
    expect(auth.demoAccounts).toEqual([])
  })

  it('로그아웃하기 전에 다른 기기에 먼저 알린다', async () => {
    const { auth, gateway, announceSignOut } = setup()
    await auth.signIn(password)
    expect((await auth.signOut()).ok).toBe(true)
    expect(announceSignOut).toHaveBeenCalledTimes(1)
    expect(announceSignOut.mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(gateway.signOut).mock.invocationCallOrder[0])
  })

  it('알리지 못하거나 응답이 없어도 이 기기는 로그아웃한다', async () => {
    const broken = setup()
    await broken.auth.signIn(password)
    broken.announceSignOut.mockRejectedValue(new Error('연결 끊김'))
    expect((await broken.auth.signOut()).ok).toBe(true)
    expect(broken.auth.getState()).toEqual({ status: 'signed-out' })

    const silent = setup()
    await silent.auth.signIn(password)
    silent.announceSignOut.mockReturnValue(new Promise(() => {}))
    vi.useFakeTimers()
    try {
      const leaving = silent.auth.signOut()
      await vi.advanceTimersByTimeAsync(2_000)
      expect((await leaving).ok).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('로그아웃에 실패하면 로그아웃된 것처럼 보이지 않는다', async () => {
    const { auth } = setup({ signOut: async () => fail('unknown', '실패') })
    await auth.signIn(password)
    expect((await auth.signOut()).ok).toBe(false)
    expect(auth.getState().status).toBe('signed-in')
  })
})

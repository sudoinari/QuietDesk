import { ComingSoon } from '@/app/ComingSoon'
import { useAuthState, useServices } from '@/app/services'

/** 로그인 화면은 준비 중이고, 데모에서는 합성 계정을 골라 쓸 수 있다. */
export default function AuthPage() {
  const { auth, mode } = useServices()
  const state = useAuthState()

  return (
    <ComingSoon title="계정" plan="가입과 로그인을 이 화면에 놓아요. 실명, 학번, 전화번호는 받지 않아요.">
      {mode === 'demo' && (
        <div className="mt-12 max-w-xl">
          <h2 className="text-xl font-bold">데모 계정 고르기</h2>
          <p className="mt-1 text-muted">실제 사람이 아닌 합성 계정이에요. 비밀번호가 없어요.</p>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {auth.demoAccounts.map((account) => {
              const selected = state.status === 'signed-in' && state.member.id === account.id
              return (
                <li key={account.id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => void auth.signIn({ kind: 'demo', accountId: account.id })}
                    className="flex min-h-14 w-full flex-wrap items-center gap-x-4 py-3 text-left hover:text-brand"
                  >
                    <span className="font-semibold">{account.nickname}</span>
                    <span className="text-muted">{account.description}</span>
                    {selected && <span className="ml-auto font-semibold text-brand">사용 중</span>}
                  </button>
                </li>
              )
            })}
          </ul>
          {state.status === 'signed-in' && (
            <button
              type="button"
              onClick={() => void auth.signOut()}
              className="mt-5 min-h-12 rounded-lg border border-ink px-5 font-semibold"
            >
              로그아웃
            </button>
          )}
        </div>
      )}
    </ComingSoon>
  )
}

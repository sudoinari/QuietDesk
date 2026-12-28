// 계정 화면: 가입, 로그인, 로그아웃, 공용 키오스크 설정. 실명, 학번, 전화번호는 받지 않는다.
import { useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { useCurrentUse } from '@/app/currentUse'
import { safeNext } from '@/app/next'
import { PATHS } from '@/app/routes'
import { useAuthState, useServices } from '@/app/services'
import type { AppError, Member } from '@/contracts'
import { Button, ButtonLink, ChoiceButton, Input } from '@/ui'
import { clearDraft } from '@/pages/booking/draft'
import { DONE_SECONDS, IDLE_SECONDS, KioskLock, LockingScreen, readKiosk, writeKiosk } from './kiosk'

/** 로그인한 상태. 로그아웃과 퇴실이 다른 동작임을 알려 준다. */
function SignedIn({ member, kiosk }: { member: Member; kiosk: boolean }) {
  const { auth } = useServices()
  const { current } = useCurrentUse()
  const [error, setError] = useState<AppError | null>(null)

  async function signOut() {
    const result = await auth.signOut()
    if (result.ok) clearDraft()
    else setError(result.error)
  }

  return (
    <div className="mt-6">
      <p className="text-xl">
        <strong>{member.nickname}</strong> 님으로 로그인했어요.
      </p>
      {current && (
        <p className="mt-2 font-semibold text-brand-dark">
          지금 {current.session.seatId} 자리를 {current.session.state === 'away' ? '외출 중' : '이용 중'}이에요.
        </p>
      )}
      <p className="mt-2 text-muted">로그아웃해도 좌석 이용은 끝나지 않아요. 퇴실은 내 좌석에서 해요.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <ButtonLink to={PATHS.booking}>좌석 예약</ButtonLink>
        <ButtonLink variant="secondary" to={PATHS.mySeat}>
          내 좌석
        </ButtonLink>
        <ButtonLink variant="secondary" to={PATHS.passes}>
          이용권 보기
        </ButtonLink>
        <ButtonLink variant="secondary" to={PATHS.extras}>
          출입증과 사물함
        </ButtonLink>
        {member.role === 'admin' && (
          <ButtonLink variant="secondary" to={PATHS.admin}>
            관리 화면
          </ButtonLink>
        )}
        <Button variant="secondary" onClick={() => void signOut()}>
          로그아웃
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-danger">
          {error.message}
        </p>
      )}
      {kiosk && <p className="mt-4 text-sm text-muted">공용 키오스크라서 {IDLE_SECONDS}초 동안 조작하지 않으면 잠겨요(예시 값).</p>}
    </div>
  )
}

/** 데모에서는 합성 계정 가운데 하나를 고른다. 비밀번호를 받지 않는다. */
function DemoAccounts({ onSignedIn }: { onSignedIn: () => void }) {
  const { auth } = useServices()
  const [error, setError] = useState<AppError | null>(null)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)

  async function choose(accountId: string) {
    // 두 번 연달아 눌러도 로그인 요청이 겹치지 않게 막는다.
    if (running.current) return
    running.current = true
    setBusy(true)
    setError(null)
    try {
      const result = await auth.signIn({ kind: 'demo', accountId })
      if (result.ok) onSignedIn()
      else setError(result.error)
    } catch {
      setError({ code: 'offline', message: '연결을 확인한 뒤 다시 시도해 주세요.' })
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  return (
    <div className="mt-6">
      <h2 className="text-xl font-bold">데모 계정 고르기</h2>
      <p className="mt-1 text-muted">합성 계정으로 체험해 보세요. 비밀번호는 필요 없어요.</p>
      <ul className="mt-5 divide-y divide-line border-y border-line">
        {auth.demoAccounts.map((account) => (
          <li key={account.id}>
            <button
              type="button"
              disabled={busy}
              onClick={() => void choose(account.id)}
              className="flex min-h-14 w-full items-center gap-4 py-5 text-left hover:text-brand focus-visible:bg-selected disabled:opacity-60"
            >
              <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-selected text-lg font-bold text-brand-dark">
                {account.nickname[0]}
              </span>
              <span>
                <span className="block text-lg font-bold">{account.nickname}</span>
                <span className="text-sm text-muted">{account.description}</span>
              </span>
              <span aria-hidden="true" className="ml-auto text-xl text-brand">→</span>
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-3 text-danger">
          {error.message}
        </p>
      )}
      <p className="mt-4 text-sm text-muted">
        이메일 로그인과 회원 가입은 서버 모드에서 이용할 수 있어요.
      </p>
    </div>
  )
}

/** 서버 모드의 이메일 로그인과 가입. */
function EmailForm({ kiosk, onSignedIn }: { kiosk: boolean; onSignedIn: () => void }) {
  const { auth } = useServices()
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nickname, setNickname] = useState('')
  const [error, setError] = useState<AppError | null>(null)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const joining = mode === 'sign-up'

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (running.current) return
    running.current = true
    setBusy(true)
    setError(null)
    try {
      const result = joining
        ? await auth.signUp({ email, password, nickname })
        : await auth.signIn({ kind: 'password', email, password })
      if (result.ok) onSignedIn()
      else setError(result.error)
    } catch {
      setError({ code: 'offline', message: '연결을 확인한 뒤 다시 시도해 주세요.' })
    } finally {
      if (kiosk) setPassword('')
      running.current = false
      setBusy(false)
    }
  }

  return (
    <div className="mt-6 max-w-sm">
      <div role="group" aria-label="로그인 또는 가입" className="flex gap-2">
        {(['sign-in', 'sign-up'] as const).map((id) => (
          <ChoiceButton
            key={id}
            selected={mode === id}
            disabled={busy}
            onClick={() => {
              setMode(id)
              setPassword('')
              setError(null)
            }}
          >
            {id === 'sign-in' ? '로그인' : '새로 가입'}
          </ChoiceButton>
        ))}
      </div>
      <form className="mt-5 grid gap-4" onSubmit={(event) => void submit(event)}>
        <Input
          label="이메일"
          type="email"
          required
          autoComplete={kiosk ? 'off' : 'email'}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Input
          label="비밀번호"
          type="password"
          required
          minLength={joining ? 6 : undefined}
          autoComplete={kiosk ? 'off' : joining ? 'new-password' : 'current-password'}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {joining && (
          <Input
            label="별명 (12자까지)"
            required
            maxLength={12}
            autoComplete="off"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
          />
        )}
        {joining && <p className="text-sm text-muted">실명, 학번, 전화번호는 받지 않아요.</p>}
        {error && (
          // 확인 메일 안내는 실패가 아니라서 오류 색을 쓰지 않는다.
          <p role="alert" className={error.code === 'not-signed-in' ? 'font-semibold' : 'font-semibold text-danger'}>
            {error.message}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? '확인하는 중' : joining ? '가입하기' : '로그인하기'}
        </Button>
      </form>
    </div>
  )
}

export default function AuthPage() {
  const { mode } = useServices()
  const state = useAuthState()
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [kiosk, setKiosk] = useState(readKiosk)
  const next = safeNext(params.get('next'))
  const locked = (location.state as { locked?: boolean } | null)?.locked === true

  // 잠그는 동안에는 별명이나 좌석 정보가 담긴 본문을 그리지 않는다.
  if (location.state?.locking === true) return <LockingScreen />

  const onSignedIn = () => {
    if (next) navigate(next, { replace: true })
  }

  return (
    <div className="mx-auto max-w-xl px-5 py-8 sm:px-6">
      <h1 className="text-3xl font-bold">계정</h1>
      {locked && state.status === 'signed-out' && (
        <p aria-live="polite" className="mt-4 rounded-xl bg-wood p-4 font-semibold">
          계정 화면을 잠갔어요. 좌석 이용은 그대로예요.
        </p>
      )}
      <KioskLock />

      {state.status === 'loading' ? (
        <p className="mt-6 text-muted">로그인 상태를 확인하고 있어요.</p>
      ) : state.status === 'signed-in' ? (
        <SignedIn member={state.member} kiosk={kiosk} />
      ) : mode === 'demo' ? (
        <DemoAccounts onSignedIn={onSignedIn} />
      ) : (
        <EmailForm kiosk={kiosk} onSignedIn={onSignedIn} />
      )}

      <label className="mt-8 flex min-h-11 items-center gap-3 border-t border-line pt-4">
        <input
          type="checkbox"
          checked={kiosk}
          onChange={(event) => {
            writeKiosk(event.target.checked)
            setKiosk(event.target.checked)
          }}
          className="size-5 shrink-0 accent-brand"
        />
        <span>
          이 기기는 함께 쓰는 키오스크예요
          <span className="block text-sm text-muted">예약·구매·이동을 마치면 {DONE_SECONDS}초 뒤 잠가요(예시 값). 좌석 이용은 유지돼요.</span>
        </span>
      </label>
    </div>
  )
}

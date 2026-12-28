import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useCurrentUse } from '@/app/currentUse'
import { PAGE_TITLES, PATHS } from '@/app/routes'
import { useAuthState } from '@/app/services'
import { Button } from '@/ui'
import { CurrentSeat } from './CurrentSeat'
import { useCommand } from './hooks'
import { NoSeat } from './NoSeat'
import { SignedOut } from './SignedOut'

const LINKS = [PATHS.experience, PATHS.noiseMap, PATHS.extras] as const

/** 로그인 상태와 이용 상태에 따라 보여 줄 내용을 고른다. */
function MySeat() {
  const auth = useAuthState()
  const { status, current, refresh } = useCurrentUse()
  const command = useCommand()
  const [notice, setNotice] = useState('')
  const noticeRef = useRef<HTMLParagraphElement>(null)

  // 버튼이 사라져도 초점을 잃지 않도록 결과 안내로 옮긴다.
  useEffect(() => {
    if (notice) noticeRef.current?.focus()
  }, [notice])

  const onStart = () => {
    setNotice('')
    command.clearError()
  }
  const onDone = (message: string) => {
    setNotice(message)
    void refresh()
  }

  function content() {
    if (auth.status === 'loading' || status === 'loading') {
      return <p className="mt-6 text-muted">이용 상태를 확인하고 있어요.</p>
    }
    if (auth.status === 'signed-out') {
      return <SignedOut message="로그인하면 내 좌석을 볼 수 있어요." />
    }
    const retry = status === 'error' && (
      <div role="alert" className="mt-6">
        <p className="mb-3">
          {current ? '연결이 끊겨 마지막으로 확인한 상태를 보여줘요.' : '이용 상태를 확인하지 못했어요.'}
        </p>
        <Button variant="secondary" onClick={() => void refresh()}>
          다시 확인하기
        </Button>
      </div>
    )
    return (
      <>
        {retry}
        {current ? (
          <CurrentSeat key={current.session.id} current={current} command={command} onStart={onStart} onDone={onDone} />
        ) : (
          !retry && <NoSeat memberId={auth.member.id} command={command} onStart={onStart} onDone={onDone} />
        )}
        <nav aria-label="함께 쓰는 화면" className="mt-10 flex flex-wrap gap-x-6 border-t border-line pt-3">
          {LINKS.map((path) => (
            <Link key={path} to={path} className="inline-flex min-h-11 items-center font-semibold text-brand underline">
              {PAGE_TITLES[path]}
            </Link>
          ))}
        </nav>
      </>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6">
      <h1 className="text-3xl font-bold">내 좌석</h1>
      <p
        ref={noticeRef}
        tabIndex={-1}
        aria-live="polite"
        className={notice ? 'mt-4 font-semibold text-brand-dark' : 'sr-only'}
      >
        {notice}
      </p>
      {content()}
    </div>
  )
}

export default function MySeatPage() {
  const auth = useAuthState()
  // 계정이 바뀌면 앞 사람의 안내와 오류를 버린다.
  return <MySeat key={auth.status === 'signed-in' ? auth.member.id : auth.status} />
}

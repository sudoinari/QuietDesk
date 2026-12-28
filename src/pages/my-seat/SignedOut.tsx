import { useAuthLink } from '@/app/next'
import { useServices } from '@/app/services'
import { ButtonLink } from '@/ui'

/** 로그인하지 않았을 때의 안내. 내 좌석, 이용 내역, 출입증, 관리 화면이 함께 쓴다. 로그인하면 이 화면으로 돌아온다. */
export function SignedOut({ message }: { message: string }) {
  const { mode } = useServices()
  const authLink = useAuthLink()

  return (
    <div className="mt-6">
      <p className="text-lg">{message}</p>
      <p className="mt-2 mb-5 text-muted">
        {mode === 'demo' ? '데모의 합성 계정을 골라 쓸 수 있어요.' : '이메일로 가입하거나 로그인할 수 있어요.'}
      </p>
      <ButtonLink to={authLink}>계정 열기</ButtonLink>
    </div>
  )
}

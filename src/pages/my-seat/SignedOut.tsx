import { PATHS } from '@/app/routes'
import { useServices } from '@/app/services'
import { ButtonLink } from '@/ui'

/** 로그인하지 않았을 때의 안내. 내 좌석과 이용 내역이 함께 쓴다. */
export function SignedOut({ message }: { message: string }) {
  const { mode } = useServices()

  // 가입·로그인 화면은 아직 없으므로, 계정 화면으로 가기 전에 그 사실을 알려 준다.
  return (
    <div className="mt-6">
      <p className="text-lg">{message}</p>
      <p className="mt-2 mb-5 text-muted">
        가입과 로그인은 <span>준비 중</span>이에요.
        {mode === 'demo' && ' 지금은 데모의 합성 계정을 골라 쓸 수 있어요.'}
      </p>
      <ButtonLink to={PATHS.auth}>계정 열기</ButtonLink>
    </div>
  )
}

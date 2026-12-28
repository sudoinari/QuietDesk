import { PATHS } from '@/app/routes'
import { useAuthState, useServices } from '@/app/services'
import { ButtonLink } from '@/ui'
import { SignedOut } from '../my-seat/SignedOut'
import { EntryPassSection } from './EntryPassSection'
import { FixedSeatSection } from './FixedSeatSection'
import { LockerSection } from './LockerSection'

/** 세 부가 기능은 features 설정으로 하나씩 끌 수 있다. 끄면 그 구역만 사라지고 예약과 이용은 그대로다. */
export default function ExtrasPage() {
  const auth = useAuthState()
  const { features, mode } = useServices()
  const anyOn = features.entryCode || features.fixedSeat || features.locker

  function content() {
    if (!anyOn) {
      return (
        <div className="mt-6">
          <p className="mb-4 text-lg">지금은 부가 기능을 모두 꺼 두었어요. 좌석 예약과 이용은 그대로 할 수 있어요.</p>
          <ButtonLink to={PATHS.mySeat}>내 좌석 열기</ButtonLink>
        </div>
      )
    }
    if (auth.status === 'loading') return <p className="mt-6 text-muted">로그인 상태를 확인하고 있어요.</p>
    if (auth.status === 'signed-out') return <SignedOut message="로그인하면 출입증, 고정석, 사물함을 쓸 수 있어요." />

    // 계정이 바뀌면 앞 사람의 QR, 선택, 안내를 버린다.
    const memberId = auth.member.id
    return (
      <div key={memberId} className="mt-8">
        {features.entryCode && <EntryPassSection memberId={memberId} />}
        {features.fixedSeat && <FixedSeatSection memberId={memberId} />}
        {features.locker && <LockerSection memberId={memberId} />}
        {mode === 'demo' && <p className="text-sm text-muted">데모의 좌석과 사물함 상태는 합성 예시 값이에요.</p>}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6">
      <h1 className="text-3xl font-bold">출입증과 사물함</h1>
      {content()}
    </div>
  )
}

import { Link } from 'react-router'
import { outingStatus } from '@/domain/session'
import { formatKstTime } from '@/lib/format'
import { useNow } from '@/pages/my-seat/hooks'
import { useCurrentUse } from './currentUse'
import { PATHS } from './routes'

/** 외출한 지 50분이 지나면 어느 화면에 있든 복귀 마감을 알려 준다. */
export function OutingNotice() {
  const { current } = useCurrentUse()
  const now = useNow(10_000)
  const outing = current && outingStatus(current.session, now)
  if (!outing?.shouldWarn) return null
  return (
    <p role="alert" className="bg-selected px-5 py-1 text-center font-semibold text-danger">
      외출한 지 50분이 지났어요. {formatKstTime(outing.returnDueAt)}까지 복귀해 주세요.{' '}
      <Link to={PATHS.mySeat} className="inline-flex min-h-11 items-center underline">
        내 좌석 열기
      </Link>
    </p>
  )
}

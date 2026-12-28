import { useCallback, useEffect } from 'react'
import { usePermission } from '@/app/currentUse'
import { PATHS } from '@/app/routes'
import { useAuthState, useServices } from '@/app/services'
import { MS_PER_MINUTE, ok } from '@/contracts'
import { zoneStatus } from '@/domain/extras'
import { ButtonLink } from '@/ui'
import { useLiveQuery } from '../my-seat/hooks'
import { SignedOut } from '../my-seat/SignedOut'
import { Dashboard } from './Dashboard'

/** 시간이 지나 바뀌는 숫자를 다시 읽는 간격. */
const RELOAD_MS = 30_000

/** 권한을 확인한 관리자에게만 그려진다. 그 전에는 집계를 읽지 않는다. */
function AdminData() {
  const { admin, reservations, measurements, lockers, clock } = useServices()
  const summary = useLiveQuery('admin-summary', () => admin.getSummary())
  const zones = useLiveQuery('admin-zones', async () => {
    const at = clock.now()
    const result = await reservations.listOccupancy({ startAt: at, endAt: at + MS_PER_MINUTE })
    return result.ok ? ok(zoneStatus(result.value, at)) : result
  })
  const shared = useLiveQuery('admin-measurements', () => measurements.listShared())
  const lockerStates = useLiveQuery('admin-lockers', () => lockers.listAvailability())

  const reloadSummary = summary.reload
  const reloadZones = zones.reload
  const reloadShared = shared.reload
  const reloadLockers = lockerStates.reload
  const reload = useCallback(() => {
    reloadSummary()
    reloadZones()
    reloadShared()
    reloadLockers()
  }, [reloadLockers, reloadShared, reloadSummary, reloadZones])

  useEffect(() => {
    const timer = window.setInterval(reload, RELOAD_MS)
    return () => window.clearInterval(timer)
  }, [reload])

  return (
    <Dashboard
      summary={summary.data}
      zones={zones.data}
      measurements={shared.data}
      rentedLockers={lockerStates.data?.filter((item) => item.state !== 'free').length ?? null}
      error={summary.error ?? zones.error ?? shared.error ?? lockerStates.error}
      onReload={reload}
    />
  )
}

export default function AdminPage() {
  const auth = useAuthState()
  const { mode } = useServices()
  const permission = usePermission('admin-summary')

  function content() {
    if (auth.status === 'loading') return <p className="mt-6 text-muted">로그인 상태를 확인하고 있어요.</p>
    if (auth.status === 'signed-out') return <SignedOut message="관리자 계정으로 로그인하면 좌석 현황을 볼 수 있어요." />
    if (!permission.allowed) {
      return (
        <div className="mt-6">
          <p className="text-lg">관리자만 볼 수 있어요.</p>
          {mode === 'demo' && <p className="mt-2 text-muted">데모에서는 ‘관리자’ 합성 계정을 고르면 볼 수 있어요.</p>}
          <ButtonLink className="mt-5" to={PATHS.auth}>
            계정 열기
          </ButtonLink>
        </div>
      )
    }
    return <AdminData key={auth.member.id} />
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6">
      <h1 className="text-3xl font-bold">관리</h1>
      {content()}
    </div>
  )
}

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Capability, CurrentUse, MemberId, PermissionDecision, UtcMs } from '@/contracts'
import { judgePermission } from '@/domain/permission'
import { useAuthState, useServices } from './services'

interface CurrentUseValue {
  readonly status: 'loading' | 'ready' | 'error'
  /** 이용 중이거나 외출 중인 내 이용. 없으면 null. */
  readonly current: CurrentUse | null
  /** 마지막으로 확인한 시각. 권한을 이 시각으로 판정한다. */
  readonly now: UtcMs
  readonly refresh: () => Promise<void>
}

const CurrentUseContext = createContext<CurrentUseValue | null>(null)

/** 이 이용에서 다음으로 권한이 바뀌는 시각. 이미 지난 시각은 뺀다. */
function nextDeadline(current: CurrentUse, now: UtcMs): UtcMs | null {
  const openOuting = current.session.outings.find((outing) => outing.returnedAt === null)
  const times = [current.session.endsAt, openOuting?.returnDueAt, current.speaker?.range.endAt].filter(
    (at): at is UtcMs => at !== undefined && at > now,
  )
  return times.length > 0 ? Math.min(...times) : null
}

/**
 * 모든 화면이 같은 이용 상태를 보게 한다.
 * 저장소가 바뀌거나, 창으로 돌아오거나, 마감 시각이 되면 다시 읽는다.
 */
export function CurrentUseProvider({ children }: { children: ReactNode }) {
  const { sessions, sync, audio, clock } = useServices()
  const auth = useAuthState()
  const memberId = auth.status === 'signed-in' ? auth.member.id : null

  const [loaded, setLoaded] = useState<{
    memberId: MemberId | null
    status: 'ready' | 'error'
    current: CurrentUse | null
  }>({ memberId: null, status: 'ready', current: null })
  const [now, setNow] = useState<UtcMs>(() => clock.now())
  const latestRequest = useRef(0)

  const refresh = useCallback(async () => {
    latestRequest.current += 1
    const request = latestRequest.current
    const result = memberId === null ? null : await sessions.getCurrent()
    // 늦게 도착한 예전 응답은 버린다.
    if (request !== latestRequest.current) return
    setNow(clock.now())
    setLoaded((previous) => {
      if (!result) return { memberId: null, status: 'ready', current: null }
      if (result.ok) return { memberId, status: 'ready', current: result.value }
      // 잠깐 연결이 끊겨도 마지막으로 확인한 같은 회원의 상태를 유지한다.
      return { memberId, status: 'error', current: previous.memberId === memberId ? previous.current : null }
    })
  }, [clock, memberId, sessions])

  useEffect(() => {
    void refresh()
    const unsubscribe = sync.subscribeChanges((event) => {
      if (event.audioStop) audio.stopAll(event.audioStop)
      void refresh()
    })
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      unsubscribe()
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [audio, refresh, sync])

  // 계정을 바꾼 직후 앞 사람의 이용 상태가 보이지 않게 한다.
  const isMine = loaded.memberId === memberId
  const current = isMine ? loaded.current : null
  const status: CurrentUseValue['status'] = isMine ? loaded.status : 'loading'

  // 이용 종료, 복귀 마감, 스피커 종료 시각에 소리를 멈추고 다시 확인한다.
  useEffect(() => {
    if (!current) return undefined
    const deadline = nextDeadline(current, now)
    if (deadline === null) return undefined
    const timer = window.setTimeout(
      () => {
        audio.stopAll('expired')
        setNow(clock.now())
        void refresh()
      },
      Math.max(0, deadline - clock.now()) + 10,
    )
    return () => window.clearTimeout(timer)
  }, [audio, clock, current, now, refresh])

  const value = useMemo(() => ({ status, current, now, refresh }), [current, now, refresh, status])
  return <CurrentUseContext.Provider value={value}>{children}</CurrentUseContext.Provider>
}

export function useCurrentUse(): CurrentUseValue {
  const value = useContext(CurrentUseContext)
  if (!value) throw new Error('CurrentUseProvider 안에서만 쓸 수 있습니다.')
  return value
}

/** 지금 회원이 이 기능을 쓸 수 있는지, 없다면 왜 안 되는지 알려 준다. */
export function usePermission(capability: Capability): PermissionDecision {
  const auth = useAuthState()
  const { current, now } = useCurrentUse()
  return judgePermission(capability, {
    now,
    member: auth.status === 'signed-in' ? auth.member : null,
    session: current?.session ?? null,
    speaker: current?.speaker ?? null,
  })
}

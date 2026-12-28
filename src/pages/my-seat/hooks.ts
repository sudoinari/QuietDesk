import { useCallback, useEffect, useRef, useState } from 'react'
import { useServices } from '@/app/services'
import { fail, type AppError, type RequestId, type Result, type UtcMs } from '@/contracts'

// 내 좌석과 이용 내역 화면이 함께 쓰는 도구: 흐르는 시각, 최신 자료 읽기, 버튼 한 번 처리.

/** 정한 간격마다 화면을 다시 그리고 지금 시각을 돌려준다. */
export function useNow(intervalMs = 1000): UtcMs {
  const { clock } = useServices()
  const [, setTick] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setTick((tick) => tick + 1), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])
  return clock.now()
}

interface Loaded<T> {
  readonly key: string
  readonly data: T | null
  readonly error: AppError | null
}

/**
 * 저장소에서 읽은 값. 다른 기기나 탭에서 바뀌거나 창으로 돌아오면 다시 읽는다.
 * key가 달라지면 예전 값을 버린다.
 */
export function useLiveQuery<T>(key: string, load: () => Promise<Result<T>>) {
  const { sync } = useServices()
  const [loaded, setLoaded] = useState<Loaded<T>>({ key, data: null, error: null })
  const loadRef = useRef(load)
  const latest = useRef(0)

  useEffect(() => {
    loadRef.current = load
  })

  const reload = useCallback(() => {
    latest.current += 1
    const request = latest.current
    void loadRef.current().then((result) => {
      // 늦게 도착한 예전 응답은 버린다.
      if (request !== latest.current) return
      setLoaded((previous) =>
        result.ok
          ? { key, data: result.value, error: null }
          : { key, data: previous.key === key ? previous.data : null, error: result.error },
      )
    })
  }, [key])

  useEffect(() => {
    reload()
    const unsubscribe = sync.subscribeChanges(reload)
    const onVisible = () => {
      if (document.visibilityState === 'visible') reload()
    }
    window.addEventListener('focus', onVisible)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      latest.current += 1
      unsubscribe()
      window.removeEventListener('focus', onVisible)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [reload, sync])

  const isCurrent = loaded.key === key
  return { data: isCurrent ? loaded.data : null, error: isCurrent ? loaded.error : null, reload }
}

function newRequestId(): RequestId {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/**
 * 상태를 바꾸는 버튼 처리.
 * 처리 중에는 다시 받지 않고, 결과를 모를 때(연결 끊김) 다시 누르면 같은 요청 번호를 써서 한 번만 처리되게 한다.
 */
export function useCommand() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AppError | null>(null)
  const running = useRef(false)
  const unconfirmed = useRef<{ action: string; requestId: RequestId } | null>(null)

  const run = useCallback(
    async <T>(action: string, send: (requestId: RequestId) => Promise<Result<T>>): Promise<Result<T> | null> => {
      if (running.current) return null
      running.current = true
      setBusy(true)
      setError(null)

      const requestId = unconfirmed.current?.action === action ? unconfirmed.current.requestId : newRequestId()
      let result: Result<T>
      try {
        result = await send(requestId)
      } catch {
        result = fail('unknown', '결과를 확인하지 못했어요. 다시 눌러도 한 번만 처리돼요.')
      }
      const unknown = !result.ok && (result.error.code === 'offline' || result.error.code === 'unknown')
      unconfirmed.current = unknown ? { action, requestId } : null

      running.current = false
      setBusy(false)
      if (!result.ok) setError(result.error)
      return result
    },
    [],
  )
  const clearError = useCallback(() => setError(null), [])
  return { busy, error, run, clearError }
}

export type Command = ReturnType<typeof useCommand>

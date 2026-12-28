import { useEffect, useMemo, useState } from 'react'
import { useServices } from '@/app/services'
import type { Placement } from '@/domain/acoustics'
import type { Experiment, Request, Settings } from './experiment'

export function useMedia(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia?.(query).matches ?? false)
  useEffect(() => {
    const media = window.matchMedia?.(query)
    const change = () => setMatches(media.matches)
    media?.addEventListener('change', change)
    return () => media?.removeEventListener('change', change)
  }, [query])
  return matches
}

// 공개 좌석 상태만 조회한다. 예약과 외출은 공용 음원 모듈에서 제외한다.
function useOccupied(enabled: boolean) {
  const { reservations, sync, clock } = useServices()
  const [placement, setPlacement] = useState<Placement | 'error'>()
  useEffect(() => {
    if (!enabled) return
    let version = 0
    let timer: number
    const refresh = async () => {
      const current = ++version
      window.clearTimeout(timer)
      const at = clock.now()
      try {
        const result = await reservations.listOccupancy({ startAt: at, endAt: at + 1 })
        if (current !== version) return
        if (!result.ok) throw new Error()
        const occupancy = result.value
        setPlacement({ mode: 'occupied', at, occupancy })
        const next = Math.min(at + 60000, ...occupancy.map(item => item.endAt).filter(end => end > at))
        timer = window.setTimeout(refresh, Math.max(1, next - clock.now()))
      } catch {
        if (current === version) setPlacement('error')
      }
    }
    void refresh()
    const unsubscribe = sync.subscribeChanges(refresh)
    return () => {
      version++
      unsubscribe()
      window.clearTimeout(timer)
      setPlacement(undefined)
    }
  }, [enabled, reservations, sync, clock])
  return placement
}

export function useExperiment(settings: Settings, mode: Placement['mode']) {
  const mobile = useMedia('(max-width: 767px)')
  const occupied = useOccupied(mode === 'occupied')
  const request = useMemo<Request | undefined>(() => {
    if (mode === 'occupied') {
      if (!occupied || occupied === 'error') return
      return { settings, placement: occupied, mobile }
    }
    const placement: Placement = mode === 'representative'
      ? { mode, seatIds: settings.representatives.slice(0, settings.count) }
      : { mode }
    return { settings, placement, mobile }
  }, [settings, mode, occupied, mobile])
  const [last, setLast] = useState<{ request: Request; result?: Experiment }>()

  useEffect(() => {
    if (!request) return
    let worker: Worker | undefined
    // 손잡이를 연속으로 움직이는 동안에는 마지막 조건만 계산한다.
    const timer = window.setTimeout(() => {
      try {
        worker = new Worker(new URL('./space.worker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = ({ data }: MessageEvent<Experiment>) => {
          setLast({ request, result: data })
          worker?.terminate()
        }
        worker.onerror = () => setLast({ request })
        worker.postMessage(request)
      } catch {
        setLast({ request })
      }
    }, mobile ? 250 : 90)
    // 새 조건이 들어오면 지난 계산이 뒤늦게 결과를 덮어쓰지 못하게 한다.
    return () => {
      window.clearTimeout(timer)
      worker?.terminate()
    }
  }, [request, mobile])

  const error = mode === 'occupied' && occupied === 'error' ? '사용 중인 좌석을 불러오지 못했습니다.'
    : last && last.request === request && !last.result ? '음파 계산을 시작하지 못했습니다. 브라우저의 Worker 설정을 확인하세요.' : ''
  return { result: error ? undefined : last?.result, pending: !error && (!request || last?.request !== request), error, request }
}

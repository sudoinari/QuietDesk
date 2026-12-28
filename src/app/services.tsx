import { createContext, useCallback, useContext, useSyncExternalStore, type ReactNode } from 'react'
import type { AppServices, AuthState, ConnectionState } from '@/contracts'

const ServicesContext = createContext<AppServices | null>(null)

/** 앱 전체에 저장소, 시계, 오디오 관리자를 나눠 준다. */
export function ServicesProvider({ services, children }: { services: AppServices; children: ReactNode }) {
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>
}

export function useServices(): AppServices {
  const services = useContext(ServicesContext)
  if (!services) throw new Error('ServicesProvider 안에서만 쓸 수 있습니다.')
  return services
}

/** 로그인 상태. 바뀌면 이 값을 쓰는 화면이 다시 그려진다. */
export function useAuthState(): AuthState {
  const { auth } = useServices()
  const subscribe = useCallback((listener: () => void) => auth.subscribe(listener), [auth])
  return useSyncExternalStore(subscribe, () => auth.getState())
}

/** 서버 연결 상태. 데모 모드에서는 항상 'local'이다. */
export function useConnection(): ConnectionState {
  const { sync } = useServices()
  const subscribe = useCallback((listener: () => void) => sync.subscribeConnection(listener), [sync])
  return useSyncExternalStore(subscribe, () => sync.getConnection())
}

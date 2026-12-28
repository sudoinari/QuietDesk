import { systemClock, type AppServices, type Clock, type FeatureFlags } from '@/contracts'
import { createAudioOccupancy } from '@/audio/occupancy'
import { pricingPolicy } from '@/domain/pricing'
import { createMemoryServices } from './memory/services'
import type { StateStorage } from './memory/store'

/** 부가 기능을 끄려면 false로 바꾼다. */
const FEATURES: FeatureFlags = { entryCode: true, fixedSeat: true, locker: true }

/** 합성 계정으로 동작하는 로컬 데모. 테스트에서는 시계와 저장 공간을 바꿔 넣는다. */
export function createDemoServices(options: { clock?: Clock; storage?: StateStorage | null } = {}): AppServices {
  return createMemoryServices({
    clock: options.clock ?? systemClock,
    storage: options.storage ?? null,
    audio: createAudioOccupancy(),
    features: FEATURES,
    pricing: pricingPolicy,
  })
}

/** 브라우저 설정에 따라 저장 공간 접근 자체가 막힐 수 있다. */
function browserStorage(): StateStorage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

/** 연결 정보가 모두 있으면 서버 모드, 없으면 데모 모드로 시작한다. */
export async function createServices(): Promise<AppServices> {
  const url = import.meta.env.VITE_SUPABASE_URL
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (url && anonKey) {
    // 서버 코드는 필요할 때만 내려받는다.
    const { createSupabaseServices } = await import('./supabase')
    const server = await createSupabaseServices(
      { url, anonKey },
      { clock: systemClock, audio: createAudioOccupancy(), features: FEATURES },
    )
    if (server) return server
  }
  return createDemoServices({ storage: browserStorage() })
}

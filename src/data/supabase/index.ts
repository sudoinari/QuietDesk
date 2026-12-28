import type { AppServices } from '@/contracts'

export interface SupabaseConfig {
  readonly url: string
  /** 브라우저에 공개되는 키. 관리자 키를 넣지 않는다. */
  readonly anonKey: string
}

export type SupabaseServicesOptions = Pick<AppServices, 'clock' | 'audio' | 'features'>

/**
 * 서버 모드 서비스를 만드는 자리. 아직 구현하지 않아 null을 돌려준다.
 * 구현한 뒤에는 연결에 실패하면 예외를 던진다. 조용히 데모로 바꾸면 가짜 예약을 진짜로 믿게 되기 때문이다.
 */
export async function createSupabaseServices(
  _config: SupabaseConfig,
  _options: SupabaseServicesOptions,
): Promise<AppServices | null> {
  return null
}

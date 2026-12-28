import type { UtcMs } from './common'
import type { Member } from './member'
import type { UsageSession } from './session'
import type { SpeakerRental } from './speaker'

export type Capability =
  // 누구나
  | 'product-intro' // 제품 소개
  | 'synthetic-waveform' // 합성 예시 파형
  | 'sound-preview' // 최대 10초 미리듣기
  | 'volume-target' // 연령별 음량 상한 버튼
  // 입실 중이고 스피커를 빌린 회원만
  | 'mic-analysis' // 마이크 분석
  | 'save-measurement' // 측정 요약 저장
  | 'continuous-sound' // 연속 집중 사운드
  // 관리자만
  | 'admin-summary'

export type DenyReason =
  | 'signed-out' // 로그인 필요
  | 'not-checked-in' // 입실 전이거나 이미 끝남
  | 'away' // 외출 중
  | 'no-speaker' // 스피커를 빌리지 않음
  | 'not-admin'

/** 판정에 필요한 현재 상태. 화면이 가진 값으로 만들며, 서버도 같은 조건을 다시 확인한다. */
export interface PermissionContext {
  readonly now: UtcMs
  readonly member: Member | null
  readonly session: UsageSession | null
  readonly speaker: SpeakerRental | null
}

export type PermissionDecision =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly reason: DenyReason }

/** 현재 회원이 어떤 기능을 쓸 수 있는지 판정한다. 구현은 src/domain/permission의 judgePermission이다. */
export type JudgePermission = (capability: Capability, context: PermissionContext) => PermissionDecision

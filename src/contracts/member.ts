import type { MemberId, UtcMs } from './common'

export type MemberRole = 'member' | 'admin'

/** 실명, 학번, 전화번호는 받지 않는다. 별명만 쓴다. */
export interface Member {
  readonly id: MemberId
  readonly nickname: string
  readonly role: MemberRole
  readonly createdAt: UtcMs
}

export type AuthState =
  | { readonly status: 'loading' } // 저장된 로그인을 확인하는 중
  | { readonly status: 'signed-out' }
  | { readonly status: 'signed-in'; readonly member: Member }

/** 데모에서 고를 수 있는 합성 계정. 실제 사람이 아니다. */
export interface DemoAccount {
  readonly id: MemberId
  readonly nickname: string
  readonly role: MemberRole
  readonly description: string
}

/** 데모 모드는 계정 고르기만, 서버 모드는 이메일과 비밀번호만 받는다. */
export type Credentials =
  | { readonly kind: 'demo'; readonly accountId: MemberId }
  | { readonly kind: 'password'; readonly email: string; readonly password: string }
  /** 구글 로그인 버튼이 돌려주는 ID 토큰 */
  | { readonly kind: 'google'; readonly credential: string }

export interface SignUpInput {
  readonly email: string
  readonly password: string
  readonly nickname: string
}

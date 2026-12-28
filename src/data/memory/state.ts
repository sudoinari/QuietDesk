import type {
  AudioStopReason,
  DemoAccount,
  EntryCode,
  LockerRental,
  MeasurementSummary,
  Member,
  MemberId,
  MockPayment,
  Pass,
  Reservation,
  ReservationId,
  SpeakerRental,
  UsageSession,
  UtcMs,
} from '@/contracts'

/** 저장 모양이 바뀌면 숫자를 올린다. 예전 모양의 저장값은 버리고 새로 시작한다. */
export const STATE_VERSION = 2

export interface StoredEntryCode extends EntryCode {
  readonly memberId: MemberId
  readonly reservationId: ReservationId
  readonly usedAt: UtcMs | null
}

/**
 * 데모 저장소의 모든 자료.
 * 배열을 직접 고치지 않고 새 배열로 바꾼다. 그래서 실패한 요청은 원래 상태를 건드리지 않는다.
 */
export interface DemoState {
  version: number
  /** 이 데모를 처음 만든 시각 */
  createdAt: UtcMs
  /** 마이크와 소리를 멈춰야 했던 횟수와 마지막 이유. 다른 탭이 이 수를 보고 함께 멈춘다. */
  stops: { readonly count: number; readonly reason: AudioStopReason | null }
  nextNumber: number
  signedInId: MemberId | null
  members: readonly Member[]
  passes: readonly Pass[]
  reservations: readonly Reservation[]
  sessions: readonly UsageSession[]
  speakers: readonly SpeakerRental[]
  payments: readonly MockPayment[]
  lockers: readonly LockerRental[]
  measurements: readonly MeasurementSummary[]
  entryCodes: readonly StoredEntryCode[]
  /** 이미 처리한 요청과 그 결과. 같은 요청이 다시 오면 이 결과를 돌려준다. */
  processed: Readonly<Record<string, unknown>>
}

/** 화면에서 고를 수 있는 합성 계정. */
export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  { id: 'demo-sky', nickname: '하늘', role: 'member', description: '이용권이 없는 새 회원' },
  { id: 'demo-sea', nickname: '바다', role: 'member', description: '50시간 충전권과 지난 이용 2건이 있는 회원' },
  { id: 'demo-admin', nickname: '관리자', role: 'admin', description: '좌석 현황을 보는 관리자' },
]

/** 새 번호를 만든다. 데모 안에서만 쓰는 순번이다. */
export function takeId(draft: DemoState, prefix: string): string {
  const id = `${prefix}-${draft.nextNumber}`
  draft.nextNumber += 1
  return id
}

/** 목록에서 번호가 같은 항목만 일부 칸을 바꾼 새 목록을 만든다. */
export function patchById<T extends { readonly id: string }>(list: readonly T[], id: string, patch: Partial<T>): readonly T[] {
  return list.map((item) => (item.id === id ? { ...item, ...patch } : item))
}

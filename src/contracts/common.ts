// 모든 계약이 함께 쓰는 기본 단위와 결과 타입.

/** 시각. UTC 기준 1970-01-01부터 센 밀리초다. 화면에 보일 때만 한국 시간으로 바꾼다. */
export type UtcMs = number
/** 시간 길이. 분 단위 정수. */
export type Minutes = number
/** 금액. 원 단위 정수. */
export type Won = number

export type MemberId = string
export type ReservationId = string
export type SessionId = string
export type PassId = string
export type PaymentId = string
export type SpeakerRentalId = string
export type MeasurementId = string

/** 버튼을 한 번 누를 때마다 새로 만드는 값. 같은 값으로 다시 요청하면 한 번만 처리한다. */
export type RequestId = string

export const MS_PER_MINUTE = 60_000
export const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE

/** 이용 구간. 시작 시각은 포함하고 끝 시각은 포함하지 않는다. */
export interface TimeRange {
  readonly startAt: UtcMs
  readonly endAt: UtcMs
}

/** 두 구간이 겹치는지 본다. 앞 구간의 끝과 뒤 구간의 시작이 같으면 겹치지 않는다. */
export function rangesOverlap(a: TimeRange, b: TimeRange): boolean {
  return a.startAt < b.endAt && b.startAt < a.endAt
}

/** 어떤 시각이 구간 안에 있는지 본다. */
export function rangeContains(range: TimeRange, at: UtcMs): boolean {
  return range.startAt <= at && at < range.endAt
}

/** 구간의 길이(분). 초가 남으면 소수로 나오므로 요금 계산 전에 규칙에 맞게 올리거나 거절한다. */
export function rangeMinutes(range: TimeRange): number {
  return (range.endAt - range.startAt) / MS_PER_MINUTE
}

export type ErrorCode =
  | 'not-signed-in' // 로그인하지 않음
  | 'forbidden' // 권한 없음
  | 'not-found' // 대상이 없거나 내 것이 아님
  | 'invalid-input' // 시간 단위나 좌석 번호가 잘못됨
  | 'invalid-state' // 지금 상태에서 할 수 없는 동작
  | 'seat-taken' // 다른 이용과 겹침
  | 'member-overlap' // 내 다른 예약과 겹침
  | 'price-changed' // 화면의 금액과 저장소가 다시 계산한 금액이 다름
  | 'payment-failed' // 모의 결제 실패
  | 'pass-not-usable' // 만료, 다른 좌석의 고정석권, 사물함 이용권 등
  | 'insufficient-balance' // 이용권 잔액 부족
  | 'limit-exceeded' // 전체 12시간 초과 등
  | 'locker-taken' // 이미 대여 중인 사물함
  | 'feature-disabled' // 꺼 둔 기능
  | 'offline' // 서버에 연결되지 않음
  | 'unknown'

export interface AppError {
  readonly code: ErrorCode
  /** 화면에 그대로 보여도 되는 한국어 문장. 개인정보나 내부 오류를 넣지 않는다. */
  readonly message: string
}

/** 저장소는 예상한 실패를 예외로 던지지 않고 이 타입으로 돌려준다. */
export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: AppError }

export function ok<T>(value: T): Result<T> {
  return { ok: true, value }
}

export function fail(code: ErrorCode, message: string): Result<never> {
  return { ok: false, error: { code, message } }
}

export type Unsubscribe = () => void

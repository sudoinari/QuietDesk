import { fail, ok, type ErrorCode, type Result } from '@/contracts'

// DB 함수를 부르고, 실패를 앱의 오류 코드로 바꾼다.

/** DB 함수 하나를 부른다. 성공하면 함수가 돌려준 JSON이 그대로 들어 있다. */
export type Rpc = (name: string, args?: Readonly<Record<string, unknown>>) => Promise<Result<unknown>>

export interface RpcFailure {
  /** Postgres나 Supabase가 붙인 오류 번호 */
  readonly code: string
  readonly message: string
  readonly details: string | null
  /** HTTP 상태. 서버에 닿지 못했으면 0. */
  readonly status: number
}

/** 실제 통신. 앱에서는 Supabase, 테스트에서는 격리 DB(PGlite)를 넣는다. */
export type RpcTransport = (
  name: string,
  args: Readonly<Record<string, unknown>>,
) => Promise<{ readonly data: unknown; readonly failure: RpcFailure | null }>

/** SQL의 private.reject가 쓰는 오류 번호. 이때만 서버의 문장을 화면에 그대로 보여 준다. */
const EXPECTED_REJECTION = 'QD001'

/** 서버가 보낼 수 있는 코드. ErrorCode에 코드가 늘면 타입 오류로 알려 준다. */
const ERROR_CODES: Readonly<Record<ErrorCode, true>> = {
  'not-signed-in': true,
  forbidden: true,
  'not-found': true,
  'invalid-input': true,
  'invalid-state': true,
  'seat-taken': true,
  'member-overlap': true,
  'price-changed': true,
  'payment-failed': true,
  'pass-not-usable': true,
  'insufficient-balance': true,
  'limit-exceeded': true,
  'locker-taken': true,
  'feature-disabled': true,
  offline: true,
  unknown: true,
}

function isErrorCode(value: string | null): value is ErrorCode {
  return value !== null && Object.hasOwn(ERROR_CODES, value)
}

/** 두 요청이 서로를 기다리다 DB가 하나를 취소한 경우. 바뀐 것이 없으므로 다시 보내도 된다. */
function wasInterrupted(failure: RpcFailure): boolean {
  return failure.code === '40P01' || failure.code === '40001'
}

/** 예상하지 못한 오류의 원문에는 내부 정보가 있을 수 있어 화면용 문장으로 바꾼다. */
export function toAppError({ code, message, details, status }: RpcFailure): Result<never> {
  if (code === EXPECTED_REJECTION && isErrorCode(details)) return fail(details, message)
  if (status === 0 || status === 502 || status === 503 || status === 504) {
    return fail('offline', '서버에 연결되지 않았어요. 연결을 확인하고 다시 시도해 주세요.')
  }
  if (status === 401) return fail('not-signed-in', '로그인이 필요해요.')
  if (code === '42501') return fail('forbidden', '권한이 없어요.')
  // 22로 시작하는 번호는 숫자나 번호의 모양이 잘못됐다는 뜻이다.
  if (code.startsWith('22')) return fail('invalid-input', '입력한 값이 올바르지 않아요.')
  return fail('unknown', '요청을 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.')
}

export function createRpc(send: RpcTransport): Rpc {
  return async (name, args = {}) => {
    let { data, failure } = await send(name, args)
    // 같은 요청 번호로 보내므로 다시 보내도 두 번 처리되지 않는다.
    if (failure && wasInterrupted(failure)) ({ data, failure } = await send(name, args))
    return failure ? toAppError(failure) : ok(data)
  }
}

import {
  MAX_USE_MINUTES,
  MS_PER_MINUTE,
  USE_STEP_MINUTES,
  fail,
  ok,
  rangeMinutes,
  type CurrentUse,
  type ErrorCode,
  type ExtensionLimit,
  type ExtensionRequest,
  type Minutes,
  type Pass,
  type Result,
  type TimeRange,
  type UtcMs,
} from '@/contracts'
import { availableMinutes } from '@/domain/pricing'
import { formatMinutes } from '@/lib/format'
import { requireActive } from './lifecycle'

// 얼마나 더 앉을 수 있는지 구하고 종료 시각을 늦춘다. 금액은 src/domain/pricing이 계산한다.

export interface ExtensionContext {
  /** 지금 좌석의 다른 예약, 다른 회원의 고정석 기간, 내 다른 예약. 이번 예약은 넣지 않는다. */
  readonly blocks: readonly TimeRange[]
  /** 좌석 요금을 낸 이용권. 모의 결제로 냈으면 null. */
  readonly pass: Pass | null
  /** 같은 이용권을 쓰는 다른 예약이 잡아 둔 시간. 이번 예약은 넣지 않는다. */
  readonly heldMinutes: Minutes
}

type LimitReason = ExtensionLimit['limitedBy']

const LIMIT_ERROR: Readonly<Record<LimitReason, { code: ErrorCode; why: string }>> = {
  'max-use': { code: 'limit-exceeded', why: '전체 이용은 12시간까지예요.' },
  'next-reservation': { code: 'seat-taken', why: '다음 예약이 있어요.' },
  'pass-expiry': { code: 'pass-not-usable', why: '이용권 만료 시각을 넘을 수 없어요.' },
  'pass-balance': { code: 'insufficient-balance', why: '이용권에 남은 시간이 부족해요.' },
}

/** 연장할 수 있는 최대 시간(30분 단위). 여러 제한 가운데 가장 이른 시각이 이유가 된다. */
export function extensionLimit(
  current: CurrentUse,
  context: ExtensionContext,
  now: UtcMs,
): Result<ExtensionLimit> {
  const active = requireActive(current, now)
  if (!active.ok) return active
  const { reservation } = current
  const { funding, range } = reservation
  const { pass } = context
  if (funding.kind === 'pass' && funding.passId !== pass?.id) {
    return fail('pass-not-usable', '예약에 쓴 이용권을 확인할 수 없어요.')
  }

  // 늦게 입실했어도 12시간은 예약 시작부터 센다. 요금도 같은 기준으로 계산한다.
  const limits: { endAt: UtcMs; by: LimitReason }[] = [
    { endAt: range.startAt + MAX_USE_MINUTES * MS_PER_MINUTE, by: 'max-use' },
  ]
  for (const block of context.blocks) {
    if (block.endAt > range.endAt) limits.push({ endAt: block.startAt, by: 'next-reservation' })
  }
  if (funding.kind === 'pass' && pass) {
    limits.push({ endAt: pass.expiresAt, by: 'pass-expiry' })
    const spare = availableMinutes(pass, context.heldMinutes + rangeMinutes(range))
    if (spare !== null) limits.push({ endAt: range.endAt + spare * MS_PER_MINUTE, by: 'pass-balance' })
  }

  const tightest = limits.reduce((a, b) => (b.endAt < a.endAt ? b : a))
  const steps = Math.floor((tightest.endAt - range.endAt) / (USE_STEP_MINUTES * MS_PER_MINUTE))
  return ok({ maxAddMinutes: Math.max(0, steps) * USE_STEP_MINUTES, limitedBy: tightest.by })
}

/**
 * 종료 시각을 늦춘다. 거절할 때는 이유와 가능한 최대 시간을 문장에 담는다.
 * 낸 금액(seatAmountWon, amountWon)은 결제를 마친 저장소가 따로 더한다.
 */
export function extendUse(
  current: CurrentUse,
  request: ExtensionRequest,
  context: ExtensionContext,
  now: UtcMs,
): Result<CurrentUse> {
  const limit = extensionLimit(current, context, now)
  if (!limit.ok) return limit
  const { session, reservation, speaker } = current
  const { addMinutes, extendSpeaker } = request
  const { maxAddMinutes, limitedBy } = limit.value

  if (session.state !== 'in-use') return fail('invalid-state', '외출에서 돌아온 뒤 연장할 수 있어요.')
  if (!Number.isInteger(addMinutes) || addMinutes <= 0 || addMinutes % USE_STEP_MINUTES !== 0) {
    return fail('invalid-input', '연장 시간은 30분 단위로 골라 주세요.')
  }
  if (addMinutes > maxAddMinutes) {
    const { code, why } = LIMIT_ERROR[limitedBy]
    const possible =
      maxAddMinutes > 0 ? `최대 ${formatMinutes(maxAddMinutes)}까지 연장할 수 있어요.` : '지금은 연장할 수 없어요.'
    return fail(code, `${why} ${possible}`)
  }

  const endAt = reservation.range.endAt + addMinutes * MS_PER_MINUTE
  let nextSpeaker = speaker
  if (extendSpeaker) {
    if (!speaker || speaker.status !== 'active' || now >= speaker.range.endAt) {
      return fail('invalid-state', '빌린 스피커가 없어요.')
    }
    nextSpeaker = { ...speaker, range: { ...speaker.range, endAt } }
  }
  return ok({
    session: { ...session, endsAt: endAt },
    reservation: { ...reservation, range: { ...reservation.range, endAt } },
    speaker: nextSpeaker,
  })
}

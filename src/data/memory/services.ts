import {
  LOCKER_COUNT,
  MS_PER_DAY,
  MS_PER_MINUTE,
  SEATS,
  START_GRACE_MINUTES,
  USE_STEP_MINUTES,
  fail,
  isSeatId,
  ok,
  rangeMinutes,
  rangesOverlap,
  type AppServices,
  type AuthState,
  type CurrentUse,
  type ExtensionQuote,
  type ExtensionRequest,
  type MemberId,
  type MockPayment,
  type PaidCommand,
  type PaymentPurpose,
  type PriceQuote,
  type QuoteRequest,
  type Reservation,
  type ReservationId,
  type Result,
  type SeatOccupancyState,
  type SpeakerRental,
  type UtcMs,
} from '@/contracts'
import { judgePermission } from '@/domain/permission'
import { extensionPrice, findProduct, pricingPolicy, purchasePass } from '@/domain/pricing'
import * as rules from '@/domain/session'
import {
  checkDuration,
  checkPass,
  endSpeakers,
  extensionLimit,
  fundingPass,
  isHolding,
  isSeatFree,
  saveEnded,
  seatBlocks,
} from './rules'
import { createSeedState } from './seed'
import { DEMO_ACCOUNTS, patchById, takeId, type DemoState } from './state'
import { createMemoryStore, type StateStorage, type Transaction } from './store'

const SCHOOL_DOMAIN = 'jungsan.hs.kr'
const ENTRY_CODE_VALID_MS = 60_000 // 출입 코드는 60초만 유효하다.

/** 학생 주소는 `입학년도-학번`(예: 26-10310 → 1학년 3반 10번)이고, 영문이 들어간 주소는 선생님이다. */
function classLabel(local: string): string | null {
  const id = /^\d{2}-(\d)(\d{2})(\d{2})$/.exec(local)
  if (id) return `${id[1]}학년 ${Number(id[2])}반 ${Number(id[3])}번`
  return /[a-z]/i.test(local) ? '선생님' : null
}

/**
 * 구글 ID 토큰에서 학교 계정(@jungsan.hs.kr)인지 확인하고 계정 번호만 읽는다.
 * 서버가 없어 서명은 확인하지 않는 데모용 검사다.
 */
function googleAccount(token: string): { sub: string; label: string | null } | null {
  try {
    const body = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const claims = JSON.parse(atob(body)) as { sub?: unknown; email?: unknown; email_verified?: unknown }
    const school = typeof claims.email === 'string' && claims.email.toLowerCase().endsWith(`@${SCHOOL_DOMAIN}`)
    if (!school || claims.email_verified !== true) return null
    if (typeof claims.sub !== 'string' || !/^\d+$/.test(claims.sub)) return null
    return { sub: claims.sub, label: classLabel((claims.email as string).split('@')[0]) }
  } catch {
    return null
  }
}

export interface MemoryServicesOptions extends Pick<AppServices, 'clock' | 'audio' | 'features'> {
  readonly storage: StateStorage | null
}

/** 예측할 수 없는 일회용 코드. 회원 정보에서 만들지 않는다. */
function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** 이용 중이거나 외출 중인 이용을 예약, 스피커와 함께 찾는다. */
function findCurrent(state: DemoState, memberId: MemberId): CurrentUse | null {
  const session = state.sessions.find((item) => item.memberId === memberId && item.endedAt === null)
  const reservation = state.reservations.find((item) => item.id === session?.reservationId)
  if (!session || !reservation) return null
  return { session, reservation, speaker: findSpeaker(state, reservation.id) }
}

function findSpeaker(state: DemoState, reservationId: ReservationId): SpeakerRental | null {
  return state.speakers.find((item) => item.reservationId === reservationId && item.status === 'active') ?? null
}

/** 이용 중인 좌석에서 하는 동작의 공통 확인. */
function requireCurrent(tx: Transaction): Result<CurrentUse> {
  const current = findCurrent(tx.draft, tx.member.id)
  return current ? ok(current) : fail('invalid-state', '지금 이용 중인 좌석이 없어요.')
}

/** 규칙이 돌려준 새 이용을 저장하고, 저장된 값을 다시 읽어 돌려준다. */
function saveCurrent(tx: Transaction, next: Result<CurrentUse>): Result<CurrentUse> {
  if (!next.ok) return next
  const { session, reservation } = next.value
  tx.draft.sessions = patchById(tx.draft.sessions, session.id, session)
  tx.draft.reservations = patchById(tx.draft.reservations, reservation.id, reservation)
  return requireCurrent(tx)
}

/** 화면이 보여 준 금액을 확인하고 모의 결제를 기록한다. 0원이면 결제 기록을 만들지 않는다. */
function payMock(
  tx: Transaction,
  command: PaidCommand,
  amountWon: number,
  purpose: PaymentPurpose,
  reservationId: ReservationId | null,
): Result<null> {
  if (command.expectedTotalWon !== amountWon) {
    return fail('price-changed', '금액이 바뀌었어요. 새 금액을 확인해 주세요.')
  }
  if (amountWon === 0) return ok(null)
  if (command.payment !== 'approve') return fail('payment-failed', '결제가 완료되지 않았어요.')

  const payment: MockPayment = {
    id: takeId(tx.draft, 'payment'),
    memberId: tx.member.id,
    requestId: command.requestId,
    purpose,
    amountWon,
    status: 'approved',
    reservationId,
    createdAt: tx.now,
    isMock: true,
  }
  tx.draft.payments = [...tx.draft.payments, payment]
  return ok(null)
}

/** 합성 계정과 메모리 저장소로 모든 서비스를 만든다. */
export function createMemoryServices(options: MemoryServicesOptions): AppServices {
  const { clock, audio, features, storage } = options
  const store = createMemoryStore({
    clock,
    storage,
    createInitialState: (now) => createSeedState(now, pricingPolicy),
  })

  /** 로그인한 회원의 자료만 읽는다. */
  function readMine<T>(select: (state: DemoState, memberId: MemberId, now: UtcMs) => Result<T>): Result<T> {
    const state = store.read()
    const member = store.currentMember()
    return member ? select(state, member.id, clock.now()) : fail('not-signed-in', '로그인이 필요해요.')
  }

  // ---- 금액 계산: 요금표는 src/domain/pricing 하나만 쓴다 ----

  function quoteReservation(request: QuoteRequest): Result<PriceQuote> {
    const minutes = checkDuration(request.range)
    if (!minutes.ok) return minutes
    const seat = request.funding.kind === 'pass' ? ok(0) : pricingPolicy.seatPrice(minutes.value)
    if (!seat.ok) return seat
    const speaker = request.withSpeaker ? pricingPolicy.speakerPrice(minutes.value) : ok(0)
    if (!speaker.ok) return speaker
    return ok({
      minutes: minutes.value,
      seatAmountWon: seat.value,
      speakerAmountWon: speaker.value,
      totalWon: seat.value + speaker.value,
    })
  }

  function quoteSpeakerAdd(
    state: DemoState,
    memberId: MemberId,
    reservationId: ReservationId,
    now: UtcMs,
  ): Result<PriceQuote & { reservation: Reservation; startAt: UtcMs }> {
    const reservation = state.reservations.find((item) => item.id === reservationId && item.memberId === memberId)
    if (!reservation) return fail('not-found', '예약을 찾을 수 없어요.')
    if (!isHolding(reservation)) return fail('invalid-state', '이미 끝난 예약이에요.')
    if (findSpeaker(state, reservationId)) return fail('invalid-state', '이미 스피커를 빌렸어요.')

    // 이미 이용 중이면 남은 시간만 30분 단위로 올려 계산한다.
    const startAt = Math.max(now, reservation.range.startAt)
    const left = rangeMinutes({ startAt, endAt: reservation.range.endAt })
    const minutes = Math.ceil(left / USE_STEP_MINUTES) * USE_STEP_MINUTES
    const price = pricingPolicy.speakerPrice(minutes)
    if (!price.ok) return price
    return ok({
      minutes,
      seatAmountWon: 0,
      speakerAmountWon: price.value,
      totalWon: price.value,
      reservation,
      startAt,
    })
  }

  function quoteExtend(
    state: DemoState,
    current: CurrentUse,
    request: ExtensionRequest,
    now: UtcMs,
  ): Result<ExtensionQuote> {
    const { reservation, session, speaker } = current
    if (session.state !== 'in-use') return fail('invalid-state', '외출에서 돌아온 뒤 연장할 수 있어요.')
    if (!Number.isInteger(request.addMinutes) || request.addMinutes <= 0 || request.addMinutes % USE_STEP_MINUTES !== 0) {
      return fail('invalid-input', '연장 시간은 30분 단위로 골라 주세요.')
    }

    const limit = extensionLimit(state, current, now)
    if (!limit.ok) return limit
    if (request.addMinutes > limit.value.maxAddMinutes) {
      // 서버 함수와 같은 문장을 돌려준다.
      switch (limit.value.limitedBy) {
        case 'max-use':
          return fail('limit-exceeded', '전체 이용은 12시간까지예요.')
        case 'next-reservation':
          return fail('seat-taken', '다음 예약이 있어 그만큼 연장할 수 없어요.')
        case 'pass-expiry':
          return fail('pass-not-usable', '이용권 만료 시각을 넘을 수 없어요.')
        case 'pass-balance':
          return fail('insufficient-balance', '이용권에 남은 시간이 부족해요.')
      }
    }

    const newEndAt = reservation.range.endAt + request.addMinutes * MS_PER_MINUTE
    let seatAmountWon = 0
    if (reservation.funding.kind === 'mock-payment') {
      const extra = extensionPrice(rangeMinutes(reservation.range), request.addMinutes, reservation.seatAmountWon)
      if (!extra.ok) return extra
      seatAmountWon = extra.value
    }

    let speakerAmountWon = 0
    if (request.extendSpeaker) {
      if (!speaker) return fail('invalid-state', '빌린 스피커가 없어요.')
      const extra = rangeMinutes({ startAt: speaker.range.endAt, endAt: newEndAt })
      const price = pricingPolicy.speakerPrice(Math.ceil(extra / USE_STEP_MINUTES) * USE_STEP_MINUTES)
      if (!price.ok) return price
      speakerAmountWon = price.value
    }
    return ok({ newEndAt, seatAmountWon, speakerAmountWon, totalWon: seatAmountWon + speakerAmountWon })
  }

  // ---- 로그인 ----

  function readAuthState(): AuthState {
    const member = store.currentMember()
    return member ? { status: 'signed-in', member } : { status: 'signed-out' }
  }
  const idOf = (state: AuthState) => (state.status === 'signed-in' ? state.member.id : null)
  let authState = readAuthState()
  const authListeners = new Set<() => void>()
  // 이 탭이든 다른 탭이든 계정이 바뀌면 화면의 로그인 상태도 바꾼다.
  store.subscribe(() => {
    const next = readAuthState()
    if (idOf(next) === idOf(authState)) return
    authState = next
    authListeners.forEach((listener) => listener())
  })

  return {
    mode: 'demo',
    clock,
    audio,
    features,

    auth: {
      demoAccounts: DEMO_ACCOUNTS,
      getState: () => authState,
      subscribe(listener) {
        authListeners.add(listener)
        return () => {
          authListeners.delete(listener)
        }
      },
      async signIn(credentials) {
        if (credentials.kind === 'google') {
          // 구글 계정은 이 브라우저에서만 쓰는 데모 회원이 된다. 이름과 이메일은 저장하지 않는다.
          const account = googleAccount(credentials.credential)
          if (!account) return fail('invalid-input', `학교 구글 계정(@${SCHOOL_DOMAIN})으로만 로그인할 수 있어요.`)
          const id = `google-${account.sub}`
          if (!store.read().members.some((item) => item.id === id)) {
            store.addMember({ id, nickname: account.label ?? `구글${account.sub.slice(-4)}`, role: 'member', createdAt: clock.now() })
          }
          store.setSignedIn(id)
          const joined = store.currentMember()
          return joined ? ok(joined) : fail('unknown', '로그인하지 못했어요.')
        }
        // 데모에서는 실제 이메일과 비밀번호를 받지 않는다.
        if (credentials.kind !== 'demo') return fail('invalid-input', '목록에서 계정을 골라 주세요.')
        const account = DEMO_ACCOUNTS.find((item) => item.id === credentials.accountId)
        if (!account) return fail('not-found', '없는 계정이에요.')
        store.setSignedIn(account.id)
        const member = store.currentMember()
        return member ? ok(member) : fail('not-found', '없는 계정이에요.')
      },
      async signUp() {
        return fail('invalid-state', '목록에서 계정을 골라 주세요.')
      },
      async signOut() {
        store.setSignedIn(null)
        return ok(undefined)
      },
    },

    reservations: {
      async listOccupancy(range) {
        const state = store.read()
        const awayIds = new Set(state.sessions.filter((item) => item.state === 'away').map((item) => item.reservationId))
        const stateOf = (item: Reservation): SeatOccupancyState => {
          if (item.status === 'confirmed') return 'reserved'
          return awayIds.has(item.id) ? 'away' : 'in-use'
        }
        const reserved = state.reservations
          .filter((item) => isHolding(item) && rangesOverlap(item.range, range))
          .map((item) => ({ seatId: item.seatId, ...item.range, state: stateOf(item) }))
        const fixed = state.passes.flatMap((pass) =>
          pass.kind === 'fixed-seat' &&
          pass.seatId !== null &&
          rangesOverlap({ startAt: pass.purchasedAt, endAt: pass.expiresAt }, range)
            ? [{ seatId: pass.seatId, startAt: pass.purchasedAt, endAt: pass.expiresAt, state: 'fixed' as const }]
            : [],
        )
        return ok([...reserved, ...fixed])
      },

      async listMine() {
        return readMine((state, memberId) =>
          ok(
            state.reservations
              .filter((item) => item.memberId === memberId)
              .toSorted((a, b) => b.range.startAt - a.range.startAt),
          ),
        )
      },

      async quote(request) {
        return quoteReservation(request)
      },

      async confirm(command) {
        return store.transact('reservation.confirm', command.requestId, (tx) => {
          const { draft, now, member } = tx
          const { seatId, range, funding } = command
          if (!isSeatId(seatId)) return fail('invalid-input', '없는 좌석이에요.')
          const quote = quoteReservation(command)
          if (!quote.ok) return quote
          if (range.startAt < now - START_GRACE_MINUTES * MS_PER_MINUTE) {
            return fail('invalid-input', '지난 시각은 예약할 수 없어요.')
          }
          if (!isSeatFree(draft, seatId, range, member.id)) {
            return fail('seat-taken', '방금 다른 이용이 잡힌 자리예요. 다른 자리를 골라 주세요.')
          }
          const overlapsMine = draft.reservations.some(
            (item) => item.memberId === member.id && isHolding(item) && rangesOverlap(item.range, range),
          )
          if (overlapsMine) return fail('member-overlap', '같은 시간에 이미 예약이 있어요.')
          if (funding.kind === 'pass') {
            const pass = checkPass(draft, funding.passId, member.id, range, seatId)
            if (!pass.ok) return pass
          }

          const reservation: Reservation = {
            id: takeId(draft, 'reservation'),
            memberId: member.id,
            seatId,
            range: { startAt: range.startAt, endAt: range.endAt },
            status: 'confirmed',
            funding,
            seatAmountWon: quote.value.seatAmountWon,
            createdAt: now,
          }
          const purpose: PaymentPurpose =
            quote.value.seatAmountWon === 0 ? 'speaker' : command.withSpeaker ? 'seat-and-speaker' : 'seat'
          const paid = payMock(tx, command, quote.value.totalWon, purpose, reservation.id)
          if (!paid.ok) return paid

          draft.reservations = [...draft.reservations, reservation]
          if (command.withSpeaker) {
            const speaker: SpeakerRental = {
              id: takeId(draft, 'speaker'),
              memberId: member.id,
              reservationId: reservation.id,
              range: reservation.range,
              amountWon: quote.value.speakerAmountWon,
              status: 'active',
            }
            draft.speakers = [...draft.speakers, speaker]
          }
          return ok(reservation)
        })
      },

      async cancel(command) {
        return store.transact('reservation.cancel', command.requestId, ({ draft, member }) => {
          const reservation = draft.reservations.find(
            (item) => item.id === command.reservationId && item.memberId === member.id,
          )
          if (!reservation) return fail('not-found', '예약을 찾을 수 없어요.')
          if (reservation.status !== 'confirmed') return fail('invalid-state', '입실 전 예약만 취소할 수 있어요.')
          const cancelled: Reservation = { ...reservation, status: 'cancelled' }
          draft.reservations = patchById(draft.reservations, reservation.id, cancelled)
          draft.payments = draft.payments.map((item) =>
            item.reservationId === reservation.id ? { ...item, status: 'cancelled' } : item,
          )
          endSpeakers(draft, reservation.id)
          return ok(cancelled)
        })
      },
    },

    sessions: {
      async getCurrent() {
        return readMine((state, memberId) => ok(findCurrent(state, memberId)))
      },

      async listMine() {
        return readMine((state, memberId) =>
          ok(
            state.sessions.filter((item) => item.memberId === memberId).toSorted((a, b) => b.checkedInAt - a.checkedInAt),
          ),
        )
      },

      async checkIn(command) {
        return store.transact('session.check-in', command.requestId, (tx) => {
          const { draft, now, member } = tx
          const reservation = draft.reservations.find(
            (item) => item.id === command.reservationId && item.memberId === member.id,
          )
          if (!reservation) return fail('not-found', '예약을 찾을 수 없어요.')
          if (reservation.status !== 'confirmed' || findCurrent(draft, member.id)) {
            return fail('invalid-state', '이미 입실했거나 끝난 예약이에요.')
          }
          const entered = rules.checkIn(
            {
              sessionId: takeId(draft, 'session'),
              reservation,
              speaker: findSpeaker(draft, reservation.id),
              memberSessions: draft.sessions.filter((item) => item.memberId === member.id),
            },
            now,
          )
          if (!entered.ok) return entered
          draft.sessions = [...draft.sessions, entered.value.session]
          return saveCurrent(tx, entered)
        })
      },

      async startOuting(command) {
        return store.transact(
          'session.outing-start',
          command.requestId,
          (tx) => {
            const current = requireCurrent(tx)
            return current.ok ? saveCurrent(tx, rules.startOuting(current.value, tx.now)) : current
          },
          'outing',
        )
      },

      async endOuting(command) {
        return store.transact('session.outing-end', command.requestId, (tx) => {
          const current = requireCurrent(tx)
          return current.ok ? saveCurrent(tx, rules.endOuting(current.value, tx.now)) : current
        })
      },

      async getExtensionLimit() {
        return readMine((state, memberId, now) => {
          const current = findCurrent(state, memberId)
          return current
            ? extensionLimit(state, current, now)
            : fail('invalid-state', '지금 이용 중인 좌석이 없어요.')
        })
      },

      async quoteExtension(request) {
        return readMine((state, memberId, now) => {
          const current = findCurrent(state, memberId)
          return current
            ? quoteExtend(state, current, request, now)
            : fail('invalid-state', '지금 이용 중인 좌석이 없어요.')
        })
      },

      async extend(command) {
        return store.transact('session.extend', command.requestId, (tx) => {
          const { draft } = tx
          const current = requireCurrent(tx)
          if (!current.ok) return current
          const { session, reservation, speaker } = current.value
          const quote = quoteExtend(draft, current.value, command, tx.now)
          if (!quote.ok) return quote
          const { newEndAt, seatAmountWon, speakerAmountWon, totalWon } = quote.value
          const paid = payMock(tx, command, totalWon, 'extension', reservation.id)
          if (!paid.ok) return paid

          draft.reservations = patchById(draft.reservations, reservation.id, {
            range: { startAt: reservation.range.startAt, endAt: newEndAt },
            seatAmountWon: reservation.seatAmountWon + seatAmountWon,
          })
          draft.sessions = patchById(draft.sessions, session.id, { endsAt: newEndAt })
          if (command.extendSpeaker && speaker) {
            draft.speakers = patchById(draft.speakers, speaker.id, {
              range: { startAt: speaker.range.startAt, endAt: newEndAt },
              amountWon: speaker.amountWon + speakerAmountWon,
            })
          }
          return requireCurrent(tx)
        })
      },

      async move(command) {
        return store.transact(
          'session.move',
          command.requestId,
          (tx) => {
            const { draft, now, member } = tx
            const current = requireCurrent(tx)
            if (!current.ok) return current
            const { reservation } = current.value
            const plan = rules.planMove(current.value, command.toSeatId, fundingPass(draft, reservation), now)
            if (!plan.ok) return plan
            const blocks = seatBlocks(draft, plan.value.seatId, member.id, reservation.id)
            const moved = rules.finishMove(current.value, rules.holdSeat(plan.value, blocks), now)
            return moved.error ? { ok: false, error: moved.error } : saveCurrent(tx, ok(moved.current))
          },
          'seat-moved',
        )
      },

      async checkOut(command) {
        return store.transact(
          'session.check-out',
          command.requestId,
          (tx) => {
            const current = requireCurrent(tx)
            if (!current.ok) return current
            const ended = rules.checkOut(current.value, tx.now)
            if (!ended.ok) return ended
            saveEnded(tx.draft, ended.value.session)
            return ok(ended.value.session)
          },
          'checkout',
        )
      },
    },

    passes: {
      listProducts: () =>
        pricingPolicy.products.filter(
          (item) => (features.fixedSeat || item.kind !== 'fixed-seat') && (features.locker || item.kind !== 'locker'),
        ),

      async listMine() {
        return readMine((state, memberId) =>
          ok(state.passes.filter((item) => item.memberId === memberId).toSorted((a, b) => a.expiresAt - b.expiresAt)),
        )
      },

      async purchase(command) {
        return store.transact('pass.purchase', command.requestId, (tx) => {
          const { draft, now, member } = tx
          const { item } = command
          const found = findProduct(item)
          if (!found.ok) return found
          const { kind, priceWon } = found.value
          if (kind === 'locker') return fail('invalid-input', '사물함은 사물함 화면에서 빌려 주세요.')
          if (kind === 'fixed-seat' && !features.fixedSeat) return fail('feature-disabled', '고정석은 지금 쓸 수 없어요.')

          const bought = purchasePass({ passId: takeId(draft, 'pass'), memberId: member.id, item, now })
          if (!bought.ok) return bought
          const pass = bought.value
          const { seatId, expiresAt } = pass
          if (seatId !== null) {
            const alreadyMine = draft.passes.some(
              (other) => other.kind === 'fixed-seat' && other.seatId === seatId && other.expiresAt > now,
            )
            if (alreadyMine || !isSeatFree(draft, seatId, { startAt: now, endAt: expiresAt }, member.id)) {
              return fail('seat-taken', '이 기간에 이미 다른 이용이 있는 자리예요.')
            }
          }

          const paid = payMock(tx, command, priceWon, 'pass', null)
          if (!paid.ok) return paid
          draft.passes = [...draft.passes, pass]
          return ok(pass)
        })
      },
    },

    payments: {
      async listMine() {
        return readMine((state, memberId) =>
          ok(state.payments.filter((item) => item.memberId === memberId).toSorted((a, b) => b.createdAt - a.createdAt)),
        )
      },
    },

    speakers: {
      async quoteAdd(reservationId) {
        return readMine((state, memberId, now) => {
          const quote = quoteSpeakerAdd(state, memberId, reservationId, now)
          if (!quote.ok) return quote
          const { minutes, seatAmountWon, speakerAmountWon, totalWon } = quote.value
          return ok({ minutes, seatAmountWon, speakerAmountWon, totalWon })
        })
      },

      async add(command) {
        return store.transact('speaker.add', command.requestId, (tx) => {
          const { draft, now, member } = tx
          const quote = quoteSpeakerAdd(draft, member.id, command.reservationId, now)
          if (!quote.ok) return quote
          const { reservation, startAt, totalWon } = quote.value
          const paid = payMock(tx, command, totalWon, 'speaker', reservation.id)
          if (!paid.ok) return paid
          const speaker: SpeakerRental = {
            id: takeId(draft, 'speaker'),
            memberId: member.id,
            reservationId: reservation.id,
            range: { startAt, endAt: reservation.range.endAt },
            amountWon: totalWon,
            status: 'active',
          }
          draft.speakers = [...draft.speakers, speaker]
          return ok(speaker)
        })
      },

      async listMine() {
        return readMine((state, memberId) => ok(state.speakers.filter((item) => item.memberId === memberId)))
      },
    },

    measurements: {
      async save(command) {
        return store.transact('measurement.save', command.requestId, ({ draft, now, member }) => {
          const current = findCurrent(draft, member.id)
          const decision = judgePermission('save-measurement', {
            now,
            member,
            session: current?.session ?? null,
            speaker: current?.speaker ?? null,
          })
          if (!command.consent) return fail('forbidden', '저장에 동의해야 저장할 수 있어요.')
          if (!decision.allowed || !current) return fail('forbidden', '입실 중이고 스피커를 빌렸을 때만 저장할 수 있어요.')
          if (command.summary.seatId !== current.session.seatId) {
            return fail('invalid-input', '지금 앉은 자리의 측정만 저장할 수 있어요.')
          }
          const saved = { ...command.summary, id: takeId(draft, 'measurement'), memberId: member.id }
          draft.measurements = [...draft.measurements, saved]
          return ok(saved)
        })
      },

      async listMine() {
        return readMine((state, memberId) => ok(state.measurements.filter((item) => item.memberId === memberId)))
      },

      async listShared() {
        // 누가 쟀는지 알 수 없게 회원 번호를 빼고 돌려준다.
        return ok(store.read().measurements.map(({ memberId: _memberId, ...shared }) => shared))
      },
    },

    lockers: {
      async listAvailability() {
        const { lockers } = store.read()
        const myId = store.currentMember()?.id
        return ok(
          Array.from({ length: LOCKER_COUNT }, (_, index) => {
            const lockerNumber = index + 1
            const rental = lockers.find((item) => item.lockerNumber === lockerNumber && item.status === 'active')
            const state = !rental ? 'free' : rental.memberId === myId ? 'mine' : 'rented'
            return { lockerNumber, state } as const
          }),
        )
      },

      async listMine() {
        return readMine((state, memberId) => ok(state.lockers.filter((item) => item.memberId === memberId)))
      },

      async rent(command) {
        return store.transact('locker.rent', command.requestId, (tx) => {
          const { draft, now, member } = tx
          const { lockerNumber } = command
          if (!features.locker) return fail('feature-disabled', '사물함은 지금 쓸 수 없어요.')
          if (!Number.isInteger(lockerNumber) || lockerNumber < 1 || lockerNumber > LOCKER_COUNT) {
            return fail('invalid-input', '없는 사물함이에요.')
          }
          if (draft.lockers.some((item) => item.lockerNumber === lockerNumber && item.status === 'active')) {
            return fail('locker-taken', '이미 대여 중인 사물함이에요.')
          }
          const product = pricingPolicy.products.find((item) => item.kind === 'locker')
          if (!product) return fail('not-found', '사물함 상품이 없어요.')
          const paid = payMock(tx, command, product.priceWon, 'locker', null)
          if (!paid.ok) return paid
          const rental = {
            id: takeId(draft, 'locker'),
            lockerNumber,
            memberId: member.id,
            range: { startAt: now, endAt: now + product.validDays * MS_PER_DAY },
            status: 'active' as const,
          }
          draft.lockers = [...draft.lockers, rental]
          return ok(rental)
        })
      },

      async giveBack(command) {
        return store.transact('locker.give-back', command.requestId, ({ draft, member }) => {
          const rental = draft.lockers.find((item) => item.id === command.rentalId && item.memberId === member.id)
          if (!rental) return fail('not-found', '대여 기록을 찾을 수 없어요.')
          if (rental.status !== 'active') return fail('invalid-state', '이미 끝난 대여예요.')
          const returned = { ...rental, status: 'returned' as const }
          draft.lockers = patchById(draft.lockers, rental.id, returned)
          return ok(returned)
        })
      },
    },

    entryCodes: {
      async issue(command) {
        return store.transact('entry-code.issue', command.requestId, ({ draft, now, member }) => {
          if (!features.entryCode) return fail('feature-disabled', 'QR 출입증은 지금 쓸 수 없어요.')
          const reservation = draft.reservations.find(
            (item) => item.id === command.reservationId && item.memberId === member.id,
          )
          if (!reservation) return fail('not-found', '예약을 찾을 수 없어요.')
          if (!isHolding(reservation)) return fail('invalid-state', '이미 끝난 예약이에요.')
          const entry = { code: randomCode(), expiresAt: now + ENTRY_CODE_VALID_MS }
          // 새 코드를 만들면 이 예약의 예전 코드는 쓸 수 없다.
          draft.entryCodes = [
            ...draft.entryCodes.filter((item) => item.reservationId !== reservation.id),
            { ...entry, memberId: member.id, reservationId: reservation.id, usedAt: null },
          ]
          return ok(entry)
        })
      },

      async redeem(code) {
        return store.transact('entry-code.redeem', null, ({ draft, now, member }) => {
          if (!features.entryCode) return fail('feature-disabled', 'QR 출입증은 지금 쓸 수 없어요.')
          const entry = draft.entryCodes.find((item) => item.code === code)
          if (!entry || entry.memberId !== member.id || entry.usedAt !== null || now >= entry.expiresAt) {
            // 어떤 이유로 거절했는지 알려 주지 않아 남의 코드를 추측하기 어렵게 한다.
            return fail('forbidden', '쓸 수 없는 코드예요. 새 코드를 만들어 주세요.')
          }
          draft.entryCodes = draft.entryCodes.map((item) => (item.code === code ? { ...item, usedAt: now } : item))
          return ok({ reservationId: entry.reservationId })
        })
      },
    },

    admin: {
      async getSummary() {
        const state = store.read()
        const now = clock.now()
        const decision = judgePermission('admin-summary', {
          now,
          member: store.currentMember(),
          session: null,
          speaker: null,
        })
        if (!decision.allowed) return fail('forbidden', '관리자만 볼 수 있어요.')

        const active = state.sessions.filter((item) => item.endedAt === null)
        const awaySeats = active.filter((item) => item.state === 'away').length
        const withSpeaker = active.filter((item) => findSpeaker(state, item.reservationId)).length
        return ok({
          source: 'synthetic' as const,
          at: now,
          totalSeats: SEATS.length,
          inUseSeats: active.length - awaySeats,
          awaySeats,
          reservedSeats: new Set(state.reservations.filter((item) => item.status === 'confirmed').map((item) => item.seatId))
            .size,
          speakerRentalRate: active.length === 0 ? 0 : withSpeaker / active.length,
          utilizationRate: active.length / SEATS.length,
        })
      },
    },

    sync: {
      getConnection: () => 'local',
      subscribeConnection: () => () => {},
      subscribeChanges: (listener) => store.subscribe(listener),
    },
  }
}

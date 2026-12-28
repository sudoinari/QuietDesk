// 좌석 예약 한 화면: 자리, 시간, 요금, 스피커를 고르고 마지막 확인 뒤에 확정한다.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useCurrentUse } from '@/app/currentUse'
import { PATHS } from '@/app/routes'
import { useAuthState, useConnection, useServices } from '@/app/services'
import {
  MS_PER_MINUTE,
  MAX_USE_MINUTES,
  MIN_USE_MINUTES,
  isSeatId,
  USE_STEP_MINUTES,
  fail,
  ok,
  type AppError,
  type MockPaymentOutcome,
  type Pass,
  type PassId,
  type PriceQuote,
  type Reservation,
  type Result,
  type SeatFunding,
  type SeatId,
  type TimeRange,
} from '@/contracts'
import { availableMinutes, checkPassUse, deductionMinutes, heldMinutes, pricingPolicy , isFree } from '@/domain/pricing'
import { formatKstDate, formatKstTime, formatMinutes, formatWon } from '@/lib/format'
import { KioskLock } from '@/pages/auth/kiosk'
import { useLiveQuery, useNow } from '@/pages/my-seat/hooks'
import { formatRange, zoneLabel } from '@/pages/my-seat/text'
import { Button, ButtonLink } from '@/ui'
import { floorToMinute, parseHours, readSuggestion, seatStates, startChoices, startLabel } from './availability'
import { Dialog, HoursField, MockBadge, PaymentChoice, Row } from './checkout'
import { loadDraft, saveDraft, type BookingDraft } from './draft'
import { SeatPicker } from './SeatPicker'
import { uncertain, useApproval } from './useApproval'
import { MARKS, type SeatMark } from './status'

/** 마지막 확인 창에 보여 주는 값. 창을 열 때 저장소에 다시 물어 고정한다. */
interface Review {
  readonly seatId: SeatId
  readonly range: TimeRange
  readonly funding: SeatFunding
  readonly withSpeaker: boolean
  readonly quote: PriceQuote
}

const speakerStep = pricingPolicy.speakerPrice(USE_STEP_MINUTES)

export function Booking() {
  const { reservations, passes, clock } = useServices()
  const auth = useAuthState()
  const member = auth.status === 'signed-in' ? auth.member : null
  const { current } = useCurrentUse()
  const command = useApproval()
  const now = useNow(10_000)
  const location = useLocation()

  // 보관함에서 오면 고정석과 실제로 쓸 수 있는 시간부터 제안한다.
  const fromWallet = location.state as { passId?: string; seatId?: string; minutes?: number } | null
  const [params, setParams] = useSearchParams()
  const [draft, setDraft] = useState<BookingDraft>(() => {
    // 추천에서 고른 자리와 시간이 있으면 저장해 둔 것보다 먼저 쓴다.
    const saved = { ...loadDraft(), ...readSuggestion(params, clock.now()) }
    if (!member || !fromWallet?.passId) return saved
    const { seatId, minutes } = fromWallet
    return {
      ...saved,
      seatId: seatId && isSeatId(seatId) ? seatId : saved.seatId,
      hours: minutes && minutes >= MIN_USE_MINUTES && minutes <= MAX_USE_MINUTES
        ? String(Math.floor(minutes / USE_STEP_MINUTES) * USE_STEP_MINUTES / 60) : saved.hours,
    }
  })
  const [passId, setPassId] = useState<PassId | null>(() => member ? fromWallet?.passId ?? null : null)
  const [notice, setNotice] = useState('')
  const [problem, setProblem] = useState<AppError | null>(null)
  const [review, setReview] = useState<Review | null>(null)
  const [done, setDone] = useState<{ reservation: Reservation; paidWon: number } | null>(null)
  const [opening, setOpening] = useState(false)
  const openingRef = useRef(false)
  const revision = useRef(0)

  useEffect(() => saveDraft(draft), [draft])
  // 한 번 읽은 추천은 주소에서 지운다. 남겨 두면 다시 고른 자리를 새로고침이나 로그인 뒤에 덮어쓴다.
  useEffect(() => {
    if (params.has('seatId') || params.has('startAt')) setParams({}, { replace: true, state: location.state })
  }, [location.state, params, setParams])
  const change = (patch: Partial<BookingDraft>) => {
    revision.current += 1
    setProblem(null)
    setNotice('')
    command.clearError()
    setDraft((previous) => ({ ...previous, ...patch }))
  }

  // ---- 시간 ----
  const minutes = parseHours(draft.hours)
  // 골라 둔 시각이 지나갔으면 '지금 바로'로 본다.
  const slots = startChoices(now, draft.startAt)
  const chosenStart = draft.startAt !== null && slots.includes(draft.startAt) ? draft.startAt : null
  const startAt = chosenStart ?? floorToMinute(now)
  const range: TimeRange = { startAt, endAt: startAt + (minutes ?? 60) * MS_PER_MINUTE }

  // ---- 저장소에서 읽는 값 ----
  const occupancy = useLiveQuery(`occupancy:${startAt}:${minutes}`, () => reservations.listOccupancy(range))
  const myPasses = useLiveQuery(`passes:${member?.id}`, async () => (member ? passes.listMine() : ok([])))
  const myReservations = useLiveQuery(`reservations:${member?.id}`, async () => (member ? reservations.listMine() : ok([])))

  // 시간이 흐르면 '지금' 기준의 빈자리도 달라진다.
  const reloadOccupancy = occupancy.reload
  useEffect(() => {
    const timer = window.setInterval(reloadOccupancy, 30_000)
    return () => window.clearInterval(timer)
  }, [reloadOccupancy])

  const fixedSeats = useMemo(
    () =>
      new Set(
        (myPasses.data ?? []).flatMap((pass) =>
          pass.kind === 'fixed-seat' && pass.seatId && pass.expiresAt > startAt ? [pass.seatId] : [],
        ),
      ),
    [myPasses.data, startAt],
  )
  const states = useMemo(
    () => (occupancy.data && !occupancy.error && myPasses.data ? seatStates(occupancy.data, fixedSeats) : null),
    [occupancy.data, occupancy.error, myPasses.data, fixedSeats],
  )
  const roomRows = useMemo(() => [...(states ?? [])].map(([seatId, state]) => ({ seatId, state })), [states])

  // ---- 시간이 바뀌어 자리를 못 쓰게 되면 선택을 풀고 다시 고르게 한다 ----
  const seat = draft.seatId
  const taken = seat ? states?.get(seat) : undefined
  if (seat && taken && !opening && !command.busy && !review && minutes !== null) {
    setDraft({ ...draft, seatId: null })
    setNotice(`${seat} 자리는 이 시간에 ${MARKS[taken].label} 상태예요. 다른 자리를 다시 골라 주세요.`)
  }

  // ---- 요금과 이용권 ----
  const pass = passId ? (myPasses.data?.find((item) => item.id === passId) ?? null) : null
  const remaining = (item: Pass) => availableMinutes(item, heldMinutes(myReservations.data ?? [], item.id))
  const passProblem = (item: Pass) => {
    if (!member || minutes === null) return null
    if (!myReservations.data || myReservations.error) return myReservations.error?.message ?? '이용권 잔액을 확인하고 있어요.'
    const check = checkPassUse(item, {
      memberId: member.id,
      seatId: seat ?? item.seatId ?? 'A01',
      range,
      heldMinutes: heldMinutes(myReservations.data ?? [], item.id),
    })
    return check.ok ? null : check.error.message
  }
  const fundingProblem = passId && myPasses.data ? (pass ? passProblem(pass) : '고른 이용권을 찾을 수 없어요.') : null

  const seatPrice = minutes === null ? null : pricingPolicy.seatPrice(minutes)
  const speakerPrice = minutes === null ? null : pricingPolicy.speakerPrice(minutes)
  const seatWon = passId ? 0 : seatPrice?.ok ? seatPrice.value : 0
  const speakerWon = draft.withSpeaker && speakerPrice?.ok ? speakerPrice.value : 0
  const totalWon = seatWon + speakerWon

  const offline = useConnection() === 'offline'
  const blockedReason = !seat
    ? '자리를 골라 주세요.'
    : offline
      ? '연결된 뒤 예약할 수 있어요.'
      : minutes === null
      ? '이용 시간을 확인해 주세요.'
      : !states || (passId !== null && !pass)
        ? (fundingProblem ?? '빈자리를 확인하고 있어요.')
        : fundingProblem

  function selectSeat(next: SeatId) {
    if (!states) return
    const state = states.get(next)
    if (state) {
      setNotice(`${next} 자리는 이 시간에 ${MARKS[state].label} 상태라 고를 수 없어요.`)
      return
    }
    setNotice('')
    setDone(null)
    change({ seatId: next })
  }

  function choosePass(next: PassId | null) {
    revision.current += 1
    setPassId(next)
    command.clearError()
    setProblem(null)
    // 고정석권은 지정한 자리에서만 쓰므로 그 자리를 함께 고른다.
    const fixed = myPasses.data?.find((item) => item.id === next && item.kind === 'fixed-seat')
    if (fixed?.seatId) change({ seatId: fixed.seatId })
  }

  const markOf = (id: SeatId): SeatMark => (!states ? 'loading' : id === seat ? 'selected' : (states.get(id) ?? 'available'))

  // 확인 창을 열 때와 승인 버튼을 누를 때 같은 구간을 조회한다.
  async function checkSeat(input: Omit<Review, 'quote'>): Promise<Result<PriceQuote>> {
    const [quote, latest] = await Promise.all([
      reservations.quote({ range: input.range, funding: input.funding, withSpeaker: input.withSpeaker }),
      reservations.listOccupancy(input.range),
    ])
    if (!latest.ok) return latest
    if (seatStates(latest.value, fixedSeats).has(input.seatId)) {
      return fail('seat-taken', `${input.seatId} 자리에 방금 다른 이용이 잡혔어요. 다른 자리를 골라 주세요.`)
    }
    return quote
  }

  async function openReview() {
    if (!seat || minutes === null || blockedReason || openingRef.current) return
    openingRef.current = true
    setOpening(true)
    setProblem(null)
    command.clearError()
    const request = revision.current
    const freshStart = chosenStart ?? floorToMinute(clock.now())
    const input: Omit<Review, 'quote'> = {
      seatId: seat,
      range: { startAt: freshStart, endAt: freshStart + minutes * MS_PER_MINUTE },
      funding: passId ? { kind: 'pass', passId } : { kind: 'mock-payment' },
      withSpeaker: draft.withSpeaker,
    }
    try {
      const checked = await checkSeat(input)
      // 기다리는 사이 다른 자리를 골랐으면 이전 응답을 버린다.
      if (request !== revision.current) return
      if (checked.ok) setReview({ ...input, quote: checked.value })
      else if (checked.error.code === 'seat-taken') {
        change({ seatId: null })
        setNotice(checked.error.message)
        occupancy.reload()
      } else setProblem(checked.error)
    } catch {
      if (request === revision.current) setProblem({ code: 'offline', message: '자리를 확인하지 못했어요. 다시 시도해 주세요.' })
    } finally {
      openingRef.current = false
      setOpening(false)
    }
  }

  async function confirm(payment: MockPaymentOutcome) {
    if (!review) return
    const { seatId, range, funding, withSpeaker, quote } = review
    const action = JSON.stringify(['book', seatId, range, funding, withSpeaker, quote.totalWon, payment])
    const result = await command.approve(action, async () => {
      const next = await checkSeat(review)
      if (!next.ok) return next
      const price = next.value
      if (price.totalWon !== quote.totalWon || price.seatAmountWon !== quote.seatAmountWon ||
          price.speakerAmountWon !== quote.speakerAmountWon) {
        setReview({ ...review, quote: price })
        return fail('price-changed', '요금이 바뀌었어요. 새 금액을 확인한 뒤 다시 승인해 주세요.')
      }
      return ok(null)
    }, (requestId) => reservations.confirm({
      requestId, seatId, range, funding, withSpeaker, expectedTotalWon: quote.totalWon, payment,
    }))
    if (!result) return
    // 저장소가 확정한 뒤에만 성공을 보여 준다.
    if (result.ok) {
      setDone({ reservation: result.value, paidWon: quote.totalWon })
      setReview(null)
      setNotice('')
      setDraft((previous) => ({ ...previous, seatId: null }))
      return
    }
    const { code } = result.error
    if (code !== 'payment-failed' && code !== 'price-changed' && !uncertain(result.error)) {
      setReview(null)
      if (code === 'seat-taken') {
        setDraft((previous) => ({ ...previous, seatId: null }))
        occupancy.reload()
      }
    }
    myReservations.reload()
    myPasses.reload()
  }

  const { clearError } = command
  const closeReview = useCallback(() => {
    setReview(null)
    clearError()
  }, [clearError])

  const upcoming = (myReservations.data ?? [])
    .filter((item) => item.status === 'confirmed' && item.range.endAt > now)
    .toSorted((a, b) => a.range.startAt - b.range.startAt)
  const error = review ? null : (problem ?? command.error ?? occupancy.error ?? myPasses.error)

  return (
    <>
      {done && (
        <DonePanel done={done} now={now} onAgain={() => setDone(null)}>
          <KioskLock done />
        </DonePanel>
      )}
      {!done && <KioskLock />}

      {current && (
        <p className="mt-4">
          지금 {current.session.seatId} 자리를 이용 중이에요.{' '}
          <Link to={`${PATHS.booking}?mode=move`} className="inline-flex min-h-11 items-center font-semibold text-brand underline">
            자리 옮기기
          </Link>
        </p>
      )}
      {!done && upcoming.length > 0 && (
        <p className="mt-2">
          <strong>예약해 둔 자리</strong>{' '}
          {upcoming.map((item) => `${item.seatId} · ${formatRange(item.range)}`).join(', ')}{' '}
          <Link to={PATHS.mySeat} className="inline-flex min-h-11 items-center font-semibold text-brand underline">
            내 좌석에서 입실
          </Link>
        </p>
      )}

      <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-muted sm:text-base">
        <span>{startLabel(range.startAt, now)}부터 · {minutes === null ? '시간 확인 필요' : formatMinutes(minutes)}</span>
        <a href="#booking-time" className="inline-flex min-h-11 items-center font-semibold text-brand underline">
          시간 바꾸기
        </a>
      </p>
      {/* 자리를 못 고른 이유를 화면 읽기 프로그램에도 알린다. */}
      <p aria-live="polite" className={notice ? 'mt-2 font-semibold text-danger' : 'sr-only'}>
        {notice}
      </p>
      {error && (
        <p role="alert" className="mt-2 font-semibold text-danger">
          {error.message}
        </p>
      )}

      <SeatPicker
        selected={seat}
        markOf={markOf}
        occupancy={roomRows}
        speakerSeat={draft.withSpeaker ? seat : null}
        onPick={selectSeat}
      >
        <section id="booking-time" aria-labelledby="time-title" className="scroll-mt-4">
          <h2 id="time-title" className="text-xl font-bold">
            이용 시간
          </h2>
          <label className="mt-3 grid gap-2">
            <span className="font-semibold">시작 시각</span>
            <select
              className="qd-input"
              value={chosenStart ?? 'now'}
              onChange={(event) => change({ startAt: event.target.value === 'now' ? null : Number(event.target.value) })}
            >
              <option value="now">지금 바로</option>
              {slots.map((at) => (
                <option key={at} value={at}>
                  {startLabel(at, now)}
                </option>
              ))}
            </select>
          </label>
          <div className="mt-3">
            <HoursField label="이용 시간" value={draft.hours} onChange={(hours) => change({ hours })} />
          </div>
          <p className="mt-3 text-sm text-muted" aria-live="polite">
            종료{' '}
            <strong>{minutes === null ? '—' : `${formatKstDate(range.endAt)} ${formatKstTime(range.endAt)}`}</strong>
          </p>
        </section>

        <section aria-labelledby="price-title" className="mt-5 border-t border-line pt-4">
          <h2 id="price-title" className="text-xl font-bold">
            {isFree() ? '옵션' : '요금과 옵션'}
          </h2>
          <fieldset hidden={isFree()} className="mt-2">
            <legend className="font-semibold">좌석 요금 내는 방법</legend>
            <label className="flex min-h-11 items-center gap-2">
              <input type="radio" name="funding" checked={passId === null} onChange={() => choosePass(null)} className="size-5 accent-brand" />
              결제
            </label>
            {(myPasses.data ?? [])
              .filter((item) => item.expiresAt > now)
              .map((item) => (
                <label key={item.id} className="flex min-h-11 items-center gap-2">
                  <input
                    type="radio"
                    name="funding"
                    checked={passId === item.id}
                    onChange={() => choosePass(item.id)}
                    className="size-5 shrink-0 accent-brand"
                  />
                  <span>
                    {item.name}
                    <span className="block text-sm text-muted">
                      {item.seatId ? `${item.seatId} 자리 · ` : ''}
                      {item.remainingMinutes === null ? '기간 이용' : `예약 가능 ${formatMinutes(remaining(item)!)}`}
                    </span>
                  </span>
                </label>
              ))}
          </fieldset>
          {fundingProblem && (
            <p role="alert" className="text-sm font-semibold text-danger">
              {fundingProblem}
            </p>
          )}
          <label className="mt-2 flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={draft.withSpeaker}
              onChange={(event) => change({ withSpeaker: event.target.checked })}
              className="size-5 shrink-0 accent-brand"
            />
            <span>
              스피커 빌리기
              <span className="block text-sm text-muted">{speakerStep.ok && `${USE_STEP_MINUTES}분 ${formatWon(speakerStep.value)}`}</span>
            </span>
          </label>
          <dl className="mt-3 divide-y divide-line border-y border-line">
            {!isFree() && <Row term="좌석">{passId ? '이용권 사용' : formatWon(seatWon)}</Row>}
            {!isFree() && <Row term="스피커">{formatWon(speakerWon)}</Row>}
            <Row term="낼 금액">
              <span className="text-2xl text-brand-dark">{minutes === null ? '—' : formatWon(totalWon)}</span>
            </Row>
          </dl>
          {isFree() && <p className="mt-2 text-sm text-muted">학교 자습실이라 요금이 없어요.</p>}
        </section>
      </SeatPicker>

      {/* 아래에 붙어 있는 예약 요약. 좁은 화면에서도 금액과 확인 버튼이 항상 보인다. */}
      <section
        aria-label="예약 요약"
        className="qd-summary"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <p className="min-w-0 flex-1 text-sm sm:text-base">
            <strong className="sm:text-lg">{seat ? `${seat} · ${zoneLabel(seat)}` : '고른 자리 없음'}</strong>
            <span className="block text-sm text-muted">
              {minutes === null ? '시간 확인 필요' : `${formatKstTime(range.startAt)}–${formatKstTime(range.endAt)} · ${formatMinutes(minutes)}`}
              {seat && blockedReason ? ` · ${blockedReason}` : ''}
            </span>
          </p>
          <div className="ml-auto flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-5">
            <p className="font-bold text-brand-dark sm:text-2xl" aria-live="polite">{minutes === null ? '—' : formatWon(totalWon)}</p>
            {member ? (
              <Button className="max-sm:px-3 max-sm:text-sm" disabled={blockedReason !== null || opening} onClick={() => void openReview()}>
                예약 확인
              </Button>
            ) : (
              <ButtonLink className="max-sm:px-3 max-sm:text-sm" to={`${PATHS.auth}?next=${PATHS.booking}`}>로그인하고 예약</ButtonLink>
            )}
          </div>
        </div>
      </section>

      {review && (
        <ReviewDialog
          review={review}
          pass={pass}
          busy={command.busy}
          error={command.error}
          onConfirm={(payment) => void confirm(payment)}
          onClose={closeReview}
        />
      )}
    </>
  )
}

function ReviewDialog({
  review,
  pass,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  review: Review
  pass: Pass | null
  busy: boolean
  error: AppError | null
  onConfirm: (payment: MockPaymentOutcome) => void
  onClose: () => void
}) {
  const [payment, setPayment] = useState<MockPaymentOutcome>('approve')
  const { seatId, range, quote, withSpeaker } = review
  const pays = quote.totalWon > 0
  const deduct = pass ? deductionMinutes(pass.kind, { reservedRange: range, checkedInAt: range.startAt, endedAt: range.endAt }) : 0

  return (
    <Dialog title={isFree() ? '예약 확인' : pays ? '결제 확인' : '이용권 사용 확인'} busy={busy} onClose={onClose}>
      {pays && <MockBadge />}
      <dl className="mt-3 divide-y divide-line border-y border-line">
        <Row term="좌석">
          {seatId} · {zoneLabel(seatId)}
        </Row>
        <Row term="이용 시간">
          {formatRange(range)}
          <span className="block text-sm font-normal text-muted">{formatMinutes(quote.minutes)}</span>
        </Row>
        {pass ? (
          <Row term="이용권">
            {pass.name}
            <span className="block text-sm font-normal text-muted">
              {pass.remainingMinutes === null
                ? '기간 이용권이라 시간 차감 없음'
                : `끝까지 이용하면 ${formatMinutes(deduct)} 차감 · 지금 남은 ${formatMinutes(pass.remainingMinutes)}`}
            </span>
          </Row>
        ) : (
          <Row term="좌석 요금">{formatWon(quote.seatAmountWon)}</Row>
        )}
        <Row term="스피커">{withSpeaker ? formatWon(quote.speakerAmountWon) : '빌리지 않음'}</Row>
        <Row term="낼 금액">
          <span className="text-xl">{formatWon(quote.totalWon)}</span>
        </Row>
      </dl>
      {pays && <PaymentChoice disabled={busy || uncertain(error)} value={payment} onChange={setPayment} />}
      {error && (
        <p role="alert" className="mt-3 font-semibold text-danger">
          {error.message}
          {(error.code === 'offline' || error.code === 'unknown') && ' 다시 눌러도 한 번만 예약돼요.'}
          {error.code === 'payment-failed' && ' 좌석과 잔액은 바뀌지 않았어요.'}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-3">
        <Button disabled={busy} onClick={() => onConfirm(payment)}>
          {busy ? '확인하는 중' : isFree() ? '예약하기' : pays ? '결제하고 예약' : '이용권 사용하고 예약'}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={onClose}>
          {uncertain(error) ? '닫기' : '취소'}
        </Button>
      </div>
    </Dialog>
  )
}

function DonePanel({
  done,
  now,
  onAgain,
  children,
}: {
  done: { reservation: Reservation; paidWon: number }
  now: number
  onAgain: () => void
  children: React.ReactNode
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])
  const { seatId, range, funding } = done.reservation
  // 이용권으로 앉고 스피커만 결제했으면 둘 다 적는다.
  const paid = [
    funding.kind === 'pass' && '이용권 사용',
    done.paidWon > 0 && `${funding.kind === 'pass' ? '스피커 ' : ''}결제 ${formatWon(done.paidWon)}`,
  ].filter(Boolean).join(' · ')

  return (
    <section aria-labelledby="done-title" className="mt-6 rounded-2xl border border-brand bg-selected p-5">
      <h2 id="done-title" ref={heading} tabIndex={-1} className="text-2xl font-bold">
        {seatId} 자리를 예약했어요
      </h2>
      <p className="mt-2">
        {formatRange(range)} · {paid}
      </p>
      <p className="mt-1 text-muted">
        {range.startAt <= now ? '아직 입실 전이에요. 내 좌석에서 입실해 주세요.' : `${formatKstTime(range.startAt)}부터 입실할 수 있어요.`}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <ButtonLink to={PATHS.mySeat}>내 좌석 열기</ButtonLink>
        <Button variant="secondary" onClick={onAgain}>
          다른 시간 예약하기
        </Button>
      </div>
      {children}
    </section>
  )
}

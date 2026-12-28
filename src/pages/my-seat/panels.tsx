import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useServices } from '@/app/services'
import {
  MS_PER_MINUTE,
  SEATS,
  SEAT_ZONE_LABEL,
  USE_STEP_MINUTES,
  ok,
  type CurrentUse,
  type ExtensionQuote,
  type MockPaymentOutcome,
  type Pass,
  type SeatId,
  type SeatZone,
  type UtcMs,
} from '@/contracts'
import { measureUsage } from '@/domain/session'
import { formatKstDate, formatKstTime, formatMinutes, formatWon } from '@/lib/format'
import { Button, ChoiceButton } from '@/ui'
import { useLiveQuery, type Command } from './hooks'
import { LIMIT_LABEL, balanceAfter, formatRange } from './text'

// 연장, 이동, 퇴실, 스피커 추가. 확정하기 전에 무엇이 바뀌는지 먼저 보여 준다.

export interface PanelProps {
  readonly current: CurrentUse
  /** 좌석 요금을 낸 이용권. 모의 결제로 냈으면 null. */
  readonly pass: Pass | null
  readonly command: Command
  readonly now: UtcMs
  /** 저장소가 확정한 뒤에만 부른다. */
  readonly onDone: (message: string) => void
  readonly onClose: () => void
}

/** 열리면 제목으로 초점을 옮겨 키보드와 화면 읽기 사용자가 바로 알 수 있게 한다. */
function Panel({ title, children }: { title: string; children: ReactNode }) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const titleId = useId()
  useEffect(() => headingRef.current?.focus(), [])
  return (
    <section aria-labelledby={titleId} className="mt-8 border-t border-line pt-6">
      <h3 id={titleId} ref={headingRef} tabIndex={-1} className="text-xl font-bold">
        {title}
      </h3>
      {children}
    </section>
  )
}

export function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
      <dt className="text-muted">{term}</dt>
      <dd className="ml-auto text-right font-semibold">{children}</dd>
    </div>
  )
}

const PREVIEW_LIST = 'mt-4 divide-y divide-line border-y border-line'
const BUTTON_ROW = 'mt-5 flex flex-wrap gap-3'

/** 모의 결제 결과를 고른다. 실패를 고르면 저장소는 아무것도 바꾸지 않는다. */
function PaymentChoice({ value, onChange }: { value: MockPaymentOutcome; onChange: (next: MockPaymentOutcome) => void }) {
  const name = useId()
  const choices = [
    ['approve', '승인'],
    ['fail', '실패'],
  ] as const
  return (
    <fieldset className="mt-5">
      <legend className="font-semibold">모의 결제 결과</legend>
      <div className="flex gap-6">
        {choices.map(([outcome, label]) => (
          <label key={outcome} className="flex min-h-11 items-center gap-2">
            <input
              type="radio"
              name={name}
              checked={value === outcome}
              onChange={() => onChange(outcome)}
              className="size-5 accent-brand"
            />
            {label}
          </label>
        ))}
      </div>
      <p className="text-sm text-muted">실제 돈은 나가지 않아요. 요금은 예시 값이에요.</p>
    </fieldset>
  )
}

export function ExtendPanel({ current, pass, command, now, onDone, onClose }: PanelProps) {
  const { sessions } = useServices()
  const { session, reservation, speaker } = current
  const hasSpeaker = speaker !== null && speaker.status === 'active' && now < speaker.range.endAt

  const [minutes, setMinutes] = useState(USE_STEP_MINUTES)
  const [withSpeaker, setWithSpeaker] = useState(true)
  const [payment, setPayment] = useState<MockPaymentOutcome>('approve')
  const extendSpeaker = hasSpeaker && withSpeaker

  const limit = useLiveQuery(`limit:${reservation.id}:${reservation.seatId}:${session.endsAt}`, () =>
    sessions.getExtensionLimit(),
  )
  const max = limit.data?.maxAddMinutes ?? 0
  const selected = Math.min(minutes, max)
  const quote = useLiveQuery<ExtensionQuote | null>(`quote:${session.endsAt}:${selected}:${extendSpeaker}`, async () =>
    selected > 0 ? sessions.quoteExtension({ addMinutes: selected, extendSpeaker }) : ok(null),
  )
  const price = quote.data

  async function confirm() {
    if (!price) return
    const result = await command.run(`extend:${selected}:${extendSpeaker}`, (requestId) =>
      sessions.extend({
        requestId,
        addMinutes: selected,
        extendSpeaker,
        expectedTotalWon: price.totalWon,
        payment,
      }),
    )
    if (result?.ok) onDone(`${formatKstTime(result.value.session.endsAt)}까지 연장했어요.`)
    else if (result?.error.code === 'price-changed') quote.reload()
  }

  const balance =
    pass && price
      ? balanceAfter(pass, { startAt: reservation.range.startAt, endAt: price.newEndAt }, session.checkedInAt, price.newEndAt)
      : null

  return (
    <Panel title="시간 연장">
      {limit.error && <p role="alert" className="mt-3 text-danger">{limit.error.message}</p>}
      {!limit.data && !limit.error && <p className="mt-3 text-muted">연장할 수 있는 시간을 확인하고 있어요.</p>}
      {limit.data && max === 0 && (
        <p className="mt-3">지금은 연장할 수 없어요. {LIMIT_LABEL[limit.data.limitedBy]}.</p>
      )}
      {limit.data && max > 0 && (
        <>
          <p className="mt-2 text-muted">
            최대 {formatMinutes(max)}까지 늘릴 수 있어요. {LIMIT_LABEL[limit.data.limitedBy]}.
          </p>
          <div className="mt-4 flex items-center gap-4">
            <Button
              variant="secondary"
              aria-label="30분 줄이기"
              disabled={selected <= USE_STEP_MINUTES}
              onClick={() => setMinutes(selected - USE_STEP_MINUTES)}
            >
              −
            </Button>
            <p aria-live="polite" className="min-w-28 text-center text-xl font-bold">
              {formatMinutes(selected)}
            </p>
            <Button
              variant="secondary"
              aria-label="30분 늘리기"
              disabled={selected >= max}
              onClick={() => setMinutes(selected + USE_STEP_MINUTES)}
            >
              +
            </Button>
          </div>
          {hasSpeaker && (
            <label className="mt-3 flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={withSpeaker}
                onChange={(event) => setWithSpeaker(event.target.checked)}
                className="size-5 accent-brand"
              />
              스피커도 함께 연장
            </label>
          )}
        </>
      )}
      {quote.error && <p role="alert" className="mt-3 text-danger">{quote.error.message}</p>}
      {price && (
        <dl className={PREVIEW_LIST}>
          <Row term="새 종료 시각">
            {formatKstDate(price.newEndAt)} {formatKstTime(price.newEndAt)}
          </Row>
          <Row term="추가 요금">
            {formatWon(price.totalWon)}
            {price.speakerAmountWon > 0 && (
              <span className="block text-sm font-normal text-muted">
                좌석 {formatWon(price.seatAmountWon)} + 스피커 {formatWon(price.speakerAmountWon)}
              </span>
            )}
          </Row>
          <Row term="잔액">
            {balance !== null
              ? `끝까지 이용하면 ${formatMinutes(balance)}`
              : pass
                ? '기간 이용권이라 시간 차감 없음'
                : '이용권을 쓰지 않음'}
          </Row>
          <Row term="스피커 종료">
            {hasSpeaker ? formatKstTime(extendSpeaker ? price.newEndAt : speaker.range.endAt) : '빌린 스피커 없음'}
          </Row>
        </dl>
      )}
      {price && price.totalWon > 0 && <PaymentChoice value={payment} onChange={setPayment} />}
      <div className={BUTTON_ROW}>
        {price && (
          <Button disabled={command.busy} onClick={() => void confirm()}>
            {price.totalWon > 0 ? '모의 결제하고 연장' : '연장하기'}
          </Button>
        )}
        <Button variant="secondary" onClick={onClose}>
          닫기
        </Button>
      </div>
    </Panel>
  )
}

const ZONES = Object.keys(SEAT_ZONE_LABEL) as SeatZone[]

export function MovePanel({ current, pass, command, now, onDone, onClose }: PanelProps) {
  const { sessions, reservations, passes, clock } = useServices()
  const { session } = current
  const [chosen, setChosen] = useState<SeatId | null>(null)
  const fixedOnly = pass?.kind === 'fixed-seat'

  // 지금부터 이용이 끝날 때까지 비어 있는 자리만 고를 수 있다.
  const occupancy = useLiveQuery(`free:${session.seatId}:${session.endsAt}`, () =>
    reservations.listOccupancy({ startAt: clock.now(), endAt: session.endsAt }),
  )
  // 내 고정석은 다른 사람에게만 막힌 자리다.
  const myPasses = useLiveQuery(`passes:${session.memberId}`, () => passes.listMine())
  const myFixed = new Set(
    myPasses.data?.filter((item) => item.kind === 'fixed-seat' && item.expiresAt > now).map((item) => item.seatId),
  )
  const free = occupancy.data
    ? SEATS.filter(
        (seat) =>
          seat.id !== session.seatId &&
          !occupancy.data?.some((item) => item.seatId === seat.id && !(item.state === 'fixed' && myFixed.has(seat.id))),
      )
    : []
  const selected = free.some((seat) => seat.id === chosen) ? chosen : null

  async function confirm() {
    if (!selected) return
    const result = await command.run(`move:${session.moves.length}:${selected}`, (requestId) =>
      sessions.move({ requestId, toSeatId: selected }),
    )
    if (result?.ok) onDone(`${selected} 자리로 옮겼어요.`)
    else if (result) occupancy.reload()
  }

  return (
    <Panel title="좌석 이동">
      {fixedOnly ? (
        <p className="mt-3">고정석권은 지정한 자리에서만 쓸 수 있어요.</p>
      ) : (
        <>
          <p className="mt-2 text-muted">추가 결제는 없고 종료 시각, 이용권, 스피커는 그대로예요.</p>
          {occupancy.error && <p role="alert" className="mt-3 text-danger">{occupancy.error.message}</p>}
          {!occupancy.data && !occupancy.error && <p className="mt-3 text-muted">빈자리를 확인하고 있어요.</p>}
          {occupancy.data &&
            ZONES.map((zone) => {
              const inZone = free.filter((seat) => seat.zone === zone)
              return (
                <fieldset key={zone} className="mt-4 min-w-0">
                  <legend className="mb-2 font-semibold">
                    {SEAT_ZONE_LABEL[zone]} <span className="font-normal text-muted">빈자리 {inZone.length}석</span>
                  </legend>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-5">
                    {inZone.map((seat) => (
                      <ChoiceButton
                        key={seat.id}
                        selected={seat.id === selected}
                        onClick={() => setChosen(seat.id)}
                        className="px-1"
                      >
                        {seat.id}
                      </ChoiceButton>
                    ))}
                  </div>
                </fieldset>
              )
            })}
        </>
      )}
      <div className={BUTTON_ROW}>
        {!fixedOnly && (
          <Button disabled={!selected || command.busy} onClick={() => void confirm()}>
            {selected ? `${selected} 자리로 옮기기` : '옮길 자리를 고르세요'}
          </Button>
        )}
        <Button variant="secondary" onClick={onClose}>
          닫기
        </Button>
      </div>
    </Panel>
  )
}

export function CheckOutPanel({ current, pass, command, now, onDone, onClose }: PanelProps) {
  const { sessions } = useServices()
  const { session, reservation, speaker } = current
  const usage = measureUsage(session, Math.min(now, session.endsAt))
  const balance = pass ? balanceAfter(pass, reservation.range, session.checkedInAt, now) : null
  const hasSpeaker = speaker !== null && speaker.status === 'active' && now < speaker.range.endAt

  async function confirm() {
    const result = await command.run(`checkout:${session.id}`, (requestId) => sessions.checkOut({ requestId }))
    if (!result?.ok) return
    const seated = result.value.settlement?.netSeatedMinutes
    onDone(seated === undefined ? '퇴실했어요.' : `퇴실했어요. 순착석 ${formatMinutes(seated)}.`)
  }

  return (
    <Panel title="퇴실하기 전에 확인">
      <dl className={PREVIEW_LIST}>
        <Row term="새 종료 시각">지금 {formatKstTime(now)}</Row>
        <Row term="원래 이용 시간">{formatRange(reservation.range)}</Row>
        <Row term="순착석">{formatMinutes(usage.netSeatedMinutes)}</Row>
        <Row term="잔액">
          {balance !== null
            ? formatMinutes(balance)
            : pass
              ? '기간 이용권이라 시간 차감 없음'
              : '이용권을 쓰지 않음'}
        </Row>
        <Row term="추가 요금">{formatWon(0)}</Row>
        <Row term="스피커 종료">{hasSpeaker ? '퇴실과 함께 바로 끝남' : '빌린 스피커 없음'}</Row>
      </dl>
      <p className="mt-3 text-sm text-muted">
        {pass?.kind === 'time'
          ? '시간권은 일찍 나가도 예약한 시간 전체를 써요.'
          : '퇴실하면 남은 시간의 요금은 돌려주지 않아요.'}
      </p>
      <div className={BUTTON_ROW}>
        <Button disabled={command.busy} onClick={() => void confirm()}>
          퇴실 확정
        </Button>
        <Button variant="secondary" onClick={onClose}>
          계속 이용하기
        </Button>
      </div>
    </Panel>
  )
}

export function SpeakerPanel({ current, command, now, onDone, onClose }: PanelProps) {
  const { speakers } = useServices()
  const { reservation, session } = current
  const [payment, setPayment] = useState<MockPaymentOutcome>('approve')

  // 30분 경계를 넘으면 금액이 달라지므로 다시 읽는다.
  const steps = Math.ceil((session.endsAt - now) / (USE_STEP_MINUTES * MS_PER_MINUTE))
  const quote = useLiveQuery(`speaker:${reservation.id}:${session.endsAt}:${steps}`, () =>
    speakers.quoteAdd(reservation.id),
  )
  const price = quote.data

  async function confirm() {
    if (!price) return
    const result = await command.run(`speaker:${reservation.id}:${session.endsAt}`, (requestId) =>
      speakers.add({ requestId, reservationId: reservation.id, expectedTotalWon: price.totalWon, payment }),
    )
    if (result?.ok) onDone('스피커를 추가했어요.')
    else if (result?.error.code === 'price-changed') quote.reload()
  }

  return (
    <Panel title="스피커 추가">
      <p className="mt-2 text-muted">남은 시간만 30분 단위로 올려 계산해요. 실물 기기는 없는 시제품 기록이에요.</p>
      {quote.error && <p role="alert" className="mt-3 text-danger">{quote.error.message}</p>}
      {price && (
        <>
          <dl className={PREVIEW_LIST}>
            <Row term="계산 시간">{formatMinutes(price.minutes)}</Row>
            <Row term="추가 요금">{formatWon(price.totalWon)}</Row>
            <Row term="스피커 종료">{formatKstTime(session.endsAt)}</Row>
          </dl>
          <PaymentChoice value={payment} onChange={setPayment} />
        </>
      )}
      <div className={BUTTON_ROW}>
        {price && (
          <Button disabled={command.busy} onClick={() => void confirm()}>
            모의 결제하고 추가
          </Button>
        )}
        <Button variant="secondary" onClick={onClose}>
          닫기
        </Button>
      </div>
    </Panel>
  )
}

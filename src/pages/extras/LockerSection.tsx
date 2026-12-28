import { useState } from 'react'
import { useServices } from '@/app/services'
import {
  LOCKER_COUNT,
  type LockerAvailability,
  type LockerNumber,
  type LockerRental,
  type MemberId,
  type MockPaymentOutcome,
  type PassProduct,
} from '@/contracts'
import { daysLeft, rentalStatus } from '@/domain/extras'
import { formatKstDate, formatKstTime } from '@/lib/format'
import { Button } from '@/ui'
import { useCommand, useLiveQuery, useNow } from '../my-seat/hooks'
import { Feedback, MockPayConfirm, Section, useNotice } from './shared'

const STATE_LABEL: Readonly<Record<LockerAvailability['state'], string>> = {
  free: '빈 칸',
  rented: '대여 중',
  mine: '내 사물함',
}

const PAST_LABEL = { returned: '반납함', expired: '만료됨' } as const

/** 지금 확인을 기다리는 동작. */
type Pending =
  | { readonly kind: 'rent'; readonly lockerNumber: LockerNumber }
  | { readonly kind: 'return'; readonly rental: LockerRental }

const until = (at: number) => `${formatKstDate(at)} ${formatKstTime(at)}까지`

function Lockers({ memberId, product }: { memberId: MemberId; product: PassProduct }) {
  const { lockers } = useServices()
  const now = useNow(30_000)
  const availability = useLiveQuery(`lockers:${memberId}`, () => lockers.listAvailability())
  const mine = useLiveQuery(`locker-rentals:${memberId}`, () => lockers.listMine())
  const command = useCommand()
  const notice = useNotice()
  const [pending, setPending] = useState<Pending | null>(null)

  const rentals = mine.data ?? []
  const active = rentals.filter((item) => rentalStatus(item, now) === 'active')
  const past = rentals
    .filter((item) => rentalStatus(item, now) !== 'active')
    .sort((a, b) => b.range.startAt - a.range.startAt)
  const loadError = availability.error ?? mine.error

  function reload() {
    availability.reload()
    mine.reload()
  }

  function ask(next: Pending | null) {
    command.clearError()
    notice.setNotice('')
    setPending(next)
  }

  async function rent(lockerNumber: LockerNumber, payment: MockPaymentOutcome) {
    notice.setNotice('')
    const result = await command.run(`locker-rent:${lockerNumber}`, (requestId) =>
      lockers.rent({ requestId, lockerNumber, expectedTotalWon: product.priceWon, payment }),
    )
    if (!result) return
    // 그사이 다른 사람이 빌렸을 수 있으므로 실패해도 다시 읽는다.
    reload()
    if (!result.ok) return
    setPending(null)
    notice.setNotice(`${lockerNumber}번 사물함을 빌렸어요.`)
  }

  async function giveBack(rental: LockerRental) {
    notice.setNotice('')
    const result = await command.run(`locker-return:${rental.id}`, (requestId) =>
      lockers.giveBack({ requestId, rentalId: rental.id }),
    )
    if (!result) return
    reload()
    if (!result.ok) return
    setPending(null)
    notice.setNotice(`${rental.lockerNumber}번 사물함을 반납했어요.`)
  }

  return (
    <>
      <Feedback
        notice={notice}
        error={(pending ? null : command.error) ?? loadError}
        onRetry={loadError ? reload : undefined}
      />

      {active.length > 0 && (
        <ul aria-label="내 사물함" className="mb-6 max-w-xl divide-y divide-line border-y border-line">
          {active.map((rental) => (
            <li key={rental.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div>
                <p className="text-lg font-bold">{rental.lockerNumber}번 사물함</p>
                <p className="text-muted">
                  {until(rental.range.endAt)} · 남은 {daysLeft(rental.range.endAt, now)}일
                </p>
              </div>
              <Button variant="secondary" disabled={command.busy} onClick={() => ask({ kind: 'return', rental })}>
                {rental.lockerNumber}번 반납
              </Button>
            </li>
          ))}
        </ul>
      )}

      {pending?.kind === 'return' && (
        <div role="group" aria-label="반납 확인" className="mb-6 max-w-xl rounded-xl bg-wood p-5">
          <p className="text-lg font-bold">{pending.rental.lockerNumber}번 사물함을 반납할까요?</p>
          <p className="mt-1">바로 다른 사람이 빌릴 수 있어요. 이 화면에서는 환불을 처리하지 않아요.</p>
          {command.error && (
            <p role="alert" className="mt-3 font-semibold text-danger">
              {command.error.message}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button disabled={command.busy} onClick={() => void giveBack(pending.rental)}>
              반납하기
            </Button>
            <Button variant="plain" disabled={command.busy} onClick={() => ask(null)}>
              취소
            </Button>
          </div>
        </div>
      )}

      {!availability.data ? (
        !loadError && <p className="text-muted">사물함을 확인하고 있어요.</p>
      ) : (
        <ul aria-label="사물함 고르기" className="grid max-w-xl grid-cols-3 gap-2 sm:grid-cols-4">
          {availability.data.map(({ lockerNumber, state }) => (
            <li key={lockerNumber}>
              <Button
                variant="secondary"
                className="w-full flex-col gap-0 px-1"
                disabled={state !== 'free' || command.busy}
                aria-pressed={pending?.kind === 'rent' && pending.lockerNumber === lockerNumber}
                onClick={() => ask({ kind: 'rent', lockerNumber })}
              >
                <span className="text-lg">{lockerNumber}번</span>
                <span className="text-sm font-normal">{STATE_LABEL[state]}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}

      {pending?.kind === 'rent' && (
        <MockPayConfirm
          title={`${pending.lockerNumber}번 ${product.name}`}
          detail={`지금부터 ${product.validDays}일 동안 빌려요.`}
          amountWon={product.priceWon}
          busy={command.busy}
          error={command.error}
          onPay={(payment) => void rent(pending.lockerNumber, payment)}
          onCancel={() => ask(null)}
        />
      )}

      {past.length > 0 && (
        <>
          <h3 className="mt-8 font-bold">지난 대여</h3>
          <ul className="mt-2 max-w-xl divide-y divide-line border-y border-line">
            {past.map((rental) => (
              <li key={rental.id} className="py-3 text-muted">
                {rental.lockerNumber}번 · {formatKstDate(rental.range.startAt)} 대여 ·{' '}
                {rentalStatus(rental, now) === 'returned' ? PAST_LABEL.returned : PAST_LABEL.expired}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

export function LockerSection({ memberId }: { memberId: MemberId }) {
  const { passes } = useServices()
  const product = passes.listProducts().find((item) => item.kind === 'locker')

  return (
    <Section
      title="사물함"
      summary={`${LOCKER_COUNT}칸(예시 값) 가운데 빈 칸을 골라 빌려요. 사물함 이용권으로는 입실할 수 없어요.`}
    >
      {product ? (
        <Lockers memberId={memberId} product={product} />
      ) : (
        <p className="text-muted">지금 빌릴 수 있는 사물함 상품이 없어요.</p>
      )}
    </Section>
  )
}

import { useId, useState } from 'react'
import { useServices } from '@/app/services'
import {
  MS_PER_DAY,
  SEATS,
  SEAT_ZONE_LABEL,
  type MemberId,
  type MockPaymentOutcome,
  type PassProduct,
  type SeatId,
  type SeatZone,
} from '@/contracts'
import { activeFixedSeats, daysLeft, occupiedSeats } from '@/domain/extras'
import { formatKstDate, formatKstTime } from '@/lib/format'
import { Button } from '@/ui'
import { useCommand, useLiveQuery, useNow } from '../my-seat/hooks'
import { zoneLabel } from '../my-seat/text'
import { Feedback, MockPayConfirm, Section, useNotice } from './shared'

const ZONES = Object.keys(SEAT_ZONE_LABEL) as SeatZone[]

function FixedSeats({ memberId, product }: { memberId: MemberId; product: PassProduct }) {
  const { passes, reservations, clock } = useServices()
  const now = useNow(30_000)
  const mine = useLiveQuery(`passes:${memberId}`, () => passes.listMine())
  // 지금부터 이용권 기간 전체에 다른 이용이 하나라도 있는 자리는 살 수 없다.
  const occupancy = useLiveQuery(`fixed-occupancy:${memberId}`, () => {
    const startAt = clock.now()
    return reservations.listOccupancy({ startAt, endAt: startAt + product.validDays * MS_PER_DAY })
  })
  const command = useCommand()
  const notice = useNotice()
  const [seatId, setSeatId] = useState<SeatId | ''>('')
  const [confirming, setConfirming] = useState<SeatId | null>(null)
  const selectId = useId()

  const owned = activeFixedSeats(mine.data ?? [], now)
  const taken = occupancy.data ? occupiedSeats(occupancy.data) : null
  const available = seatId !== '' && taken !== null && !taken.has(seatId)
  const loadError = mine.error ?? occupancy.error

  async function buy(target: SeatId, payment: MockPaymentOutcome) {
    notice.setNotice('')
    const result = await command.run(`fixed-seat:${target}`, (requestId) =>
      passes.purchase({
        requestId,
        expectedTotalWon: product.priceWon,
        payment,
        item: { kind: 'product', productId: product.id, seatId: target },
      }),
    )
    if (!result) return
    // 성공이든 실패든 저장소의 최신 상태를 다시 읽는다.
    mine.reload()
    occupancy.reload()
    if (!result.ok) return
    setConfirming(null)
    setSeatId('')
    notice.setNotice(`${target} 자리의 ${product.name}을 샀어요.`)
  }

  function cancel() {
    setConfirming(null)
    command.clearError()
  }

  return (
    <>
      <Feedback
        notice={notice}
        error={(confirming ? null : command.error) ?? loadError}
        onRetry={
          loadError
            ? () => {
                mine.reload()
                occupancy.reload()
              }
            : undefined
        }
      />

      {owned.length > 0 && (
        <ul aria-label="내 고정석" className="mb-6 max-w-xl divide-y divide-line border-y border-line">
          {owned.map((pass) => (
            <li key={pass.id} className="py-4">
              <p className="text-lg font-bold">
                {pass.seatId} · {zoneLabel(pass.seatId)}
              </p>
              <p>
                {formatKstDate(pass.expiresAt)} {formatKstTime(pass.expiresAt)}까지 · 남은 {daysLeft(pass.expiresAt, now)}일
              </p>
              <p className="text-muted">퇴실해도 이 기간에는 내 자리예요. 다른 회원은 예약할 수 없어요.</p>
            </li>
          ))}
        </ul>
      )}

      <div className="max-w-xl">
        <div className="grid gap-2">
          <label htmlFor={selectId} className="font-semibold">
            고정할 자리
          </label>
          <select
            id={selectId}
            className="qd-input"
            value={seatId}
            disabled={!taken}
            onChange={(event) => {
              setSeatId(event.target.value as SeatId | '')
              cancel()
              notice.setNotice('')
            }}
          >
            <option value="">{taken ? '자리를 골라 주세요' : '빈자리를 확인하고 있어요'}</option>
            {ZONES.map((zone) => (
              <optgroup key={zone} label={SEAT_ZONE_LABEL[zone]}>
                {SEATS.filter((seat) => seat.zone === zone).map((seat) => (
                  <option key={seat.id} value={seat.id} disabled={taken?.has(seat.id)}>
                    {seat.id}
                    {taken?.has(seat.id) ? ' · 선택 불가' : ''}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <p className="text-sm text-muted">{product.validDays}일 안에 다른 이용이 있는 자리는 고를 수 없어요.</p>
        </div>
        <Button
          className="mt-4"
          disabled={!available || command.busy}
          onClick={() => {
            command.clearError()
            notice.setNotice('')
            if (seatId !== '') setConfirming(seatId)
          }}
        >
          결제 내용 확인
        </Button>
      </div>

      {confirming && (
        <MockPayConfirm
          title={`${confirming} · ${zoneLabel(confirming)} ${product.name}`}
          detail={`지금부터 ${product.validDays}일 동안 이 자리는 나만 쓸 수 있어요.`}
          amountWon={product.priceWon}
          busy={command.busy}
          error={command.error}
          onPay={(payment) => void buy(confirming, payment)}
          onCancel={cancel}
        />
      )}
    </>
  )
}

export function FixedSeatSection({ memberId }: { memberId: MemberId }) {
  const { passes } = useServices()
  const product = passes.listProducts().find((item) => item.kind === 'fixed-seat')

  return (
    <Section title="고정석" summary="정해 둔 자리를 기간 동안 혼자 써요.">
      {product ? (
        <FixedSeats memberId={memberId} product={product} />
      ) : (
        <p className="text-muted">지금 살 수 있는 고정석권이 없어요.</p>
      )}
    </Section>
  )
}

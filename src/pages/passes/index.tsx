// 이용권 화면: 시간권, 충전권, 기간권을 모의 결제로 사고, 가진 이용권은 보관함에서 본다.
import { useCallback, useEffect, useRef, useState } from 'react'
import { PATHS } from '@/app/routes'
import { useAuthState, useServices } from '@/app/services'
import {
  MIN_USE_MINUTES,
  MS_PER_DAY,
  fail,
  ok,
  SEAT_ZONE_LABEL,
  SEATS,
  type AppError,
  type MockPaymentOutcome,
  type Pass,
  type PassProduct,
  type PassPurchaseItem,
  type SeatId,
  type UtcMs,
} from '@/contracts'
import { availableMinutes, pricingPolicy } from '@/domain/pricing'
import { formatKstDate, formatKstTime, formatMinutes, formatWon } from '@/lib/format'
import { KioskLock } from '@/pages/auth/kiosk'
import { heldMinutes, parseHours } from '@/pages/booking/availability'
import { Dialog, HoursField, MockBadge, PaymentChoice, Row } from '@/pages/booking/checkout'
import { uncertain, useApproval } from '@/pages/booking/useApproval'
import { useLiveQuery, useNow } from '@/pages/my-seat/hooks'
import { Button, ButtonLink } from '@/ui'

const TABS = [
  { id: 'time', label: '시간권' },
  { id: 'charge', label: '충전권' },
  { id: 'period', label: '기간권' },
  { id: 'wallet', label: '보관함' },
] as const
type Tab = (typeof TABS)[number]['id']

const TAB_NOTE: Readonly<Record<Exclude<Tab, 'wallet'>, string>> = {
  time: '일찍 퇴실해도 예약한 시간만큼 차감돼요.',
  charge: '입실부터 퇴실까지 흐른 시간만큼 빼요. 외출한 시간도 포함해요.',
  period: '기간 안에서 빈자리를 예약해요. 한 번에 최대 12시간이에요.',
}

/** 사려고 고른 것. 확인 창이 이 값을 보여 준다. */
interface Order {
  readonly product: PassProduct
  readonly item: PassPurchaseItem
}

/** 비교를 돕는 환산액. 시간을 주는 상품은 시간당, 기간 상품은 하루당이다. */
function unitPrice(product: PassProduct): string {
  const { priceWon, grantMinutes, validDays } = product
  return grantMinutes === null
    ? `하루당 약 ${formatWon(Math.round(priceWon / validDays))}`
    : `시간당 약 ${formatWon(Math.round((priceWon * 60) / grantMinutes))}`
}

// 기간권은 하루에 실제로 쓸 시간을 직접 골라 비교한다.
function hourlyEstimate(product: PassProduct, dailyHours: number) {
  return formatWon(Math.round(product.priceWon / (product.validDays * dailyHours)))
}

const expiryText = (at: UtcMs) => `${formatKstDate(at)} ${formatKstTime(at)}`

const seatOf = (item: PassPurchaseItem) => (item.kind === 'product' ? item.seatId : null)

function ProductRow({ product, now, dailyHours, onBuy, children }: {
  product: PassProduct
  now: UtcMs
  dailyHours?: number
  onBuy?: () => void
  children?: React.ReactNode
}) {
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-2 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-6">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h3 className="text-xl font-bold">{product.name}</h3>
          <p className="font-semibold text-brand-dark">{unitPrice(product)}</p>
        </div>
        {dailyHours && (
          <p className="mt-1 text-sm text-brand-dark">매일 {dailyHours}시간 이용 시 시간당 약 {hourlyEstimate(product, dailyHours)}</p>
        )}
        <p className="mt-1 text-sm text-muted">
          {product.validDays}일권 · 예상 만료 {expiryText(now + product.validDays * MS_PER_DAY)}
        </p>
      </div>
      <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-5">
        <p className="text-lg font-bold tabular-nums sm:text-2xl">{formatWon(product.priceWon)}</p>
        {onBuy ? (
          <Button aria-label={`${product.name} 사기`} onClick={onBuy}>
            사기
          </Button>
        ) : (
          <ButtonLink to={`${PATHS.auth}?next=${PATHS.passes}`} aria-label={`로그인하고 ${product.name} 사기`}>
            로그인
          </ButtonLink>
        )}
      </div>
      {children && <div className="col-span-2">{children}</div>}
    </li>
  )
}

/** 고정석으로 고를 자리. 30일 내내 비어 있는 자리만 보여 준다. */
function FixedSeatSelect({ product, value, onChange }: { product: PassProduct; value: SeatId | ''; onChange: (next: SeatId | '') => void }) {
  const { reservations, clock } = useServices()
  const occupancy = useLiveQuery(`fixed:${product.id}`, () => {
    const at = clock.now()
    return reservations.listOccupancy({ startAt: at, endAt: at + product.validDays * MS_PER_DAY })
  })
  const taken = new Set(occupancy.data?.map((item) => item.seatId))
  const free = SEATS.filter((seat) => !taken.has(seat.id))
  useEffect(() => {
    if (value && occupancy.data?.some((row) => row.seatId === value)) onChange('')
  }, [value, occupancy.data, onChange])

  return (
    <label className="mt-3 grid max-w-xs gap-2">
      <span className="font-semibold">고정할 자리</span>
      <select
        className="qd-input"
        value={value}
        disabled={!occupancy.data}
        onChange={(event) => onChange(event.target.value as SeatId | '')}
      >
        <option value="">{occupancy.data ? `빈자리 ${free.length}석 중 고르기` : '빈자리 확인 중'}</option>
        {free.map((seat) => (
          <option key={seat.id} value={seat.id}>
            {seat.id} · {SEAT_ZONE_LABEL[seat.zone]}
          </option>
        ))}
      </select>
      {occupancy.error && (
        <span role="alert" className="text-sm text-danger">
          {occupancy.error.message}
        </span>
      )}
    </label>
  )
}

/** 내가 산 이용권. 만료가 빠른 것부터 보여 준다. */
function Wallet({ now }: { now: UtcMs }) {
  const { passes, reservations } = useServices()
  const mine = useLiveQuery('wallet:passes', () => passes.listMine())
  const booked = useLiveQuery('wallet:reservations', () => reservations.listMine())

  if (mine.error) return <p role="alert" className="mt-4 text-danger">{mine.error.message}</p>
  if (booked.error) return <p role="alert" className="mt-4 text-danger">{booked.error.message}</p>
  if (!mine.data || !booked.data) return <p className="mt-4 text-muted">보관함을 확인하고 있어요.</p>
  if (mine.data.length === 0) return <p className="mt-4">아직 산 이용권이 없어요.</p>

  return (
    <ul className="mt-2 divide-y divide-line border-b border-line">
      {mine.data.map((pass: Pass) => {
        const held = heldMinutes(booked.data ?? [], pass.id)
        const available = availableMinutes(pass, held)
        const expired = pass.expiresAt <= now
        const usable = !expired && (available === null || available >= MIN_USE_MINUTES) &&
          pass.expiresAt >= now + MIN_USE_MINUTES * 60_000
        const state = expired ? '✕ 만료' : pass.remainingMinutes === 0 ? '– 모두 사용' : usable ? '✓ 사용 가능'
          : held > 0 && available === 0 ? '예약에 사용 중' : '예약 가능 시간 1시간 미만'
        return (
          <li key={pass.id} className="flex flex-wrap items-center justify-between gap-3 py-5">
            <div>
              <h3 className="text-xl font-bold">
                {pass.name}
                {pass.seatId && ` · ${pass.seatId} 자리`}
              </h3>
              <p className={usable ? 'font-semibold text-brand-dark' : 'font-semibold text-muted'}>{state}</p>
              <p>
                {pass.remainingMinutes === null
                  ? '기간 이용'
                  : `남은 시간 ${formatMinutes(pass.remainingMinutes)}${held > 0 ? ` (예약에 잡힌 ${formatMinutes(held)} 포함)` : ''}`}
              </p>
              {held > 0 && available !== null && <p>새 예약에 쓸 수 있는 시간 {formatMinutes(available)}</p>}
              <p className="text-sm text-muted">만료 {expiryText(pass.expiresAt)}</p>
            </div>
            {usable && (
              <ButtonLink variant="secondary" to={PATHS.booking} state={{ passId: pass.id, seatId: pass.seatId, minutes: available }}>
                이 이용권으로 예약
              </ButtonLink>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function Passes() {
  const { passes, reservations, clock } = useServices()
  const auth = useAuthState()
  const signedIn = auth.status === 'signed-in'
  const now = useNow(30_000)
  const command = useApproval()
  const [dailyHours, setDailyHours] = useState(2)
  const [tab, setTab] = useState<Tab>('time')
  const [hours, setHours] = useState('3')
  const [fixedSeat, setFixedSeat] = useState<SeatId | ''>('')
  const [order, setOrder] = useState<Order | null>(null)
  const [bought, setBought] = useState<{ pass: Pass; paidWon: number } | null>(null)
  const doneHeading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (bought) doneHeading.current?.focus()
  }, [bought])

  const products = passes.listProducts()
  const minutes = parseHours(hours)
  const custom = minutes === null ? null : pricingPolicy.customTimeProduct(minutes)

  function open(product: PassProduct, item: PassPurchaseItem) {
    command.clearError()
    setBought(null)
    setOrder({ product, item })
  }
  const { clearError } = command
  const close = useCallback(() => { clearError(); setOrder(null) }, [clearError])

  async function confirm(payment: MockPaymentOutcome) {
    if (!order) return
    const { product, item } = order
    const seatId = seatOf(item)
    const action = `pass:${product.id}:${seatId ?? ''}:${product.priceWon}:${payment}`
    const result = await command.approve(action, async () => {
      // 상품을 다시 찾고, 고정석이면 지금부터 만료까지 겹치는 이용이 있는지도 확인한다.
      const custom = item.kind === 'custom-time' ? pricingPolicy.customTimeProduct(item.minutes) : null
      const latest = custom?.ok ? custom.value : passes.listProducts().find((entry) => entry.id === product.id)
      if (!latest || latest.priceWon !== product.priceWon || latest.validDays !== product.validDays) {
        return fail('price-changed', '상품이 바뀌었어요. 가격과 유효기간을 확인하고 다시 골라 주세요.')
      }
      if (seatId) {
        const startAt = clock.now()
        const rows = await reservations.listOccupancy({ startAt, endAt: startAt + product.validDays * MS_PER_DAY })
        if (!rows.ok) return rows
        if (rows.value.some((row) => row.seatId === seatId)) {
          return fail('seat-taken', `${seatId}에 다른 이용이 잡혔어요. 고정할 자리를 다시 골라 주세요.`)
        }
      }
      return ok(null)
    }, (requestId) => passes.purchase({ requestId, item, expectedTotalWon: product.priceWon, payment }))
    if (!result) return
    // 저장소가 확정한 뒤에만 보관함에 담았다고 알린다.
    if (result.ok) {
      setBought({ pass: result.value, paidWon: product.priceWon })
      setOrder(null)
      setFixedSeat('')
    } else if (result.error.code === 'seat-taken' || result.error.code === 'price-changed') {
      setFixedSeat('')
      setOrder(null)
    }
  }

  const buy = (product: PassProduct, item: PassPurchaseItem) => (signedIn ? () => open(product, item) : undefined)

  return (
    <>
      {bought ? (
        <section aria-labelledby="bought-title" className="mt-6 rounded-2xl border border-brand bg-selected p-5">
          <h2 id="bought-title" ref={doneHeading} tabIndex={-1} className="text-2xl font-bold">
            {bought.pass.name}을 보관함에 담았어요
          </h2>
          <p className="mt-2">
            모의 결제 {formatWon(bought.paidWon)} · {expiryText(bought.pass.expiresAt)}에 만료
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <ButtonLink to={PATHS.booking} state={{ passId: bought.pass.id, seatId: bought.pass.seatId, minutes: bought.pass.remainingMinutes }}>
              이 이용권으로 예약
            </ButtonLink>
            <Button
              variant="secondary"
              onClick={() => {
                setBought(null)
                setTab('wallet')
              }}
            >
              보관함 보기
            </Button>
          </div>
          <KioskLock done />
        </section>
      ) : (
        <KioskLock />
      )}

      <div role="group" aria-label="이용권 종류" className="mt-6 grid grid-cols-4 rounded-xl border border-line bg-surface p-1 sm:max-w-md">
        {TABS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => { setTab(id); command.clearError() }}
            className="min-h-11 rounded-lg text-sm font-semibold text-muted aria-pressed:bg-brand aria-pressed:text-white sm:text-base">
            {label}
          </button>
        ))}
      </div>

      {!order && command.error && <p className="mt-4 font-semibold text-danger" role="alert">{command.error.message}</p>}
      <section aria-labelledby="tab-title" className="mt-7">
        <h2 id="tab-title" className="text-2xl font-bold">
          {TABS.find((item) => item.id === tab)!.label}
        </h2>
        {tab === 'wallet' ? (
          signedIn ? (
            <Wallet now={now} />
          ) : (
            <div className="mt-4">
              <p className="mb-4">로그인하면 보관함을 볼 수 있어요.</p>
              <ButtonLink to={`${PATHS.auth}?next=${PATHS.passes}`}>로그인</ButtonLink>
            </div>
          )
        ) : (
          <>
            <p className="mt-2 text-muted">{TAB_NOTE[tab]}</p>
            <p className="mt-1 text-sm text-muted">모의 결제 · 요금과 예상 만료일은 예시 값이에요.</p>
            {tab === 'period' && (
              <label className="mt-4 flex flex-wrap items-center gap-2">
                <span className="font-semibold">하루 이용 시간 (예시 값)</span>
                <select className="qd-input w-auto" value={dailyHours} onChange={(event) => setDailyHours(Number(event.target.value))}>
                  {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1}시간</option>)}
                </select>
              </label>
            )}
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {products
                .filter((product) => (tab === 'period' ? product.kind === 'period' || product.kind === 'fixed-seat' : product.kind === tab))
                .map((product) => {
                  if (product.kind !== 'fixed-seat') {
                    const item: PassPurchaseItem = { kind: 'product', productId: product.id, seatId: null }
                    return <ProductRow key={product.id} product={product} now={now} dailyHours={tab === 'period' ? dailyHours : undefined} onBuy={buy(product, item)} />
                  }
                  return (
                    <ProductRow
                      key={product.id}
                      product={product}
                      now={now}
                      dailyHours={dailyHours}
                      onBuy={
                        signedIn
                          ? () => {
                              if (fixedSeat) open(product, { kind: 'product', productId: product.id, seatId: fixedSeat })
                              else document.getElementById('fixed-hint')?.focus()
                            }
                          : undefined
                      }
                    >
                      <FixedSeatSelect key={command.error?.code} product={product} value={fixedSeat} onChange={setFixedSeat} />
                      <p id="fixed-hint" tabIndex={-1} className="mt-1 text-sm text-muted">
                        자리를 먼저 고른 뒤 사기를 눌러 주세요. 지정한 자리에서만 쓸 수 있어요.
                      </p>
                    </ProductRow>
                  )
                })}
            </ul>
          </>
        )}

        {tab === 'time' && (
          <div className="mt-6 rounded-xl bg-wood/60 p-4 sm:grid sm:grid-cols-2 sm:items-center sm:gap-x-8 sm:p-6">
            <h3 className="text-xl font-bold sm:col-span-2">직접 입력</h3>
            <div className="mt-3">
              <HoursField label="살 시간" value={hours} onChange={setHours} />
            </div>
            {custom?.ok && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p>
                  <strong className="text-2xl">{formatWon(custom.value.priceWon)}</strong>
                  <span className="block text-sm text-muted">
                    {unitPrice(custom.value)} · {custom.value.validDays}일권
                    <span className="block">예상 만료 {expiryText(now + custom.value.validDays * MS_PER_DAY)}</span>
                  </span>
                </p>
                {signedIn ? (
                  <Button onClick={() => open(custom.value, { kind: 'custom-time', minutes: minutes! })}>직접 입력한 시간 사기</Button>
                ) : (
                  <ButtonLink to={`${PATHS.auth}?next=${PATHS.passes}`}>로그인하고 사기</ButtonLink>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {order && (
        <OrderDialog
          order={order}
          now={now}
          busy={command.busy}
          error={command.error}
          onConfirm={(payment) => void confirm(payment)}
          onClose={close}
        />
      )}
    </>
  )
}

function OrderDialog({
  order,
  now,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  order: Order
  now: UtcMs
  busy: boolean
  error: AppError | null
  onConfirm: (payment: MockPaymentOutcome) => void
  onClose: () => void
}) {
  const [payment, setPayment] = useState<MockPaymentOutcome>('approve')
  const { product, item } = order
  const seatId = seatOf(item)

  return (
    <Dialog title="모의 결제 확인" busy={busy} onClose={onClose}>
      <MockBadge />
      <dl className="mt-3 divide-y divide-line border-y border-line">
        <Row term="상품">{product.name}</Row>
        {seatId && <Row term="고정석">{seatId}</Row>}
        <Row term="만료">{expiryText(now + product.validDays * MS_PER_DAY)}</Row>
        <Row term="낼 금액">
          <span className="text-xl">{formatWon(product.priceWon)}</span>
        </Row>
      </dl>
      <PaymentChoice disabled={busy || uncertain(error)} value={payment} onChange={setPayment} />
      {error && (
        <p role="alert" className="mt-3 font-semibold text-danger">
          {error.message}
          {(error.code === 'offline' || error.code === 'unknown') && ' 다시 눌러도 한 번만 구매돼요.'}
          {error.code === 'payment-failed' && ' 보관함은 바뀌지 않았어요.'}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-3">
        <Button disabled={busy} onClick={() => onConfirm(payment)}>
          {busy ? '확인하는 중' : '모의 결제하고 사기'}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={onClose}>
          {uncertain(error) ? '닫기' : '취소'}
        </Button>
      </div>
    </Dialog>
  )
}

export default function PassesPage() {
  const auth = useAuthState()
  // 계정이 바뀌면 앞 사람의 확인 창과 안내를 버린다.
  const account = auth.status === 'signed-in' ? auth.member.id : auth.status

  return (
    <div className="mx-auto max-w-4xl px-5 py-8 sm:px-6">
      <h1 className="text-3xl font-bold">이용권</h1>
      {auth.status === 'loading' ? <p className="mt-6 text-muted">로그인 상태를 확인하고 있어요.</p> : <Passes key={account} />}
    </div>
  )
}

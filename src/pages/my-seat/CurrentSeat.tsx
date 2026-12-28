import { useRef, useState, type MouseEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { safeNext } from '@/app/next'
import { PATHS } from '@/app/routes'
import { useServices } from '@/app/services'
import type { CurrentUse } from '@/contracts'
import { measureUsage, outingStatus } from '@/domain/session'
import { isFree } from '@/domain/pricing'
import { formatKstDate, formatKstTime, formatMinutes, formatWon } from '@/lib/format'
import { Row } from '@/pages/booking/checkout'
import { Button, ButtonLink } from '@/ui'
import { useLiveQuery, useNow, type Command } from './hooks'
import { CheckOutPanel, ExtendPanel, SpeakerPanel } from './panels'
import { formatCountdown, formatRange, zoneLabel } from './text'

type PanelName = 'extend' | 'checkout' | 'speaker'

interface CurrentSeatProps {
  readonly current: CurrentUse
  readonly command: Command
  /** 새 동작을 시작할 때 앞선 안내를 지운다. */
  readonly onStart: () => void
  readonly onDone: (message: string) => void
}

/** 이용 중이거나 외출 중인 내 좌석. */
export function CurrentSeat({ current, command, onStart, onDone }: CurrentSeatProps) {
  const { sessions, passes } = useServices()
  const now = useNow()
  const { session, reservation, speaker } = current
  const { funding } = reservation
  // 체험 화면에서 스피커를 빌리러 왔으면 그 창을 바로 열고, 모의 결제가 끝나면 체험 화면으로 돌려보낸다.
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const returnTo = safeNext(params.get('next'))
  const [panel, setPanel] = useState<PanelName | null>(params.get('panel') === 'speaker' ? 'speaker' : null)
  const opener = useRef<HTMLButtonElement | null>(null)

  const myPasses = useLiveQuery(`passes:${session.memberId}`, () => passes.listMine())
  const pass = funding.kind === 'pass' ? (myPasses.data?.find((item) => item.id === funding.passId) ?? null) : null

  const away = session.state === 'away'
  const outing = outingStatus(session, now)
  const activeSpeaker = speaker !== null && speaker.status === 'active' && now < speaker.range.endAt ? speaker : null
  const usage = measureUsage(session, Math.min(now, session.endsAt))
  // 외출 중에는 퇴실만 고를 수 있다. 스피커를 이미 빌렸으면 추가 창을 닫는다.
  const shown = (away && panel !== 'checkout') || (panel === 'speaker' && activeSpeaker) ? null : panel

  function open(name: PanelName, event: MouseEvent<HTMLButtonElement>) {
    opener.current = event.currentTarget
    onStart()
    setPanel(name)
  }
  function close() {
    command.clearError()
    setPanel(null)
    opener.current?.focus()
  }
  function finish(message: string) {
    setPanel(null)
    onDone(message)
  }

  async function toggleOuting() {
    onStart()
    setPanel(null)
    const result = await command.run(`outing:${away ? 'end' : 'start'}:${session.outings.length}`, (requestId) =>
      away ? sessions.endOuting({ requestId }) : sessions.startOuting({ requestId }),
    )
    if (result?.ok) onDone(away ? '복귀했어요.' : '외출했어요.')
  }

  const panelProps = { current, pass, command, now, onDone: finish, onClose: close }
  // 이용권 정보를 읽기 전에는 잔액을 잘못 보여 주지 않도록 창을 열지 않는다.
  const passReady = funding.kind !== 'pass' || pass !== null

  return (
    <div className="mt-6 grid items-start gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section aria-labelledby="seat-title" className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-4">
          <h2 id="seat-title" className="text-3xl font-bold sm:text-4xl">
            {session.seatId} · {zoneLabel(session.seatId)}
          </h2>
          <p className="font-semibold text-brand">{away ? '외출 중' : '이용 중'}</p>
        </div>
        <p className="mt-2 text-muted">{formatRange(reservation.range)}</p>
        <p className="mt-6 text-muted">남은 시간</p>
        <p
          role="timer"
          aria-label="남은 시간"
          className="text-[clamp(3rem,16vw,5rem)] leading-tight font-bold text-brand tabular-nums"
        >
          {formatCountdown(session.endsAt - now)}
        </p>

        {outing && (
          <div className="mt-5 rounded-xl bg-selected px-5 py-4">
            <p className="font-bold">자리는 유지되고 이용 시간은 계속 차감돼요</p>
            <p className="mt-1">
              복귀 마감 <strong>{formatKstTime(outing.returnDueAt)}</strong> ·{' '}
              <span role="timer" aria-label="복귀까지 남은 시간" className="tabular-nums">
                {formatCountdown(outing.remainingMs)}
              </span>{' '}
              남음
            </p>
            {outing.limitedBy === 'use-end' && <p>이용 종료가 먼저라 종료 시각까지 돌아와야 해요.</p>}
            {outing.shouldWarn && (
              <p role="alert" className="mt-2 font-bold text-danger">
                외출한 지 50분이 지났어요. 마감 전에 복귀해 주세요.
              </p>
            )}
            <p className="mt-1 text-sm">마감까지 돌아오지 않으면 자동으로 퇴실돼요.</p>
          </div>
        )}

        <div className={`mt-7 grid grid-cols-2 gap-3 ${away ? '' : 'sm:grid-cols-4'}`}>
          <Button variant={away ? 'primary' : 'secondary'} disabled={command.busy} onClick={() => void toggleOuting()}>
            {away ? '복귀' : '외출'}
          </Button>
          {!away && (
            <>
              <Button
                variant="secondary"
                aria-expanded={shown === 'extend'}
                disabled={!passReady}
                onClick={(event) => open('extend', event)}
              >
                시간 연장
              </Button>
              {/* 이동은 예약 화면의 지도와 3D를 그대로 쓴다. */}
              <ButtonLink variant="secondary" to={`${PATHS.booking}?mode=move`}>
                좌석 이동
              </ButtonLink>
            </>
          )}
          <Button
            variant="secondary"
            aria-expanded={shown === 'checkout'}
            disabled={!passReady}
            onClick={(event) => open('checkout', event)}
          >
            퇴실
          </Button>
        </div>
        {away && <p className="mt-3 text-sm text-muted">연장, 좌석 이동, 스피커 추가는 복귀한 뒤에 할 수 있어요.</p>}

        {shown === 'extend' && <ExtendPanel {...panelProps} />}
        {shown === 'checkout' && <CheckOutPanel {...panelProps} />}
        {shown === 'speaker' && (
          <SpeakerPanel
            {...panelProps}
            onDone={(message) => (returnTo ? void navigate(returnTo, { replace: true }) : finish(message))}
          />
        )}
        {command.error && (
          <p role="alert" className="mt-4 font-semibold text-danger">
            {command.error.message}
          </p>
        )}
      </section>

      <dl aria-label="이용 정보" className="min-w-0 divide-y divide-line border-y border-line">
        <Row term="이용권">
          {funding.kind === 'mock-payment' ? (
            <>
              {isFree() ? '학교 자습실' : '1회 결제'}
              <span className="block text-sm font-normal text-muted">
                좌석 요금 {formatWon(reservation.seatAmountWon)}
              </span>
            </>
          ) : pass ? (
            <>
              {pass.name}
              <span className="block text-sm font-normal text-muted">
                {pass.remainingMinutes === null
                  ? '기간 안에서 이용'
                  : `남은 시간 ${formatMinutes(pass.remainingMinutes)} (퇴실할 때 차감)`}
              </span>
              <span className="block text-sm font-normal text-muted">{formatKstDate(pass.expiresAt)} 만료</span>
            </>
          ) : (
            '확인하는 중'
          )}
        </Row>
        <Row term="스피커">
          {activeSpeaker ? (
            `대여 중 · ${formatKstTime(activeSpeaker.range.endAt)}까지`
          ) : (
            <>
              빌리지 않음
              {!away && (
                <Button
                  variant="plain"
                  aria-expanded={shown === 'speaker'}
                  onClick={(event) => open('speaker', event)}
                  className="ml-4"
                >
                  스피커 추가
                </Button>
              )}
            </>
          )}
        </Row>
        <Row term="순착석">
          {formatMinutes(usage.netSeatedMinutes)}
          <span className="block text-sm font-normal text-muted">입실 후 외출을 뺀 시간</span>
        </Row>
      </dl>
    </div>
  )
}

// 좌석 이동: 예약 화면과 같은 지도를 쓰고, 지금 자리를 표시한 채 옮길 자리를 확인한다.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useCurrentUse } from '@/app/currentUse'
import { PATHS } from '@/app/routes'
import { useServices } from '@/app/services'
import { ok, type CurrentUse, type SeatId } from '@/contracts'
import { formatKstTime } from '@/lib/format'
import { KioskLock } from '@/pages/auth/kiosk'
import { useCommand, useLiveQuery, useNow } from '@/pages/my-seat/hooks'
import { Button, ButtonLink } from '@/ui'
import { seatStates } from './availability'
import { Dialog, Row } from './checkout'
import { SeatPicker } from './SeatPicker'
import { MARKS, type SeatMark } from './status'
import { notSent, uncertain } from './useApproval'

/** 옮길 수 없는 이유를 알리고 돌아갈 길을 보여 준다. */
function Unavailable({ message }: { message: string }) {
  return (
    <div className="mt-6">
      <KioskLock />
      <p className="mb-5 text-lg">{message}</p>
      <div className="flex flex-wrap gap-3">
        <ButtonLink to={PATHS.mySeat}>내 좌석 열기</ButtonLink>
        <ButtonLink variant="secondary" to={PATHS.booking}>
          좌석 예약하기
        </ButtonLink>
      </div>
    </div>
  )
}

export function MoveSeat() {
  const { status, current, refresh } = useCurrentUse()
  const [moved, setMoved] = useState<{ seatId: SeatId; endsAt: number } | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (moved) heading.current?.focus()
  }, [moved])

  if (moved) {
    return (
      <section aria-labelledby="moved-title" className="mt-6 rounded-2xl border border-brand bg-selected p-5">
        <h2 id="moved-title" ref={heading} tabIndex={-1} className="text-2xl font-bold">
          {moved.seatId} 자리로 옮겼어요
        </h2>
        <p className="mt-2">종료 시각은 {formatKstTime(moved.endsAt)} 그대로이고 추가 결제는 없어요.</p>
        <div className="mt-4">
          <ButtonLink to={PATHS.mySeat}>내 좌석 열기</ButtonLink>
        </div>
        <KioskLock done />
      </section>
    )
  }
  if (status === 'loading') return <p className="mt-6 text-muted">이용 상태를 확인하고 있어요.</p>
  if (!current) {
    return (
      <Unavailable
        message={status === 'error' ? '이용 상태를 확인하지 못했어요.' : '옮길 수 있는 이용이 없어요. 입실한 뒤에 옮길 수 있어요.'}
      />
    )
  }
  if (current.session.state !== 'in-use') return <Unavailable message="외출에서 돌아온 뒤 옮길 수 있어요." />
  return (
    <MoveCurrent
      current={current}
      onMoved={(next) => {
        setMoved(next)
        void refresh()
      }}
    />
  )
}

function MoveCurrent({ current, onMoved }: { current: CurrentUse; onMoved: (next: { seatId: SeatId; endsAt: number }) => void }) {
  const { reservations, sessions, passes, clock, sync } = useServices()
  const { session, reservation, speaker } = current
  const command = useCommand()
  const now = useNow(10_000)
  const [chosen, setChosen] = useState<SeatId | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const [notice, setNotice] = useState('')
  const pendingAction = useRef<string | null>(null)

  // 지금부터 이용이 끝날 때까지 비어 있는 자리만 고를 수 있다.
  const occupancy = useLiveQuery(`move:${session.seatId}:${session.endsAt}`, () =>
    reservations.listOccupancy({ startAt: clock.now(), endAt: session.endsAt }),
  )
  const myPasses = useLiveQuery(`passes:${session.memberId}`, async () => (session.memberId ? passes.listMine() : ok([])))
  const reloadOccupancy = occupancy.reload
  useEffect(() => {
    const timer = window.setInterval(reloadOccupancy, 30_000)
    return () => window.clearInterval(timer)
  }, [reloadOccupancy])

  const states = useMemo(() => {
    if (!occupancy.data || !myPasses.data) return null
    const fixed = myPasses.data.flatMap((pass) =>
      pass.kind === 'fixed-seat' && pass.seatId && pass.expiresAt >= session.endsAt ? [pass.seatId] : [],
    )
    return seatStates(occupancy.data, new Set(fixed))
  }, [myPasses.data, occupancy.data, session.endsAt])
  const roomRows = useMemo(() => [...(states ?? [])].map(([seatId, state]) => ({ seatId, state })), [states])

  const fundingId = reservation.funding.kind === 'pass' ? reservation.funding.passId : null
  const fixedOnly = myPasses.data?.some((pass) => pass.id === fundingId && pass.kind === 'fixed-seat')

  // 고른 뒤 다른 사람이 잡으면 선택을 풀고 다시 고르게 한다.
  const taken = chosen && chosen !== session.seatId ? states?.get(chosen) : undefined
  if (chosen && taken && !command.busy && !reviewing) {
    setChosen(null)
    setReviewing(false)
    setNotice(`${chosen} 자리에 다른 이용이 잡혔어요. 다른 자리를 골라 주세요.`)
  }

  function pick(next: SeatId) {
    command.clearError()
    if (!states) return
    if (next === session.seatId) return setNotice('지금 앉은 자리예요.')
    const state = states.get(next)
    if (state) return setNotice(`${next} 자리는 ${MARKS[state].label} 상태라 고를 수 없어요.`)
    setNotice('')
    pendingAction.current = null
    setChosen(next)
  }

  const markOf = (id: SeatId): SeatMark =>
    !states ? 'loading' : id === session.seatId ? 'current' : id === chosen ? 'selected' : (states.get(id) ?? 'available')

  async function confirm() {
    if (!chosen) return
    // 응답이 유실된 사이 이용 기록이 새로고침되어도 같은 요청 번호를 재사용한다.
    const retrying = pendingAction.current !== null
    const action = pendingAction.current ?? `move:${session.moves.length}:${chosen}`
    await command.run(action, async (requestId) => {
      if (!retrying && sync.getConnection() === 'offline') return notSent()
      pendingAction.current = action
      const result = await sessions.move({ requestId, toSeatId: chosen })
      if (result.ok) {
        pendingAction.current = null
        onMoved({ seatId: result.value.session.seatId, endsAt: result.value.session.endsAt })
      } else if (!uncertain(result.error)) {
        // 실패하면 지금 자리는 그대로다.
        pendingAction.current = null
        setReviewing(false)
        if (result.error.code === 'seat-taken') setChosen(null)
        occupancy.reload()
      }
      return result
    })
  }

  const closeReview = useCallback(() => setReviewing(false), [])
  const hasSpeaker = speaker !== null && speaker.status === 'active' && now < speaker.range.endAt
  const error = occupancy.error ?? myPasses.error ?? command.error

  if (fixedOnly) return <Unavailable message="고정석권은 지정한 자리에서만 쓸 수 있어요." />

  return (
    <>
      <KioskLock />
      <p className="mt-4">
        지금 자리는 <strong>{session.seatId}</strong>예요. 옮길 자리를 고르고 3D로 확인해 보세요. {formatKstTime(session.endsAt)}까지
        비어 있는 자리만 고를 수 있어요.
      </p>
      <p aria-live="polite" className={notice ? 'mt-2 font-semibold text-danger' : 'sr-only'}>
        {notice}
      </p>
      {error && !reviewing && (
        <p role="alert" className="mt-2 font-semibold text-danger">
          {error.message}
        </p>
      )}

      <SeatPicker
        selected={chosen}
        markOf={markOf}
        occupancy={roomRows}
        speakerSeat={hasSpeaker ? chosen : null}
        onPick={pick}
        moving
      >
        <p className="text-muted">추가 결제는 없고 종료 시각, 이용권, 스피커는 그대로예요.</p>
      </SeatPicker>

      <section
        aria-label="이동 요약"
        className="qd-summary"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            <strong className="text-lg">
              {session.seatId} → {chosen ?? '옮길 자리 고르기'}
            </strong>
            <span className="block text-sm text-muted">추가 결제 없음</span>
          </p>
          <div className="ml-auto flex gap-3">
            <ButtonLink variant="secondary" to={PATHS.mySeat}>
              이동 취소
            </ButtonLink>
            <Button disabled={!chosen || !states || Boolean(occupancy.error || myPasses.error)} onClick={() => setReviewing(true)}>
              이동 확인
            </Button>
          </div>
        </div>
      </section>

      {reviewing && chosen && (
        <Dialog title="좌석 이동 확인" busy={command.busy} onClose={closeReview}>
          <dl className="mt-3 divide-y divide-line border-y border-line">
            <Row term="지금 자리">{session.seatId}</Row>
            <Row term="옮길 자리">{chosen}</Row>
            <Row term="종료 시각">{formatKstTime(session.endsAt)} 그대로</Row>
            <Row term="스피커">{hasSpeaker ? '그대로 이어짐' : '빌린 스피커 없음'}</Row>
            <Row term="추가 결제">없음</Row>
          </dl>
          {command.error && (
            <p role="alert" className="mt-3 font-semibold text-danger">
              {command.error.message}
              {uncertain(command.error) && ' 다시 눌러도 한 번만 옮겨요.'}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <Button disabled={command.busy} onClick={() => void confirm()}>
              이동 확정
            </Button>
            <Button variant="secondary" disabled={command.busy} onClick={closeReview}>
              취소
            </Button>
          </div>
        </Dialog>
      )}
    </>
  )
}

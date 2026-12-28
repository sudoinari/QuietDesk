import { useId, useState } from 'react'
import { PATHS } from '@/app/routes'
import { useServices } from '@/app/services'
import type { EntryCode, MemberId, ReservationId } from '@/contracts'
import { entryReservations, qrPath, secondsLeft } from '@/domain/extras'
import { Button, ButtonLink } from '@/ui'
import { useCommand, useLiveQuery, useNow } from '../my-seat/hooks'
import { formatRange, zoneLabel } from '../my-seat/text'
import { Feedback, Section, useNotice } from './shared'

interface Issued {
  readonly reservationId: ReservationId
  readonly entry: EntryCode
  readonly used: boolean
}

/** 일회용 코드를 QR 그림으로 그린다. 흰 바탕에 어두운 칸이어야 잘 읽힌다. */
function QrImage({ code }: { code: string }) {
  const { size, path } = qrPath(code)
  return (
    <svg
      role="img"
      aria-label="일회용 출입 QR"
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className="w-full max-w-60 bg-surface text-ink"
    >
      <path d={path} fill="currentColor" />
    </svg>
  )
}

export function EntryPassSection({ memberId }: { memberId: MemberId }) {
  const { reservations, entryCodes } = useServices()
  const now = useNow()
  const mine = useLiveQuery(`reservations:${memberId}`, () => reservations.listMine())
  const command = useCommand()
  const notice = useNotice()
  const [chosenId, setChosenId] = useState('')
  const [issued, setIssued] = useState<Issued | null>(null)
  const selectId = useId()

  const options = entryReservations(mine.data ?? [], now)
  const selected = options.find((item) => item.id === chosenId) ?? options[0]
  // 다른 예약을 고르거나 예약이 끝나면 앞의 QR을 보이지 않는다.
  const shown = issued && issued.reservationId === selected?.id ? issued : null
  const left = shown ? secondsLeft(shown.entry.expiresAt, now) : 0

  async function issue(reservationId: ReservationId) {
    notice.setNotice('')
    const result = await command.run(`issue:${reservationId}`, (requestId) =>
      entryCodes.issue({ requestId, reservationId }),
    )
    if (!result?.ok) return
    setIssued({ reservationId, entry: result.value, used: false })
    notice.setNotice('새 QR을 만들었어요.')
  }

  // 실제 출입문이 아니라 저장소에 코드를 확인받는 가상 게이트다.
  async function redeem(current: Issued) {
    notice.setNotice('')
    const result = await command.run(`redeem:${current.entry.code}`, () => entryCodes.redeem(current.entry.code))
    if (!result?.ok) return
    setIssued({ ...current, used: true })
    notice.setNotice('가상 게이트에서 확인했어요. 실제 문은 열리지 않아요.')
  }

  function content() {
    if (!mine.data) return mine.error ? null : <p className="text-muted">예약을 확인하고 있어요.</p>
    if (!selected) {
      return (
        <>
          <p className="mb-4">끝나지 않은 예약이 있을 때 QR을 만들 수 있어요.</p>
          <ButtonLink to={PATHS.booking}>좌석 예약하기</ButtonLink>
        </>
      )
    }
    return (
      <div className="max-w-xl">
        {options.length > 1 ? (
          <div className="grid gap-2">
            <label htmlFor={selectId} className="font-semibold">
              출입증을 만들 예약
            </label>
            <select
              id={selectId}
              className="qd-input"
              value={selected.id}
              onChange={(event) => {
                setChosenId(event.target.value)
                notice.setNotice('')
                command.clearError()
              }}
            >
              {options.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.seatId} · {formatRange(item.range)}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <p>
            <strong className="text-lg">
              {selected.seatId} · {zoneLabel(selected.seatId)}
            </strong>
            <span className="block text-muted">{formatRange(selected.range)}</span>
          </p>
        )}

        <Button className="mt-4" disabled={command.busy} onClick={() => void issue(selected.id)}>
          {shown ? '새 QR 만들기' : 'QR 만들기'}
        </Button>

        {shown && (
          <div className="mt-5">
            {!shown.used && left > 0 ? (
              <>
                <QrImage code={shown.entry.code} />
                <p className="my-3">
                  남은 시간 <strong className="text-lg">{left}초</strong> · 한 번만 쓸 수 있어요
                </p>
                <Button variant="secondary" disabled={command.busy} onClick={() => void redeem(shown)}>
                  가상 게이트에서 확인
                </Button>
                <details className="mt-3">
                  <summary className="min-h-11 cursor-pointer py-2">QR에 든 내용 보기</summary>
                  <p className="text-sm text-muted">이름, 좌석, 로그인 정보 없이 무작위 값만 담아요.</p>
                  <code className="block text-sm break-all">{shown.entry.code}</code>
                </details>
              </>
            ) : (
              <>
                <p className="mb-3 font-semibold">
                  {shown.used ? '사용한 QR이에요. 다시 쓸 수 없어요.' : 'QR이 만료됐어요. 새 QR을 만들어 주세요.'}
                </p>
                <Button variant="secondary" disabled={command.busy} onClick={() => void redeem(shown)}>
                  이 코드 다시 확인해 보기
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <Section title="QR 출입증" summary="짧은 시간(예시 값)만 유효한 일회용 QR이에요. 시제품이라 실제 출입문은 제어하지 않아요.">
      <Feedback notice={notice} error={command.error ?? mine.error} onRetry={mine.error ? mine.reload : undefined} />
      {content()}
    </Section>
  )
}

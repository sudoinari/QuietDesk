import { useServices } from '@/app/services'
import { PATHS } from '@/app/routes'
import { MS_PER_DAY, type MemberId, type Reservation } from '@/contracts'
import { formatKstTime, formatMinutes } from '@/lib/format'
import { Button, ButtonLink } from '@/ui'
import { useLiveQuery, useNow, type Command } from './hooks'
import { END_REASON_LABEL, formatRange, zoneLabel } from './text'

interface NoSeatProps {
  readonly memberId: MemberId
  readonly command: Command
  readonly onStart: () => void
  readonly onDone: (message: string) => void
}

/** 이용 중이 아닐 때: 방금 끝난 이용과 입실할 예약을 보여 준다. */
export function NoSeat({ memberId, command, onStart, onDone }: NoSeatProps) {
  const { reservations, sessions } = useServices()
  const now = useNow()
  const myReservations = useLiveQuery(`reservations:${memberId}`, () => reservations.listMine())
  const mySessions = useLiveQuery(`sessions:${memberId}`, () => sessions.listMine())

  const upcoming = myReservations.data
    ?.filter((item) => item.status === 'confirmed' && item.range.endAt > now)
    .toSorted((a, b) => a.range.startAt - b.range.startAt)
  // 하루 안에 끝난 이용 가운데 가장 나중 것. 자동으로 끝났을 때 이유를 알 수 있게 한다.
  const lastEnded = mySessions.data
    ?.filter((item) => item.endedAt !== null && now - item.endedAt < MS_PER_DAY)
    .toSorted((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0))[0]

  async function checkIn(reservation: Reservation) {
    onStart()
    const result = await command.run(`check-in:${reservation.id}`, (requestId) =>
      sessions.checkIn({ requestId, reservationId: reservation.id }),
    )
    if (result?.ok) onDone(`${reservation.seatId} 자리에 입실했어요.`)
  }

  const error = command.error ?? myReservations.error ?? mySessions.error

  return (
    <div className="mt-6 max-w-2xl">
      <p className="text-lg">지금 이용 중인 좌석이 없어요.</p>
      {lastEnded?.endReason && (
        <p className="mt-2 text-muted">
          최근 이용: {lastEnded.seatId} · {END_REASON_LABEL[lastEnded.endReason]}
          {lastEnded.settlement && ` · 순착석 ${formatMinutes(lastEnded.settlement.netSeatedMinutes)}`}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 font-semibold text-danger">
          {error.message}
        </p>
      )}

      <h2 className="mt-10 text-xl font-bold">입실 전 예약</h2>
      {!upcoming ? (
        <p className="mt-3 text-muted">예약을 확인하고 있어요.</p>
      ) : upcoming.length === 0 ? (
        <p className="mt-3 text-muted">입실할 예약이 없어요.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {upcoming.map((reservation) => (
            <li key={reservation.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div>
                <p className="text-lg font-bold">
                  {reservation.seatId} · {zoneLabel(reservation.seatId)}
                </p>
                <p className="text-muted">{formatRange(reservation.range)}</p>
              </div>
              {now >= reservation.range.startAt ? (
                <Button disabled={command.busy} onClick={() => void checkIn(reservation)}>
                  {reservation.seatId} 입실하기
                </Button>
              ) : (
                <p className="text-muted">{formatKstTime(reservation.range.startAt)}부터 입실할 수 있어요</p>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink to={PATHS.booking}>좌석 예약하기</ButtonLink>
        <ButtonLink variant="secondary" to={PATHS.history}>
          이용 내역 보기
        </ButtonLink>
      </div>
    </div>
  )
}

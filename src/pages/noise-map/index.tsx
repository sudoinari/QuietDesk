import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useCurrentUse } from '@/app/currentUse'
import { useAuthLink } from '@/app/next'
import { PATHS } from '@/app/routes'
import { useAuthState, useConnection, useServices } from '@/app/services'
import {
  DATA_SOURCE_LABEL, fail, isSeatId, ok, type MeasurementSummary, type SeatId,
} from '@/contracts'
import { confirmedLayer, freeSeats, measurementGroups, previewLayer, recommendSeats } from '@/domain/recommend'
import { SEAT_LAYOUTS } from '@/domain/seats'
import { useCommand, useLiveQuery, useNow } from '@/pages/my-seat/hooks'
import { Button } from '@/ui'
import { Compare, type Confirmation } from './Compare'
import { SeatDetail, SeatMap } from './SeatMap'
import { Criteria, Suggestions } from './Suggestions'
import { useVisitTime, VisitTime } from './VisitTime'
import './noise-map.css'

function NoiseMap({ memberId }: { memberId: string | null }) {
  const { measurements, reservations, sessions, passes, clock } = useServices()
  const { status, current, refresh } = useCurrentUse()
  const authLink = useAuthLink()
  const connection = useConnection()
  const connected = connection === 'local' || connection === 'online'
  const session = current?.session
  const now = useNow(30_000)
  const visit = useVisitTime(now, session)
  const { range } = visit
  const [params] = useSearchParams()
  const [chosen, setChosen] = useState<SeatId | null>(() => {
    const id = params.get('seatId')
    return id && isSeatId(id) ? id : null
  })
  const [source, setSource] = useState<'measured' | 'synthetic'>('measured')
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [message, setMessage] = useState('')
  const command = useCommand()

  // 공개 요약과 내 기록은 따로 읽는다. 계정 변경 시 이 화면 전체를 새로 만든다.
  const shared = useLiveQuery('shared', () => measurements.listShared())
  const mine = useLiveQuery('mine', async () => memberId ? measurements.listMine() : ok<MeasurementSummary[]>([]))
  const funding = current?.reservation.funding
  const passId = funding?.kind === 'pass' ? funding.passId : null
  const myPasses = useLiveQuery('passes', async () => (memberId ? passes.listMine() : ok([])))
  const fundingPass = myPasses.data?.find((item) => item.id === passId)
  const passMissing = passId && myPasses.data && !fundingPass
    ? { message: '이용권을 확인할 수 없어요.' } : null
  // 남은 시간은 줄어들기만 하므로 처음 확인한 구간에서 지난 부분을 매번 빼면 된다.
  const occupancy = useLiveQuery(`${connection}-${session ? 'move' : range?.startAt}-${range?.endAt}`,
    async () => range && connected ? reservations.listOccupancy(range) : ok([]))
  const currentId = session?.seatId ?? null
  // 예약 화면과 같이 내 고정석은 나에게 막힌 자리로 보지 않는다.
  const ownFixed = new Set((myPasses.data ?? []).flatMap((item) =>
    range && item.kind === 'fixed-seat' && item.seatId && item.expiresAt >= range.endAt ? [item.seatId] : []))
  const free = range && connected && occupancy.data && !occupancy.error && myPasses.data
    ? freeSeats(occupancy.data.filter((row) => row.state !== 'fixed' || !ownFixed.has(row.seatId)), range, currentId) : null

  const groups = memberId && mine.data && !mine.error ? measurementGroups(mine.data, memberId, now) : []
  const active = groups.find((item) => item.key === confirmation?.key)
  const layer = source === 'measured' && confirmation && active
    ? confirmedLayer(active, confirmation.ids) : previewLayer(shared.data ?? [], source, now)
  const selected = chosen ?? currentId ?? layer.seats.keys().next().value ?? SEAT_LAYOUTS[0].id
  // 합성 예시에는 실제 예약 상태를 섞지 않는다.
  const map = { layer, selected, current: currentId, free: source === 'measured' ? free : null }
  const error = shared.error ?? mine.error ?? occupancy.error ?? myPasses.error ?? passMissing

  function reload() {
    shared.reload()
    mine.reload()
    occupancy.reload()
    myPasses.reload()
    void refresh()
  }

  async function move(id: SeatId) {
    if (!session || !free?.has(id) || layer.kind !== 'confirmed') return
    setMessage('')
    const result = await command.run(`move-${session.id}-${session.moves.length}-${id}`, async (requestId) => {
      // 다른 탭에서 좌석이나 이용 시간이 바뀌었으면 이전 선택을 실행하지 않는다.
      const latest = await sessions.getCurrent()
      if (!latest.ok) return latest
      const live = latest.value?.session
      if (!live || live.id !== session.id || live.seatId !== session.seatId || live.state !== 'in-use' ||
          live.moves.length !== session.moves.length || live.endsAt !== session.endsAt || live.endsAt <= clock.now()) {
        return fail('invalid-state', '이용 상태가 바뀌었어요. 다시 확인해 주세요.')
      }
      // 마지막 순간의 선점 여부와 기존 자리 반환은 저장소의 한 트랜잭션이 판단한다.
      return sessions.move({ requestId, toSeatId: id })
    })
    if (!result) return
    if (result.ok) {
      setChosen(result.value.session.seatId)
      setMessage(`${result.value.session.seatId} 자리로 옮겼어요.`)
    }
    occupancy.reload()
    void refresh()
  }

  function suggestions() {
    if (!connected) return <p>연결이 복구된 뒤 빈자리를 확인할 수 있어요.</p>
    if (status === 'error' || error) return <p>자료가 확인될 때까지 추천을 보류해요.</p>
    if (!range) return <p>이용 시간을 확인해 주세요.</p>
    if (status !== 'ready' || !free || !mine.data) return <p>이용 상태를 확인하고 있어요.</p>
    if (session && session.state !== 'in-use') return <p>외출에서 복귀한 뒤 이동할 수 있어요.</p>
    if (fundingPass?.kind === 'fixed-seat') return <p>고정석권은 지정된 좌석에서만 이용할 수 있어요.</p>
    if (!free.size) return <p>이용 시간 내내 비어 있는 자리가 없어요.</p>
    if (!groups.length) {
      return (
        <p>같은 기기로 확인된 실측이 부족해 추천을 보류해요.{' '}
          {memberId ? <Link to={PATHS.experience}>소음 제어 체험</Link> : <Link to={authLink}>로그인하고 내 기록 확인</Link>}
        </p>
      )
    }
    return <Suggestions key={`${currentId}-${session?.endsAt}`} range={range} session={session}
      busy={command.busy} result={recommendSeats(layer, free, currentId)} onMove={(id) => void move(id)} />
  }

  return (
    <div className="noise-page mx-auto max-w-6xl px-5 py-8 sm:px-6">
      <div className="noise-heading">
        <h1 className="text-3xl font-bold">소음 지도</h1>
        <div className="qd-segment" role="group" aria-label="자료 출처">
          {(['measured', 'synthetic'] as const).map((key) => (
            <button key={key} type="button" aria-pressed={key === source} disabled={command.busy}
              onClick={() => { setSource(key); setChosen(null); setMessage(''); command.clearError() }}>{DATA_SOURCE_LABEL[key]}</button>
          ))}
        </div>
      </div>
      {source === 'measured' ? (
        <>
          <VisitTime visit={visit} />
          {groups.length > 0 && (
            <Compare groups={groups} confirmation={active ? confirmation : null}
              onChange={(value) => { setConfirmation(value); setChosen(null); setMessage(''); command.clearError() }} />
          )}
        </>
      ) : (
        <p className="noise-example-note">화면 확인용 예시 값이에요. 좌석 추천에는 쓰지 않아요.</p>
      )}
      {(error || status === 'error') && (
        <div role="alert" className="text-danger">
          {error?.message ?? '현재 이용을 확인하지 못했어요.'} <Button variant="plain" onClick={reload}>다시 확인</Button>
        </div>
      )}
      {!shared.data && !shared.error && <p role="status">측정 기록을 불러오고 있어요.</p>}
      {shared.data && (
        <div className="noise-board">
          <SeatMap {...map} onSelect={setChosen} />
          <div className="min-w-0">
            <SeatDetail {...map} />
            {source === 'measured' && (
              <section aria-label="좌석 추천" className="noise-suggest">
                <h2>좌석 추천</h2>
                {command.error && <p role="alert" className="mb-2 text-danger">{command.error.message}</p>}
                {message && <p role="status" className="mb-2 text-brand-dark">{message}</p>}
                {suggestions()}
                <Criteria />
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function NoiseMapPage() {
  const auth = useAuthState()
  if (auth.status === 'loading') return <p role="status" className="mx-auto max-w-6xl px-5 py-8 text-muted sm:px-6">계정을 확인하고 있어요.</p>
  const memberId = auth.status === 'signed-in' ? auth.member.id : null
  return <NoiseMap key={memberId} memberId={memberId} />
}

import { Link, useSearchParams } from 'react-router'
import { useCurrentUse } from '@/app/currentUse'
import { PATHS } from '@/app/routes'
import { useAuthState, useServices } from '@/app/services'
import type { MemberId } from '@/contracts'
import { kstPeriodStart } from '@/domain/session'
import { formatMinutes } from '@/lib/format'
import { Button, ButtonLink } from '@/ui'
import { useLiveQuery, useNow } from '../my-seat/hooks'
import { SignedOut } from '../my-seat/SignedOut'
import { zoneLabel } from '../my-seat/text'
import { buildRecords, netSeatedStats } from './records'
import { AllRecords, RecordList, Stats } from './views'

const RECENT_COUNT = 3

// 주소의 ?view= 값으로 화면을 나눠 새로고침과 뒤로 가기가 그대로 동작한다.
const VIEWS = [
  { view: null, label: '최근 이용' },
  { view: 'all', label: '전체 내역' },
  { view: 'stats', label: '순착석 통계' },
] as const

/** 지금 이용 중이면 내 좌석으로 바로 갈 수 있게 한 줄로 알려 준다. */
function CurrentStrip() {
  const { current } = useCurrentUse()
  const now = useNow(30_000)
  const session = current?.session

  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-selected px-5 py-3">
      {session ? (
        <p>
          <strong>
            {session.seatId} · {zoneLabel(session.seatId)}
          </strong>{' '}
          {session.state === 'away' ? '외출 중' : '이용 중'} · 남은 시간{' '}
          {formatMinutes(Math.max(0, Math.ceil((session.endsAt - now) / 60_000)))}
        </p>
      ) : (
        <p>예약한 자리의 입실은 내 좌석에서 해요.</p>
      )}
      <ButtonLink variant="secondary" to={PATHS.mySeat}>
        내 좌석 열기
      </ButtonLink>
    </div>
  )
}

function History({ memberId }: { memberId: MemberId }) {
  const { mode, reservations, sessions } = useServices()
  const now = useNow(30_000)
  const [params] = useSearchParams()
  const view = params.get('view')

  const myReservations = useLiveQuery(`reservations:${memberId}`, () => reservations.listMine())
  const mySessions = useLiveQuery(`sessions:${memberId}`, () => sessions.listMine())
  const error = myReservations.error ?? mySessions.error
  const loaded = myReservations.data && mySessions.data

  function content() {
    if (!myReservations.data || !mySessions.data) {
      return error ? null : <p className="mt-8 text-muted">이용 내역을 불러오고 있어요.</p>
    }
    if (view === 'stats') {
      return <Stats reservations={myReservations.data} sessions={mySessions.data} now={now} />
    }
    const records = buildRecords(myReservations.data, mySessions.data, now)
    if (view === 'all') return <AllRecords records={records} />
    return (
      <section aria-labelledby="recent-title" className="mt-8">
        <h2 id="recent-title" className="text-xl font-bold">
          최근 {RECENT_COUNT}건
        </h2>
        <RecordList records={records.slice(0, RECENT_COUNT)} empty="아직 이용 내역이 없어요." />
      </section>
    )
  }

  const todayStart = kstPeriodStart(now, 'day')
  const today = loaded
    ? netSeatedStats(myReservations.data ?? [], mySessions.data ?? [], 'day', now).find(
        (row) => row.startAt === todayStart,
      )
    : undefined

  return (
    <>
      <CurrentStrip />
      {loaded && (
        <p className="mt-5">
          오늘 순착석 <strong className="text-lg text-brand">{formatMinutes(today?.netSeatedMinutes ?? 0)}</strong>
        </p>
      )}
      <nav aria-label="내역 보기" className="mt-4 border-b border-line">
        <ul className="flex flex-wrap gap-x-6">
          {VIEWS.map((item) => {
            const selected = item.view === null ? view !== 'all' && view !== 'stats' : view === item.view
            return (
              <li key={item.label}>
                <Link
                  to={item.view ? `${PATHS.history}?view=${item.view}` : PATHS.history}
                  aria-current={selected ? 'page' : undefined}
                  className={`flex min-h-12 items-center ${
                    selected ? 'font-bold text-brand underline decoration-2 underline-offset-8' : 'hover:text-brand'
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
      {error && (
        <div role="alert" className="mt-6">
          <p className="mb-3">{error.message}</p>
          <Button
            variant="secondary"
            onClick={() => {
              myReservations.reload()
              mySessions.reload()
            }}
          >
            다시 확인하기
          </Button>
        </div>
      )}
      {content()}
      {mode === 'demo' && <p className="mt-6 text-sm text-muted">데모의 이용 기록은 합성 예시 값이에요.</p>}
    </>
  )
}

export default function HistoryPage() {
  const auth = useAuthState()

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6">
      <h1 className="text-3xl font-bold">내 이용 내역</h1>
      {auth.status === 'loading' ? (
        <p className="mt-6 text-muted">로그인 상태를 확인하고 있어요.</p>
      ) : auth.status === 'signed-out' ? (
        <SignedOut message="로그인하면 내 이용 내역을 볼 수 있어요." />
      ) : (
        <History key={auth.member.id} memberId={auth.member.id} />
      )}
    </div>
  )
}

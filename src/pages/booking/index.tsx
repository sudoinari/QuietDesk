import './booking.css'
// 좌석 예약 화면의 입구. 주소에 ?mode=move가 있으면 좌석 이동으로 연다.
import { useSearchParams } from 'react-router'
import { useAuthState } from '@/app/services'
import { Booking } from './Booking'
import { MoveSeat } from './MoveSeat'

export default function BookingPage() {
  const auth = useAuthState()
  const [params] = useSearchParams()
  const moving = params.get('mode') === 'move'
  // 계정이 바뀌면 앞 사람의 확인 창과 안내를 버린다.
  const account = auth.status === 'signed-in' ? auth.member.id : auth.status

  return (
    <div className="qd-booking mx-auto max-w-6xl px-4 pt-5 sm:px-6 sm:pt-7">
      <h1 className="text-3xl font-bold">{moving ? '좌석 이동' : '좌석 예약'}</h1>
      {auth.status === 'loading' ? (
        <p className="mt-6 text-muted">로그인 상태를 확인하고 있어요.</p>
      ) : moving ? (
        <MoveSeat key={account} />
      ) : (
        <Booking key={account} />
      )}
    </div>
  )
}

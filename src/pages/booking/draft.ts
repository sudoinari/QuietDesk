// 고르던 자리와 시간을 이 탭에 잠깐 저장한다. 새로고침하거나 로그인하고 돌아와도 남는다.
// 회원 번호나 이용권 번호는 저장하지 않는다.
import { isSeatId, type SeatId, type UtcMs } from '@/contracts'

export interface BookingDraft {
  readonly seatId: SeatId | null
  /** null이면 '지금 바로'. */
  readonly startAt: UtcMs | null
  /** 입력칸에 적은 글자 그대로. */
  readonly hours: string
  readonly withSpeaker: boolean
}

const KEY = 'quietdesk-booking-draft'
const EMPTY: BookingDraft = { seatId: null, startAt: null, hours: '2', withSpeaker: false }

export function loadDraft(): BookingDraft {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(KEY) ?? 'null') as Partial<BookingDraft> | null
    if (!saved) return EMPTY
    return {
      seatId: typeof saved.seatId === 'string' && isSeatId(saved.seatId) ? saved.seatId : null,
      startAt: typeof saved.startAt === 'number' ? saved.startAt : null,
      hours: typeof saved.hours === 'string' ? saved.hours : EMPTY.hours,
      withSpeaker: saved.withSpeaker === true,
    }
  } catch {
    return EMPTY
  }
}

export function saveDraft(draft: BookingDraft): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(draft))
  } catch {
    // 저장 공간이 막혀도 화면 안에서는 그대로 동작한다.
  }
}

export function clearDraft(): void {
  try {
    window.sessionStorage.removeItem(KEY)
  } catch {
    // 지울 저장 공간이 없으면 할 일이 없다.
  }
}

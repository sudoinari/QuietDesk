import { describe, expect, it } from 'vitest'
import { MS_PER_MINUTE, type Member, type PermissionContext, type SpeakerRental, type UsageSession } from '@/contracts'
import { judgePermission } from './index'

const start = Date.UTC(2026, 11, 28, 0, 0)
const end = start + 60 * MS_PER_MINUTE

const member: Member = { id: 'm1', nickname: '회원', role: 'member', createdAt: start }
const session: UsageSession = {
  id: 's1',
  reservationId: 'r1',
  memberId: 'm1',
  seatId: 'A01',
  state: 'in-use',
  checkedInAt: start,
  endsAt: end,
  outings: [],
  moves: [],
  endedAt: null,
  endReason: null,
  settlement: null,
}
const speaker: SpeakerRental = {
  id: 'p1',
  memberId: 'm1',
  reservationId: 'r1',
  range: { startAt: start, endAt: end },
  amountWon: 500,
  status: 'active',
}
const allowedContext: PermissionContext = { now: start, member, session, speaker }

describe('권한 판정', () => {
  it('로그인하지 않아도 제품 소개와 미리듣기는 열린다', () => {
    const guest: PermissionContext = { now: start, member: null, session: null, speaker: null }
    expect(judgePermission('product-intro', guest).allowed).toBe(true)
    expect(judgePermission('sound-preview', guest).allowed).toBe(true)
    expect(judgePermission('mic-analysis', guest)).toEqual({ allowed: false, reason: 'signed-out' })
  })

  it('입실 중이고 스피커를 빌렸을 때만 마이크 분석이 열린다', () => {
    expect(judgePermission('mic-analysis', allowedContext)).toEqual({ allowed: true })
  })

  it.each([
    ['세션 없음', { session: null }, 'not-checked-in'],
    ['외출 중', { session: { ...session, state: 'away' } }, 'away'],
    ['스피커 없음', { speaker: null }, 'no-speaker'],
    ['다른 예약의 스피커', { speaker: { ...speaker, reservationId: 'r2' } }, 'no-speaker'],
    ['다른 회원의 세션', { session: { ...session, memberId: 'm2' } }, 'not-checked-in'],
    ['정확히 종료 시각', { now: end }, 'not-checked-in'],
  ] as const)('%s이면 막는다', (_name, change, reason) => {
    expect(judgePermission('continuous-sound', { ...allowedContext, ...change })).toEqual({ allowed: false, reason })
  })

  it('종료 1밀리초 전까지는 열려 있다', () => {
    expect(judgePermission('continuous-sound', { ...allowedContext, now: end - 1 }).allowed).toBe(true)
  })

  it('관리자 집계는 관리자만 본다', () => {
    expect(judgePermission('admin-summary', allowedContext)).toEqual({ allowed: false, reason: 'not-admin' })
    expect(judgePermission('admin-summary', { ...allowedContext, member: { ...member, role: 'admin' } }).allowed).toBe(true)
  })
})

import type { JudgePermission, PermissionContext, PermissionDecision } from '@/contracts'

const ALLOWED: PermissionDecision = { allowed: true }

/** 입실 중이고 스피커를 빌린 회원인지 순서대로 확인한다. 처음 걸린 이유를 돌려준다. */
function judgeSpeakerUser({ now, member, session, speaker }: PermissionContext): PermissionDecision {
  if (!member) return { allowed: false, reason: 'signed-out' }

  const isMySession = session !== null && session.memberId === member.id
  if (!isMySession || session.endedAt !== null || now < session.checkedInAt || now >= session.endsAt) {
    return { allowed: false, reason: 'not-checked-in' }
  }
  if (session.state === 'away') return { allowed: false, reason: 'away' }
  if (session.state !== 'in-use') return { allowed: false, reason: 'not-checked-in' }

  const hasSpeaker =
    speaker !== null &&
    speaker.status === 'active' &&
    speaker.reservationId === session.reservationId &&
    speaker.range.startAt <= now &&
    now < speaker.range.endAt
  return hasSpeaker ? ALLOWED : { allowed: false, reason: 'no-speaker' }
}

export const judgePermission: JudgePermission = (capability, context) => {
  switch (capability) {
    // 로그인하지 않아도 볼 수 있는 기능
    case 'product-intro':
    case 'synthetic-waveform':
    case 'sound-preview':
    case 'volume-target':
      return ALLOWED
    case 'mic-analysis':
    case 'save-measurement':
    case 'continuous-sound':
      return judgeSpeakerUser(context)
    case 'admin-summary':
      if (!context.member) return { allowed: false, reason: 'signed-out' }
      return context.member.role === 'admin' ? ALLOWED : { allowed: false, reason: 'not-admin' }
  }
}

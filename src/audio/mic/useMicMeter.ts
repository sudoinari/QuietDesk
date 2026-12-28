// 측정기를 로그인, 이용 상태, 저장소와 연결한다.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { fail, type MeasurementSummary, type Result } from '@/contracts'
import { useCurrentUse, usePermission } from '@/app/currentUse'
import { useAuthState, useServices } from '@/app/services'
import { judgePermission } from '@/domain/permission'
import { toMeasurementDraft } from './draft'
import { createMicMeter, REFRESH_MS, type MicMeterOptions } from './meter'

export interface UseMicMeterOptions {
  /** 테스트에서 가짜 마이크를 넣는다. */
  readonly environment?: MicMeterOptions['environment']
}

export interface SaveInput {
  /** 저장에 동의했는지. false면 저장소를 부르지 않는다. */
  readonly consent: boolean
  readonly deviceGroup: string
  readonly conditions: readonly string[]
}

/** 움직임 줄이기를 켠 사람에게는 파형과 숫자를 1초에 한 번만 바꾼다. */
function refreshInterval(): number {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 1000 : REFRESH_MS
}

export function useMicMeter({ environment }: UseMicMeterOptions = {}) {
  const { audio, clock, measurements } = useServices()
  const auth = useAuthState()
  const { current } = useCurrentUse()
  const permission = usePermission('mic-analysis')
  const [meter] = useState(() =>
    createMicMeter({ occupancy: audio, clock, environment, refreshMs: refreshInterval() }),
  )
  const state = useSyncExternalStore(meter.subscribe, meter.getState)
  const denyReason = permission.allowed ? null : permission.reason
  const memberId = auth.status === 'signed-in' ? auth.member.id : null
  const seatId = current?.session.seatId ?? null

  // 이 화면이 사라지면 마이크를 끈다.
  useEffect(() => () => meter.stop('page-left'), [meter])

  // 계정이나 좌석이 바뀌면 앞의 측정과 결과를 버린다. 처음 읽어 온 것(없음 → 값)은 바뀐 것이 아니다.
  const lastMemberId = useRef(memberId)
  const lastSeatId = useRef(seatId)
  useEffect(() => {
    if (lastMemberId.current === memberId) return
    if (lastMemberId.current !== null) meter.stop('signed-out')
    lastMemberId.current = memberId
    lastSeatId.current = null
  }, [memberId, meter])
  useEffect(() => {
    if (seatId === null) return
    if (lastSeatId.current !== null && lastSeatId.current !== seatId) meter.stop('seat-moved')
    lastSeatId.current = seatId
  }, [meter, seatId])

  // 외출, 퇴실, 만료, 로그아웃, 스피커 종료로 권한이 사라지면 끈다.
  useEffect(() => {
    if (denyReason === null) return
    meter.stop(denyReason === 'away' ? 'outing' : denyReason === 'signed-out' ? 'signed-out' : 'no-permission')
  }, [denyReason, meter])

  /** '마이크 연결'을 누른 순간의 시각으로 권한을 다시 확인하고 켠다. */
  const connect = useCallback(() => {
    const now = judgePermission('mic-analysis', {
      now: clock.now(),
      member: auth.status === 'signed-in' ? auth.member : null,
      session: current?.session ?? null,
      speaker: current?.speaker ?? null,
    })
    if (permission.allowed && now.allowed) void meter.start()
  }, [auth, clock, current, meter, permission.allowed])

  /** 동의한 경우에만 좌석, 시각, 조건, 집계값을 저장소에 넘긴다. */
  const save = useCallback(
    async ({ consent, deviceGroup, conditions }: SaveInput): Promise<Result<MeasurementSummary>> => {
      if (!consent) return fail('forbidden', '저장에 동의해야 저장할 수 있어요.')
      if (!current || denyReason !== null) return fail('forbidden', '입실 중이고 스피커를 빌렸을 때만 저장할 수 있어요.')
      const { status, startedAt, processing, snapshot } = meter.getState()
      if (status !== 'idle' || startedAt === null || !processing || !snapshot) {
        return fail('invalid-state', '측정을 멈춘 뒤 저장해 주세요.')
      }
      const draft = toMeasurementDraft(
        { startedAt, processing, snapshot },
        { seatId: current.session.seatId, deviceGroup, conditions },
      )
      if (!draft.ok) return draft
      // 같은 측정은 같은 요청 번호를 써서, 응답을 못 받고 다시 눌러도 한 번만 저장된다.
      const requestId = `mic-${startedAt}-${snapshot.sampleCount}`
      return measurements.save({ requestId, consent: true, summary: draft.value })
    },
    [current, denyReason, measurements, meter],
  )

  return { meter, state, connect, save, denyReason }
}

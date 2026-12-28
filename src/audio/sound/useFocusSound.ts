// 재생기를 로그인, 이용 상태와 연결한다.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { usePermission, useCurrentUse } from '@/app/currentUse'
import { useAuthState, useServices } from '@/app/services'
import { judgePermission } from '@/domain/permission'
import { DEFAULT_CEILING, createSoundPlayer, type SoundPlayerOptions } from './player'

export interface FocusSoundOptions {
  /** 출력 상한(0~1). 연령 버튼의 설계 목표를 반영할 때 바꾼다. */
  readonly ceiling?: number
  /** 테스트에서 가짜 오디오 장치를 넣는다. */
  readonly createContext?: SoundPlayerOptions['createContext']
}

export function useFocusSound({ ceiling = DEFAULT_CEILING, createContext }: FocusSoundOptions = {}) {
  const { audio, clock } = useServices()
  const auth = useAuthState()
  const { current } = useCurrentUse()
  const permission = usePermission('continuous-sound')
  const [player] = useState(() => createSoundPlayer({ occupancy: audio, clock, createContext }))
  const state = useSyncExternalStore(player.subscribe, player.getState)
  const denyReason = permission.allowed ? null : permission.reason

  // 이 화면이 사라지면 소리를 끈다.
  useEffect(() => () => player.stop('page-left'), [player])

  useEffect(() => player.setCeiling(ceiling), [ceiling, player])

  // 외출, 퇴실, 만료, 로그아웃, 스피커 종료로 권한이 사라지면 연속 재생을 끊는다.
  useEffect(() => {
    if (denyReason === null || state.mode !== 'continuous') return
    player.stop(denyReason === 'away' ? 'outing' : denyReason === 'signed-out' ? 'signed-out' : 'no-permission')
  }, [denyReason, player, state.mode])

  // 좌석을 옮기면 권한은 이어져도 소리는 멈춘다.
  const seatId = current?.session.seatId ?? null
  const lastSeatId = useRef(seatId)
  useEffect(() => {
    if (lastSeatId.current !== null && seatId !== null && lastSeatId.current !== seatId) player.stop('seat-moved')
    lastSeatId.current = seatId
  }, [player, seatId])

  /** 권한이 있으면 연속 재생, 없으면 10초 미리듣기. 누른 순간의 시각으로 다시 판정한다. */
  const play = useCallback(() => {
    const now = judgePermission('continuous-sound', {
      now: clock.now(),
      member: auth.status === 'signed-in' ? auth.member : null,
      session: current?.session ?? null,
      speaker: current?.speaker ?? null,
    })
    player.play(permission.allowed && now.allowed ? 'continuous' : 'preview')
  }, [auth, clock, current, permission.allowed, player])

  return { player, state, play, denyReason }
}

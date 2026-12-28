import type { Unsubscribe } from './common'

/** 마이크와 소리 재생은 동시에 켤 수 없다. */
export type AudioUse = 'microphone' | 'playback'

export type AudioStopReason =
  | 'outing' // 외출
  | 'checkout' // 퇴실
  | 'expired' // 이용 종료나 외출 초과
  | 'signed-out' // 로그아웃이나 계정 변경
  | 'seat-moved' // 좌석 이동
  | 'page-left' // 다른 화면으로 이동하거나 창을 닫음
  | 'tab-hidden' // 탭이 가려짐

/** 오디오를 쓰는 동안 들고 있는 표. 다 쓰면 release를 부른다. */
export interface AudioLease {
  readonly use: AudioUse
  isActive(): boolean
  /** 여러 번 불러도 한 번만 처리한다. */
  release(): void
}

export type AudioAcquireResult =
  | { readonly ok: true; readonly lease: AudioLease }
  | { readonly ok: false; readonly heldBy: AudioUse }

/**
 * 오디오 점유 관리자. 앱에 하나만 있다.
 * 마이크 모듈과 소리 모듈은 장치를 켜기 전에 반드시 acquire에 성공해야 한다.
 */
export interface AudioOccupancy {
  current(): AudioUse | null
  /**
   * 이미 누가 쓰고 있으면 같은 용도라도 거절한다.
   * onStop은 stopAll로 표를 빼앗길 때 불린다. 그 자리에서 트랙과 노드를 해제한다.
   */
  acquire(use: AudioUse, onStop: (reason: AudioStopReason) => void): AudioAcquireResult
  /** 외출, 퇴실, 만료, 로그아웃, 좌석 이동, 페이지 이탈 때 즉시 멈춘다. 자동으로 다시 켜지 않는다. */
  stopAll(reason: AudioStopReason): void
  subscribe(listener: () => void): Unsubscribe
}

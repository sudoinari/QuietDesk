// 공용 기기에서는 계정만 닫는다. 입실, 외출, 퇴실 기록을 바꾸지 않는다.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { PATHS } from '@/app/routes'
import { useAuthState, useServices } from '@/app/services'
import { clearDraft } from '@/pages/booking/draft'
import { Button } from '@/ui'

const KEY = 'quietdesk-kiosk'
export const IDLE_SECONDS = 60
export const DONE_SECONDS = 15
let temporary = false

// 저장이 막힌 기기에서도 열린 화면을 쓰는 동안은 잠금 설정을 지킨다.
export function readKiosk(): boolean {
  try {
    return window.localStorage.getItem(KEY) === 'on'
  } catch {
    return temporary
  }
}

export function writeKiosk(on: boolean): void {
  temporary = on
  try {
    if (on) window.localStorage.setItem(KEY, 'on')
    else window.localStorage.removeItem(KEY)
  } catch {
    // 이 탭에서만 설정을 유지한다.
  }
}

/** 잠금을 요청하면 앞 화면을 즉시 가리고, 로그아웃이 실패해도 계정을 다시 노출하지 않는다. */
export function LockingScreen() {
  const { auth, audio } = useServices()
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const running = useRef(false)
  const [failed, setFailed] = useState(false)

  const finish = useCallback(async () => {
    if (running.current) return
    running.current = true
    setFailed(false)
    audio.stopAll('signed-out')
    clearDraft()
    try {
      const result = await auth.signOut()
      if (result.ok) {
        navigate(PATHS.auth, { replace: true, state: { locked: true } })
        return
      }
    } catch {
      // 연결이 끊겨도 잠금 화면에서만 다시 시도한다.
    }
    running.current = false
    setFailed(true)
  }, [auth, audio, navigate])

  useEffect(() => {
    const panel = dialog.current
    if (panel?.showModal) panel.showModal()
    else panel?.setAttribute('open', '')
    void finish()
    return () => panel?.close?.()
  }, [finish])

  return (
    <dialog ref={dialog} aria-label="계정 잠금" onCancel={(event) => event.preventDefault()}
      className="m-auto bg-paper p-6 text-center text-ink backdrop:bg-paper">
      {failed ? (
        <>
          <p role="alert" className="mb-4">로그아웃이 끝나지 않았어요. 연결을 확인해 주세요.</p>
          <Button onClick={() => void finish()}>잠금 다시 시도</Button>
        </>
      ) : <p role="status">계정 화면을 잠그고 있어요.</p>}
    </dialog>
  )
}

/** 완료 시에는 남은 초를 보여 준다. 잠금 시각은 화면 갱신 속도와 별개다. */
function Countdown({ onLock }: { onLock: () => void }) {
  const [left, setLeft] = useState(DONE_SECONDS)
  useEffect(() => {
    const timer = window.setInterval(() => setLeft((seconds) => Math.max(0, seconds - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [])
  return (
    <div className="mt-4 rounded-xl bg-wood p-4">
      <p>공용 키오스크예요. {left}초 뒤 계정 화면을 잠가요. 좌석 이용은 그대로예요.</p>
      <Button className="mt-3" onClick={onLock}>지금 잠그기</Button>
    </div>
  )
}

export function KioskLock({ done = false }: { done?: boolean }) {
  const state = useAuthState()
  const navigate = useNavigate()
  const active = state.status === 'signed-in' && readKiosk()
  const lock = useCallback(() => {
    navigate(PATHS.auth, { replace: true, state: { locking: true } })
  }, [navigate])

  useEffect(() => {
    if (!active) return
    if (done) {
      const timer = window.setTimeout(lock, DONE_SECONDS * 1000)
      return () => window.clearTimeout(timer)
    }
    // 조작하는 동안에는 기다리는 시간을 다시 센다.
    let timer = window.setTimeout(lock, IDLE_SECONDS * 1000)
    const restart = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(lock, IDLE_SECONDS * 1000)
    }
    const events = ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove'] as const
    events.forEach((name) => window.addEventListener(name, restart, true))
    return () => {
      window.clearTimeout(timer)
      events.forEach((name) => window.removeEventListener(name, restart, true))
    }
  }, [active, done, lock])

  if (!active) return null
  return done ? <Countdown onLock={lock} /> : (
    <Button variant="plain" className="text-sm" onClick={lock}>공용 키오스크 · 지금 잠그기</Button>
  )
}

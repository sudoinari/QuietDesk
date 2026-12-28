import { useEffect, useRef } from 'react'
import { useServices } from '@/app/services'
import { fail, type AppError, type RequestId, type Result } from '@/contracts'
import { useCommand } from '@/pages/my-seat/hooks'

export const uncertain = (error: AppError | null) => error?.code === 'offline' || error?.code === 'unknown'

/** 연결이 끊긴 것을 알면 새 요청을 보내지 않는다. */
export const notSent = () => fail('offline', '연결이 끊겨 보내지 않았어요. 연결된 뒤 다시 눌러 주세요.')

// 이용권은 같은 상품을 여러 장 살 수 있다. 응답이 없으면 새로고침 뒤에도
// 같은 상품의 승인 번호를 재사용한다. 회원별 중복 판정은 저장소가 맡는다.
function purchaseKey(action: string) {
  return `quietdesk-pending-${action}`
}

function readPending(action: string) {
  if (!action.startsWith('pass:')) return null
  try {
    return window.sessionStorage.getItem(purchaseKey(action))
  } catch {
    return null
  }
}

function remember(action: string, id: RequestId | null) {
  if (!action.startsWith('pass:')) return
  try {
    if (id) window.sessionStorage.setItem(purchaseKey(action), id)
    else window.sessionStorage.removeItem(purchaseKey(action))
  } catch {
    // 브라우저가 저장을 막으면 현재 화면에서만 재시도할 수 있다.
  }
}

/** 조회와 쓰기를 합쳐 한 번만 실행한다. 확인 중 계정이나 화면이 바뀌면 쓰지 않는다. */
export function useApproval() {
  const { auth, sync } = useServices()
  const command = useCommand()
  const active = useRef(false)
  const sent = useRef<RequestId | null>(null)
  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])

  function approve<T>(
    action: string,
    check: () => Promise<Result<unknown>>,
    submit: (id: RequestId) => Promise<Result<T>>,
  ) {
    const account = auth.getState()
    return command.run<T>(action, async (newId) => {
      const pending = readPending(action)
      const id = pending ?? newId
      // 응답만 잃었다면 방금 잡은 내 자리가 선점으로 보인다. 같은 번호로 원래 결과를 요청한다.
      if (!pending && sent.current !== id) {
        if (sync.getConnection() === 'offline') return notSent()
        const checked = await check()
        if (!checked.ok) return checked
      }
      if (!active.current || account.status !== 'signed-in' || auth.getState() !== account) {
        return fail('not-signed-in', '계정이 바뀌었어요. 다시 확인해 주세요.')
      }
      sent.current = id
      remember(action, id)
      const result = await submit(id)
      if (result.ok || !uncertain(result.error)) {
        sent.current = null
        remember(action, null)
      }
      return result
    })
  }

  return { ...command, approve }
}

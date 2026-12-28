import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { useAuthState, useServices } from './services'

/** 화면을 옮기거나, 창을 닫거나, 계정이 바뀌면 마이크와 소리를 멈춘다. 화면에는 아무것도 그리지 않는다. */
export function AudioGuard() {
  const { audio } = useServices()
  const { pathname } = useLocation()
  const auth = useAuthState()
  const memberId = auth.status === 'signed-in' ? auth.member.id : null

  // 주소가 바뀌기 직전에 정리 함수가 불린다.
  useEffect(() => () => audio.stopAll('page-left'), [audio, pathname])
  useEffect(() => () => audio.stopAll('signed-out'), [audio, memberId])

  useEffect(() => {
    const onPageHide = () => audio.stopAll('page-left')
    window.addEventListener('pagehide', onPageHide)
    return () => window.removeEventListener('pagehide', onPageHide)
  }, [audio])

  return null
}

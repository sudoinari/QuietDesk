// 구글 로그인 버튼. VITE_GOOGLE_CLIENT_ID가 있을 때만 보인다.
import { useEffect, useRef, useState } from 'react'
import { useServices } from '@/app/services'

interface GoogleId {
  initialize(options: { client_id: string; hd: string; callback: (response: { credential: string }) => void }): void
  renderButton(host: HTMLElement, options: { theme: string; size: string; width: number; text: string }): void
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } }
  }
}

const SCRIPT = 'https://accounts.google.com/gsi/client'

export function GoogleButton({ clientId, onSignedIn }: { clientId: string; onSignedIn: () => void }) {
  const { auth } = useServices()
  const host = useRef<HTMLDivElement>(null)
  const done = useRef(onSignedIn)
  done.current = onSignedIn
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    let closed = false
    const draw = () => {
      const google = window.google
      if (closed || !google || !host.current) return
      google.accounts.id.initialize({
        client_id: clientId,
        // 구글 계정 선택 창에서 학교 계정을 먼저 보여 준다. 실제 확인은 signIn에서 한다.
        hd: 'jungsan.hs.kr',
        callback: async ({ credential }) => {
          const result = await auth.signIn({ kind: 'google', credential })
          if (result.ok) done.current()
          else setProblem(result.error.message)
        },
      })
      google.accounts.id.renderButton(host.current, { theme: 'outline', size: 'large', width: 320, text: 'signin_with' })
    }
    if (window.google) draw()
    else {
      const script = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`) ?? document.createElement('script')
      script.addEventListener('load', draw)
      script.addEventListener('error', () => setProblem('구글 로그인을 불러오지 못했어요.'))
      if (!script.isConnected) {
        script.src = SCRIPT
        script.async = true
        document.head.append(script)
      }
    }
    return () => {
      closed = true
    }
  }, [auth, clientId])

  return (
    <div className="mt-6">
      <div ref={host} />
      <p className="mt-2 text-sm text-muted">학교 구글 계정(@jungsan.hs.kr)만 로그인할 수 있어요. 학생은 주소의 학번(예: 26-10302)에서 학년·반·번호를 읽어요.</p>
      {problem && <p role="alert" className="mt-2 text-danger">{problem}</p>}
    </div>
  )
}

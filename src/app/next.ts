import { useLocation } from 'react-router'
import { PATHS } from './routes'

// 로그인이나 결제를 마친 뒤 원래 화면으로 돌아오게 하는 주소. '?next=' 뒤에 돌아갈 주소를 적는다.

/** 주소에 적힌 next를 확인한다. 앱 안의 정해진 화면만 허용해 다른 사이트로 보내지 않는다. */
export function safeNext(value: string | null): string | null {
  if (!value || !value.startsWith('/') || value.includes('\\')) return null
  const base = 'https://app.invalid'
  let url: URL
  try {
    url = new URL(value, base)
  } catch {
    return null
  }
  const allowed: readonly string[] = Object.values(PATHS)
  if (url.origin !== base || url.pathname === PATHS.auth || !allowed.includes(url.pathname)) return null
  return url.pathname + url.search
}

/** path에 돌아올 주소를 붙인다. */
export function withNext(path: string, next: string): string {
  const mark = path.includes('?') ? '&' : '?'
  // '/'는 그대로 두어도 안전하고 주소를 읽기 쉽다.
  return `${path}${mark}next=${encodeURIComponent(next).replaceAll('%2F', '/')}`
}

/** 로그인하면 지금 보던 화면으로 돌아오는 계정 화면 주소. */
export function useAuthLink(): string {
  const { pathname, search } = useLocation()
  return pathname === PATHS.auth ? pathname + search : withNext(PATHS.auth, pathname + search)
}

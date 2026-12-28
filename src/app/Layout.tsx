import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { isFree } from '@/domain/pricing'
import { BrandLogo } from '@/ui/BrandLogo'
import { AudioGuard } from './AudioGuard'
import { ErrorBoundary } from './ErrorBoundary'
import { useAuthLink } from './next'
import { OutingNotice } from './OutingNotice'
import { ThemeSwitch } from './ThemeSwitch'
import { MENU_PATHS, PAGE_TITLES, PATHS, type AppPath } from './routes'
import { useAuthState, useConnection, useServices } from './services'

/** 데모인지 서버인지 항상 맨 위에 보여 준다. */
function ModeNotice() {
  const { mode } = useServices()
  const connection = useConnection()

  if (mode !== 'server') return null
  const text = connection === 'online'
    ? '서버 모드 · 연결됨'
    : connection === 'offline'
      ? '서버 모드 · 연결이 끊겨 예약을 확정할 수 없어요'
      : '서버 모드 · 연결하는 중'
  return (
    <p role="status" className="bg-wood px-5 py-2 text-center text-sm">
      {text}
    </p>
  )
}

function MenuLinks({ onSelect }: { onSelect?: () => void }) {
  return MENU_PATHS.map((path) => (
    <li key={path}>
      <NavLink
        to={path}
        end={path === PATHS.home}
        onClick={onSelect}
        className={({ isActive }) =>
          `flex min-h-11 items-center rounded-md px-2.5 whitespace-nowrap lg:px-4 ${
            isActive ? 'font-semibold text-brand' : 'hover:text-brand'
          }`
        }
      >
        {path === PATHS.passes && isFree() ? '이용 안내' : PAGE_TITLES[path]}
      </NavLink>
    </li>
  ))
}

function Header() {
  const auth = useAuthState()
  const authLink = useAuthLink()
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)

  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-6xl items-center gap-1 px-5 py-2.5 sm:px-6">
        <Link to={PATHS.home} onClick={closeMenu} aria-label="JUNGSAN STUDY 홈" className="mr-auto rounded-md py-2">
          <BrandLogo />
        </Link>
        <nav aria-label="주 메뉴" className="hidden md:block">
          <ul className="flex text-[15px] lg:text-base">
            <MenuLinks />
          </ul>
        </nav>
        <ThemeSwitch />
        <Link
          to={auth.status === 'signed-in' ? PATHS.auth : authLink}
          onClick={closeMenu}
          className="flex min-h-11 items-center rounded-md px-2.5 font-semibold hover:text-brand"
        >
          <span className="max-w-14 truncate lg:max-w-24">{auth.status === 'signed-in' ? auth.member.nickname : '로그인'}</span>
        </Link>
        <button
          type="button"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          onClick={() => setMenuOpen((open) => !open)}
          className="min-h-11 rounded-md px-2.5 font-semibold md:hidden"
        >
          {menuOpen ? '닫기' : '메뉴'}
        </button>
      </div>
      <nav id="mobile-menu" aria-label="모바일 메뉴" hidden={!menuOpen} className="border-t border-line px-3 py-2 md:hidden">
        <ul>
          <MenuLinks onSelect={closeMenu} />
        </ul>
      </nav>
    </header>
  )
}

/** 모든 화면이 함께 쓰는 틀: 모드 표시, 메뉴, 본문. */
export function Layout() {
  const { pathname } = useLocation()
  // 주소 끝에 /가 붙어도 같은 화면으로 본다.
  const cleanPath = pathname.replace(/\/+$/, '') || '/'
  const title = cleanPath === PATHS.passes && isFree() ? '이용 안내' : PAGE_TITLES[cleanPath as AppPath] ?? '없는 화면'

  useEffect(() => {
    document.title = `${title} | JUNGSAN STUDY`
    window.scrollTo(0, 0)
  }, [title])

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-paper focus:px-4 focus:py-3"
      >
        본문으로 건너뛰기
      </a>
      <AudioGuard />
      <ModeNotice />
      <Header />
      {/* 내 좌석 화면에는 같은 알림이 이미 있다. */}
      {cleanPath !== PATHS.mySeat && <OutingNotice />}
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {/* key가 바뀌면 오류 상태도 새로 시작한다. */}
        <ErrorBoundary key={pathname}>
          <div className="qd-page">
          <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-muted sm:px-6">화면을 불러오는 중이에요</p>}>
            <Outlet />
          </Suspense>
          </div>
        </ErrorBoundary>
      </main>
    </div>
  )
}

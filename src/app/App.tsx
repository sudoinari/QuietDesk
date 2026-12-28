import { lazy } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router'
import type { AppServices } from '@/contracts'
import { CurrentUseProvider } from './currentUse'
import { ErrorBoundary } from './ErrorBoundary'
import { Layout } from './Layout'
import { PATHS } from './routes'
import { ServicesProvider } from './services'

// 화면마다 파일을 나눠, 그 화면을 열 때만 내려받는다. 3D처럼 무거운 코드가 홈을 느리게 하지 않는다.
const HomePage = lazy(() => import('@/pages/home'))
const BookingPage = lazy(() => import('@/pages/booking'))
const PassesPage = lazy(() => import('@/pages/passes'))
const ExperiencePage = lazy(() => import('@/pages/experience'))
const MySeatPage = lazy(() => import('@/pages/my-seat'))
const HistoryPage = lazy(() => import('@/pages/history'))
const ExtrasPage = lazy(() => import('@/pages/extras'))
const NoiseMapPage = lazy(() => import('@/pages/noise-map'))
const AuthPage = lazy(() => import('@/pages/auth'))
const AdminPage = lazy(() => import('@/pages/admin'))
const ResearchSpacePage = lazy(() => import('@/pages/research/space'))

function NotFound() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">없는 화면이에요</h1>
      <Link to={PATHS.home} className="mt-6 inline-flex min-h-11 items-center font-semibold text-brand underline">
        홈으로 가기
      </Link>
    </div>
  )
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path={PATHS.home} element={<HomePage />} />
        <Route path={PATHS.booking} element={<BookingPage />} />
        <Route path={PATHS.passes} element={<PassesPage />} />
        <Route path={PATHS.experience} element={<ExperiencePage />} />
        <Route path={PATHS.mySeat} element={<MySeatPage />} />
        <Route path={PATHS.history} element={<HistoryPage />} />
        <Route path={PATHS.extras} element={<ExtrasPage />} />
        <Route path={PATHS.noiseMap} element={<NoiseMapPage />} />
        <Route path={PATHS.auth} element={<AuthPage />} />
        <Route path={PATHS.admin} element={<AdminPage />} />
        <Route path={PATHS.researchSpace} element={<ResearchSpacePage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export function App({ services }: { services: AppServices }) {
  return (
    <ErrorBoundary>
      <ServicesProvider services={services}>
        <CurrentUseProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </CurrentUseProvider>
      </ServicesProvider>
    </ErrorBoundary>
  )
}

/** 앱의 모든 주소. 다른 화면으로 보낼 때 글자를 직접 쓰지 않고 이 값을 쓴다. */
export const PATHS = {
  home: '/',
  booking: '/booking',
  passes: '/passes',
  experience: '/experience',
  mySeat: '/my-seat',
  history: '/history',
  extras: '/extras',
  noiseMap: '/noise-map',
  auth: '/auth',
  admin: '/admin',
  researchSpace: '/research/space',
} as const

export type AppPath = (typeof PATHS)[keyof typeof PATHS]

/** 브라우저 탭에 보이는 화면 이름. */
export const PAGE_TITLES: Readonly<Record<AppPath, string>> = {
  '/': '홈',
  '/booking': '좌석 예약',
  '/passes': '이용권',
  '/experience': '소음 제어 체험',
  '/my-seat': '내 좌석',
  '/history': '내 이용 내역',
  '/extras': '출입증과 사물함',
  '/noise-map': '소음 지도',
  '/auth': '계정',
  '/admin': '관리',
  '/research/space': '공간 음파 실험',
}

/** 상단 메뉴. 연구 화면은 심사용이라 넣지 않는다. */
export const MENU_PATHS: readonly AppPath[] = [
  PATHS.home,
  PATHS.booking,
  PATHS.passes,
  PATHS.experience,
  PATHS.history,
]

// 화면 색을 밝게, 어둡게, 자습실 세 가지로 바꾼다. 고른 값은 이 브라우저에만 남긴다.
import { useEffect, useState } from 'react'

const THEMES = [
  { id: 'light', label: '밝게', icon: 'M12 4v2m0 12v2M4 12h2m12 0h2M6.3 6.3l1.4 1.4m8.6 8.6 1.4 1.4m0-11.4-1.4 1.4m-8.6 8.6-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z' },
  { id: 'dark', label: '어둡게', icon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z' },
  { id: 'study', label: '자습실', icon: 'M6 20h12M12 20v-7m0 0L8 8m-3 1 4-5 5 4-4 5z' },
] as const
type Theme = (typeof THEMES)[number]['id']
const KEY = 'qd-theme'

function read(): Theme {
  try {
    const saved = localStorage.getItem(KEY)
    return THEMES.find((item) => item.id === saved)?.id ?? 'light'
  } catch {
    return 'light'
  }
}

export function ThemeSwitch() {
  const [theme, setTheme] = useState<Theme>(read)
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(KEY, theme)
    } catch {
      // 저장이 막혀 있으면 이번 화면에서만 적용한다.
    }
  }, [theme])

  const index = THEMES.findIndex((item) => item.id === theme)
  const next = THEMES[(index + 1) % THEMES.length]
  return (
    <button type="button" className="qd-theme" onClick={() => setTheme(next.id)}
      aria-label={`화면 모드 ${THEMES[index].label}. 누르면 ${next.label}`} title={`${next.label} 모드로 바꾸기`}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={THEMES[index].icon} />
      </svg>
      <span className="hidden sm:inline">{THEMES[index].label}</span>
    </button>
  )
}

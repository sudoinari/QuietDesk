import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// 화면은 필요할 때 불러온다. 검사가 동시에 돌면 1초를 넘길 수 있어 더 기다린다.
configure({ asyncUtilTimeout: 4000 })

// jsdom에는 스크롤 기능이 없어서 빈 함수로 바꿔 둔다.
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo

afterEach(() => {
  cleanup()
  window.sessionStorage.clear()
  window.localStorage.clear()
})

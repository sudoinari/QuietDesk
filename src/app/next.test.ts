import { describe, expect, it } from 'vitest'
import { safeNext, withNext } from './next'

describe('로그인과 결제 뒤 돌아갈 주소', () => {
  it('앱 안의 화면은 물음표 뒤의 값까지 지킨다', () => {
    for (const path of ['/', '/booking', '/booking?mode=move', '/my-seat?panel=speaker&next=/experience']) {
      expect(safeNext(path)).toBe(path)
    }
  })

  it('다른 사이트, 없는 화면, 계정 화면은 받지 않는다', () => {
    for (const path of [
      null, '', 'booking', 'https://example.com/booking', '//example.com/booking', '/\\example.com', '/\t/example.com',
      'javascript:alert(1)', '/nothing', '/auth', '/auth?next=/booking',
    ]) {
      expect(safeNext(path), String(path)).toBeNull()
    }
  })

  it('붙인 주소를 다시 읽으면 처음 주소가 나온다', () => {
    const link = withNext('/auth', '/booking?mode=move&x=1')
    expect(safeNext(new URLSearchParams(link.split('?')[1]).get('next'))).toBe('/booking?mode=move&x=1')
    expect(withNext('/my-seat?panel=speaker', '/experience')).toBe('/my-seat?panel=speaker&next=/experience')
  })
})

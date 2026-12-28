import type { StateStorage } from '@/data/memory/store'

/**
 * 테스트용 localStorage. openTab()을 부를 때마다 같은 값을 보는 새 탭이 하나 생긴다.
 * 진짜 브라우저처럼 값을 바꾼 탭을 뺀 나머지 탭에만 알린다.
 */
export function createSharedStorage() {
  const values = new Map<string, string>()
  const tabs: Set<(key: string) => void>[] = []
  return {
    values,
    /** notify가 false면 알림을 놓치는 탭이 된다. */
    openTab({ notify = true } = {}): StateStorage {
      const mine = new Set<(key: string) => void>()
      tabs.push(mine)
      return {
        getItem: (key) => values.get(key) ?? null,
        setItem(key, value) {
          values.set(key, value)
          tabs.filter((tab) => tab !== mine).forEach((tab) => tab.forEach((listener) => listener(key)))
        },
        watch(key, listener) {
          if (notify) mine.add((changed) => changed === key && listener())
        },
      }
    },
  }
}

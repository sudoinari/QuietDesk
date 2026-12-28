import { Component, type ReactNode } from 'react'

/** 화면을 다시 불러오는 안내. 내부 오류 내용은 보여 주지 않는다. */
export function ErrorMessage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="alert" className="mx-auto max-w-6xl px-5 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-3 text-muted">{children}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-8 min-h-12 rounded-lg bg-brand px-6 font-semibold text-white"
      >
        다시 불러오기
      </button>
    </div>
  )
}

/** 한 화면에서 오류가 나도 메뉴와 다른 화면은 계속 쓸 수 있게 막아 주는 경계. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return <ErrorMessage title="화면을 열지 못했어요">잠시 뒤 다시 불러와 주세요. 다른 메뉴는 그대로 쓸 수 있어요.</ErrorMessage>
  }
}

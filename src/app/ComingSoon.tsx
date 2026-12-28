import type { ReactNode } from 'react'

/** 아직 만들지 않은 화면의 임시 모습. 화면을 구현하면 이 컴포넌트를 쓰지 않는다. */
export function ComingSoon({ title, plan, children }: { title: string; plan: string; children?: ReactNode }) {
  return (
    <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6 md:py-20">
      <h1 className="text-4xl font-bold tracking-tight md:text-5xl">{title}</h1>
      <p className="mt-5 text-lg font-semibold text-brand">준비 중</p>
      <p className="mt-1 max-w-xl text-lg text-muted">{plan}</p>
      {children}
    </section>
  )
}

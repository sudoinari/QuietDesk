import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import type { AppError, MockPaymentOutcome, Won } from '@/contracts'
import { isFree } from '@/domain/pricing'
import { formatWon } from '@/lib/format'
import { Button } from '@/ui'

// 세 기능이 함께 쓰는 화면 조각: 구역 틀, 결과 안내, 모의 결제 확인.

/** 넓은 화면은 제목과 내용을 나란히, 좁은 화면은 위아래로 놓는다. */
export function Section({ title, summary, children }: { title: string; summary: string; children: ReactNode }) {
  const titleId = useId()
  return (
    <section
      aria-labelledby={titleId}
      className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-5 border-t border-line py-section lg:grid-cols-[18rem_minmax(0,1fr)]"
    >
      <div>
        <h2 id={titleId} className="text-section font-bold">
          {title}
        </h2>
        <p className="mt-2 text-muted">{summary}</p>
      </div>
      <div>{children}</div>
    </section>
  )
}

/** 성공 안내. 누른 버튼이 사라져도 초점을 잃지 않도록 안내 문장으로 옮긴다. */
export function useNotice() {
  const [notice, setNotice] = useState('')
  const ref = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (notice) ref.current?.focus()
  }, [notice])
  return { notice, setNotice, ref }
}

export function Feedback({
  notice,
  error,
  onRetry,
}: {
  notice: ReturnType<typeof useNotice>
  error: AppError | null
  onRetry?: () => void
}) {
  return (
    <>
      <p
        ref={notice.ref}
        tabIndex={-1}
        aria-live="polite"
        className={notice.notice ? 'mb-4 font-semibold text-brand-dark' : 'sr-only'}
      >
        {notice.notice}
      </p>
      {error && (
        <div role="alert" className="mb-4">
          <p className="font-semibold text-danger">{error.message}</p>
          {onRetry && (
            <Button variant="secondary" className="mt-2" onClick={onRetry}>
              다시 확인하기
            </Button>
          )}
        </div>
      )}
    </>
  )
}

interface MockPayConfirmProps {
  readonly title: string
  readonly detail: string
  readonly amountWon: Won
  readonly busy: boolean
  readonly error: AppError | null
  readonly onPay: (outcome: MockPaymentOutcome) => void
  readonly onCancel: () => void
}

/** 승인하기 전에 대상과 금액을 다시 보여 준다. 실패를 시험해도 아무것도 바뀌지 않는다. */
export function MockPayConfirm({ title, detail, amountWon, busy, error, onPay, onCancel }: MockPayConfirmProps) {
  const titleId = useId()
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    titleRef.current?.focus()
  }, [title])

  return (
    <div role="group" aria-labelledby={titleId} className="mt-5 max-w-xl rounded-xl bg-wood p-5">
      <p className="text-sm font-semibold">{isFree() ? '신청 확인' : '결제'}</p>
      <h3 id={titleId} ref={titleRef} tabIndex={-1} className="mt-1 text-xl font-bold">
        {title}
      </h3>
      <p className="mt-1">{detail}</p>
      <p className="mt-3 text-3xl font-bold">{formatWon(amountWon)}</p>
      <p className="text-sm">{isFree() ? '학교 자습실이라 요금이 없어요.' : '카드 정보를 받지 않아요.'}</p>
      {error && (
        <p role="alert" className="mt-3 font-semibold text-danger">
          {error.message}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button disabled={busy} onClick={() => onPay('approve')}>
          {isFree() ? '신청하기' : '결제 승인'}
        </Button>
        <Button hidden={isFree()} variant="secondary" disabled={busy} onClick={() => onPay('fail')}>
          결제 실패
        </Button>
        <Button variant="plain" disabled={busy} onClick={onCancel}>
          취소
        </Button>
      </div>
    </div>
  )
}

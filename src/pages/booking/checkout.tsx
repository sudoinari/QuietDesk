// 예약, 이동, 이용권 구매가 함께 쓰는 확인 창과 작은 부품.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import type { MockPaymentOutcome, Minutes } from '@/contracts'
import { Button, Input } from '@/ui'
import { parseHours, stepHours } from './availability'

/** 마지막 확인 창. 브라우저의 모달 창이라 초점이 안에 머물고 Escape로 닫힌다. */
export function Dialog({ title, busy, onClose, children }: { title: string; busy: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    const opener = document.activeElement as HTMLElement | null
    if (dialog?.showModal) dialog.showModal()
    else dialog?.setAttribute('open', '')
    // 제목에 초점을 둬서 Enter를 잘못 눌러 바로 승인되지 않게 한다.
    heading.current?.focus()
    return () => {
      dialog?.close?.()
      opener?.focus()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        // 처리 중에는 닫지 않는다.
        if (!busy) onClose()
      }}
      onClose={() => {
        if (!ref.current?.open) onClose()
      }}
      className="m-auto max-h-[90dvh] w-[min(30rem,calc(100%-1.5rem))] overflow-y-auto rounded-2xl bg-paper p-6 text-ink backdrop:bg-black/45"
    >
      <h2 id={titleId} ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">
        {title}
      </h2>
      {children}
    </dialog>
  )
}

export function MockBadge() {
  return (
    <p className="mt-3 inline-block rounded-md border border-brand px-2.5 py-1 text-sm font-bold text-brand-dark">모의 결제</p>
  )
}

export function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5">
      <dt className="text-muted">{term}</dt>
      <dd className="ml-auto text-right font-semibold">{children}</dd>
    </div>
  )
}

/** 모의 결제 결과를 고른다. 실패를 고르면 저장소는 아무것도 바꾸지 않는다. */
export function PaymentChoice({ value, onChange, disabled }: { value: MockPaymentOutcome; disabled: boolean; onChange: (next: MockPaymentOutcome) => void }) {
  const name = useId()
  return (
    <fieldset disabled={disabled} className="mt-4">
      <legend className="font-semibold">모의 결제 결과</legend>
      <div className="flex gap-6">
        {(['approve', 'fail'] as const).map((outcome) => (
          <label key={outcome} className="flex min-h-11 items-center gap-2">
            <input type="radio" name={name} checked={value === outcome} onChange={() => onChange(outcome)} className="size-5 accent-brand" />
            {outcome === 'approve' ? '승인' : '실패'}
          </label>
        ))}
      </div>
      <p className="text-sm text-muted">실제 돈은 나가지 않고 카드 정보를 받지 않아요. 요금은 예시 값이에요.</p>
    </fieldset>
  )
}

/** 시간 입력칸과 ± 버튼. 글자를 직접 적을 수도 있다. */
export function HoursField({ label, value, onChange }: { label: string; value: string; onChange: (next: string) => void }) {
  const minutes: Minutes | null = parseHours(value)
  const [touched, setTouched] = useState(false)
  // 적는 중간("1.")에는 오류를 띄우지 않고, 칸을 벗어나거나 숫자가 범위를 넘으면 알린다.
  const showError = minutes === null && (touched || Number(value) > 12)
  return (
    <div className="flex items-start gap-2">
      <Button variant="secondary" aria-label={`${label} 30분 줄이기`} className="mt-8" onClick={() => onChange(stepHours(value, -1))}>
        −
      </Button>
      <div className="min-w-0 flex-1">
        <Input
          label={`${label}(시간)`}
          type="number"
          inputMode="decimal"
          min={1}
          max={12}
          step={0.5}
          value={value}
          error={showError ? '1시간부터 12시간까지 30분 단위로 적어 주세요.' : undefined}
          onChange={(event) => {
            setTouched(false)
            onChange(event.target.value)
          }}
          onBlur={() => setTouched(true)}
        />
      </div>
      <Button variant="secondary" aria-label={`${label} 30분 늘리기`} className="mt-8" onClick={() => onChange(stepHours(value, 1))}>
        +
      </Button>
    </div>
  )
}

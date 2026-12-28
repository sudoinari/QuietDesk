import { useId, type ComponentProps, type ReactNode } from 'react'
import { Link } from 'react-router'

type ActionStyle = { variant?: 'primary' | 'secondary' | 'plain'; className?: string }

// 이동은 링크, 화면 안의 동작은 버튼으로 구분하되 같은 모양을 쓴다.
function actionClass(variant: ActionStyle['variant'] = 'primary', className = '') {
  return `qd-action qd-${variant} ${className}`
}

export function Button({ variant, className, type = 'button', ...props }: ComponentProps<'button'> & ActionStyle) {
  return <button type={type} className={actionClass(variant, className)} {...props} />
}

export function ButtonLink({ variant, className, ...props }: ComponentProps<typeof Link> & ActionStyle) {
  return <Link className={actionClass(variant, className)} {...props} />
}

// 색을 구분하기 어려워도 체크 표시와 글자로 상태를 알 수 있다.
type ChoiceProps = Omit<ComponentProps<'button'>, 'aria-pressed'> & { selected: boolean }

export function ChoiceButton({ selected, disabled, children, ...props }: ChoiceProps) {
  return (
    <Button {...props} variant="secondary" aria-pressed={selected} disabled={disabled}>
      {selected && <span aria-hidden="true">✓</span>}
      {children}
      {disabled && <span className="text-sm">선택 불가</span>}
    </Button>
  )
}

type InputProps = ComponentProps<'input'> & { label: ReactNode; error?: string }

/** 입력칸마다 다른 번호를 붙여 제목과 오류를 해당 입력칸에 연결한다. */
export function Input({ label, id, error, className = '', 'aria-describedby': hint, ...props }: InputProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const errorId = error ? `${inputId}-error` : undefined
  return (
    <div className="grid gap-2">
      <label htmlFor={inputId} className="font-semibold">{label}</label>
      <input
        {...props}
        id={inputId}
        className={`qd-input ${className}`}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={[hint, errorId].filter(Boolean).join(' ') || undefined}
      />
      {error && <span id={errorId} role="alert" className="text-sm text-danger">{error}</span>}
    </div>
  )
}

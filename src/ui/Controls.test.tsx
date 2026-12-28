import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { Button, ChoiceButton, Input } from './Controls'

it('입력 오류와 선택 상태를 읽을 수 있고, 선택 불가 버튼은 키보드와 클릭을 막는다', async () => {
  const user = userEvent.setup()
  const select = vi.fn()
  render(
    <>
      <Input label="이용 시간" error="시간을 확인하세요." />
      <ChoiceButton selected={false} disabled onClick={select}>A01</ChoiceButton>
      <ChoiceButton selected>A02</ChoiceButton>
      <Button>확인</Button>
    </>,
  )
  const input = screen.getByLabelText('이용 시간')
  expect(input).toBeInvalid()
  expect(input).toHaveAccessibleDescription('시간을 확인하세요.')
  await user.tab()
  expect(input).toHaveFocus()
  await user.tab()
  expect(screen.getByRole('button', { pressed: true, name: 'A02' })).toHaveFocus()
  await user.click(screen.getByRole('button', { name: /A01 선택 불가/ }))
  expect(select).not.toHaveBeenCalled()
  expect(screen.getByRole('button', { name: '확인' })).toHaveAttribute('type', 'button')
})

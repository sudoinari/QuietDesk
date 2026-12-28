import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it } from 'vitest'
import { AppRoutes } from '@/app/App'
import { CurrentUseProvider } from '@/app/currentUse'
import { ServicesProvider } from '@/app/services'
import { createManualClock, fail, type AppServices, type Result } from '@/contracts'
import { createDemoServices } from '@/data/createServices'

const START = Date.UTC(2026, 11, 28, 1, 0) // 한국 시간 오전 10시

afterEach(() => {
  window.sessionStorage.clear()
})

function valueOf<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error.message)
  return result.value
}

async function open(accountId: string | null = 'demo-sky') {
  const services = createDemoServices({ clock: createManualClock(START) })
  if (accountId) valueOf(await services.auth.signIn({ kind: 'demo', accountId }))
  render(
    <ServicesProvider services={services}>
      <CurrentUseProvider>
        <MemoryRouter initialEntries={['/passes']}>
          <AppRoutes />
        </MemoryRouter>
      </CurrentUseProvider>
    </ServicesProvider>,
  )
  await screen.findByRole('heading', { name: '이용권' })
  return services
}

const mine = async (services: AppServices) => valueOf(await services.passes.listMine())

it('실패하면 보관함이 그대로이고, 승인하면 확정된 이용권을 담는다', async () => {
  const user = userEvent.setup()
  const services = await open()
  await user.click(await screen.findByRole('button', { name: '1시간권 사기' }))
  const dialog = await screen.findByRole('dialog', { name: '모의 결제 확인' })
  expect(dialog).toHaveTextContent('2,000원')

  await user.click(within(dialog).getByRole('radio', { name: '실패' }))
  await user.click(within(dialog).getByRole('button', { name: '모의 결제하고 사기' }))
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('보관함은 바뀌지 않았어요')
  expect(await mine(services)).toHaveLength(0)

  await user.click(within(dialog).getByRole('radio', { name: '승인' }))
  const confirm = within(dialog).getByRole('button', { name: '모의 결제하고 사기' })
  // 두 번 연달아 눌러도 한 장만 산다.
  act(() => {
    fireEvent.click(confirm)
    fireEvent.click(confirm)
  })
  expect(await screen.findByRole('heading', { name: '1시간권을 보관함에 담았어요' })).toBeInTheDocument()
  expect(await mine(services)).toHaveLength(1)

  await user.click(screen.getByRole('button', { name: '보관함 보기' }))
  expect(await screen.findByText('✓ 사용 가능')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '이 이용권으로 예약' })).toHaveAttribute('href', '/booking')
})

it('시간당 환산액과 만료일을 보여 주고 할인이라고 쓰지 않는다', async () => {
  const user = userEvent.setup()
  await open(null)
  const main = screen.getByRole('main')
  expect(main).toHaveTextContent('시간당 약 2,000원')
  expect(main).toHaveTextContent('1월 27일')
  expect(main).not.toHaveTextContent('할인')

  await user.click(screen.getByRole('button', { name: '충전권' }))
  for (const price of ['1,700', '1,600', '1,500', '1,400']) expect(main).toHaveTextContent(`시간당 약 ${price}원`)
  expect(main).not.toHaveTextContent('할인')

  await user.click(screen.getByRole('button', { name: '기간권' }))
  expect(main).toHaveTextContent('하루당 약 7,143원')
  expect(main).not.toHaveTextContent('할인')
  expect(screen.getByRole('link', { name: '로그인하고 7일 기간권 사기' })).toHaveAttribute('href', '/auth?next=/passes')
})

it('직접 입력한 시간권과 고정석권을 산다', async () => {
  const user = userEvent.setup()
  const services = await open()
  expect(screen.getByRole('main')).toHaveTextContent('4,750원') // 직접 입력의 처음 값 3시간
  await user.click(screen.getByRole('button', { name: '직접 입력한 시간 사기' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '모의 결제하고 사기' }))
  await screen.findByRole('heading', { name: '3시간권을 보관함에 담았어요' })

  await user.click(screen.getByRole('button', { name: '기간권' }))
  const select = await screen.findByRole('combobox', { name: '고정할 자리' })
  await screen.findByRole('option', { name: 'A01 · 일반석' })
  // 이미 이용 중이거나 남의 고정석인 자리는 목록에 없다.
  expect(within(select).queryByRole('option', { name: /^(A02|F12) / })).not.toBeInTheDocument()
  await user.selectOptions(select, 'A01')
  await user.click(screen.getByRole('button', { name: '30일 고정석권 사기' }))
  const dialog = await screen.findByRole('dialog')
  expect(dialog).toHaveTextContent('A01')
  await user.click(within(dialog).getByRole('button', { name: '모의 결제하고 사기' }))
  await screen.findByRole('heading', { name: '30일 고정석권을 보관함에 담았어요' })
  expect((await mine(services)).map((pass) => [pass.kind, pass.seatId])).toEqual([
    ['time', null],
    ['fixed-seat', 'A01'],
  ])
})

it('응답을 잃고 새로고침 뒤 다시 눌러도 한 장만 구매한다', async () => {
  const user = userEvent.setup()
  const services = createDemoServices({ clock: createManualClock(START) })
  valueOf(await services.auth.signIn({ kind: 'demo', accountId: 'demo-sky' }))
  const realPurchase = services.passes.purchase
  let lost = true
  services.passes.purchase = async (command) => {
    const result = await realPurchase(command)
    if (!lost) return result
    lost = false
    return fail('offline', '서버에 연결되지 않았어요.')
  }
  const mount = () =>
    render(
      <ServicesProvider services={services}>
        <CurrentUseProvider>
          <MemoryRouter initialEntries={['/passes']}>
            <AppRoutes />
          </MemoryRouter>
        </CurrentUseProvider>
      </ServicesProvider>,
    )

  const first = mount()
  await user.click(await screen.findByRole('button', { name: '1시간권 사기' }))
  const firstDialog = await screen.findByRole('dialog', { name: '모의 결제 확인' })
  await user.click(within(firstDialog).getByRole('button', { name: '모의 결제하고 사기' }))
  expect(await within(firstDialog).findByRole('alert')).toHaveTextContent('다시 눌러도 한 번만 구매돼요')
  expect(screen.queryByRole('heading', { name: /보관함에 담았어요/ })).not.toBeInTheDocument()
  first.unmount()

  mount()
  await user.click(await screen.findByRole('button', { name: '1시간권 사기' }))
  const secondDialog = await screen.findByRole('dialog', { name: '모의 결제 확인' })
  await user.click(within(secondDialog).getByRole('button', { name: '모의 결제하고 사기' }))
  expect(await screen.findByRole('heading', { name: '1시간권을 보관함에 담았어요' })).toBeInTheDocument()
  expect(await mine(services)).toHaveLength(1)
  expect(valueOf(await services.payments.listMine())).toHaveLength(1)
})

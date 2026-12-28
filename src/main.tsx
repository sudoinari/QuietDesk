import { StrictMode } from 'react'
import { applySchoolTariff } from '@/domain/pricing'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { ErrorMessage } from './app/ErrorBoundary'
import { createServices } from './data/createServices'
import './styles/index.css'

// 학교 자습실용이라 요금을 받지 않는다. 서비스를 만들기 전에 정한다.
applySchoolTariff()

const container = document.getElementById('root')
if (!container) throw new Error('index.html에 root 요소가 없습니다.')
const root = createRoot(container)

// 데모인지 서버인지 정한 다음 화면을 그린다.
createServices()
  .then((services) => {
    root.render(
      <StrictMode>
        <App services={services} />
      </StrictMode>,
    )
  })
  .catch(() => {
    // 서버 연결에 실패했을 때 몰래 데모로 바꾸지 않는다.
    root.render(<ErrorMessage title="서비스에 연결하지 못했어요">네트워크를 확인한 뒤 다시 불러와 주세요.</ErrorMessage>)
  })

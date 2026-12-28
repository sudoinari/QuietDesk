// 학교 자습실 이용 안내. 요금이 없으므로 이용 순서와 지킬 약속만 적는다.
import { PATHS } from '@/app/routes'
import { MAX_USE_MINUTES, OUTING_MAX_MINUTES, OUTING_WARN_MINUTES, SEATS } from '@/contracts'
import { formatMinutes } from '@/lib/format'
import { ButtonLink } from '@/ui'

const STEPS = [
  { title: '자리 고르기', body: '지도나 3D 공간에서 빈자리를 골라요.' },
  { title: '시간 정하기', body: `1시간부터 ${formatMinutes(MAX_USE_MINUTES)}까지 30분 단위로 정해요.` },
  { title: '입실하기', body: '내 좌석에서 입실하면 이용이 시작돼요.' },
  { title: '퇴실하기', body: '다 쓰면 퇴실을 눌러 다음 사람에게 자리를 넘겨요.' },
]

export function SchoolGuide() {
  return (
    <div className="mx-auto max-w-4xl px-5 py-8 sm:px-6">
      <h1 className="text-3xl font-bold">이용 안내</h1>
      <p className="mt-2 text-muted">학교 자습실이라 요금이 없어요. {SEATS.length}석 가운데 빈자리를 예약해서 써요.</p>
      <ol className="mt-6 grid gap-4 sm:grid-cols-2">
        {STEPS.map((step, i) => (
          <li key={step.title} className="rounded-2xl border border-line bg-surface p-5">
            <p className="text-sm font-bold text-brand">{i + 1}</p>
            <h2 className="mt-1 text-xl font-bold">{step.title}</h2>
            <p className="mt-1 text-muted">{step.body}</p>
          </li>
        ))}
      </ol>
      <section aria-label="지킬 약속" className="mt-6 rounded-2xl bg-wood/60 p-5">
        <h2 className="text-xl font-bold">지킬 약속</h2>
        <ul className="mt-2 list-disc pl-5">
          <li>외출은 {OUTING_MAX_MINUTES}분까지예요. {OUTING_WARN_MINUTES}분이 되면 알려 드려요.</li>
          <li>옆자리에 들리는 소리를 줄여 주세요.</li>
          <li>늦거나 못 오면 예약을 취소해 주세요.</li>
        </ul>
      </section>
      <ButtonLink to={PATHS.booking} className="mt-6">좌석 예약하기</ButtonLink>
    </div>
  )
}

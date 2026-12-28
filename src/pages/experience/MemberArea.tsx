// 주소에 적힌 값은 쓰지 않고, 로그인과 현재 이용 상태로 회원 기능을 연다.
import { useCurrentUse, usePermission } from '@/app/currentUse'
import { useAuthLink, withNext } from '@/app/next'
import { PATHS } from '@/app/routes'
import { useAuthState } from '@/app/services'
import { MicPanel, type UseMicMeterOptions } from '@/audio/mic'
import { SoundPanel, type FocusSoundOptions } from '@/audio/sound'
import { Button, ButtonLink } from '@/ui'

type Props = FocusSoundOptions & UseMicMeterOptions

/** 내 좌석의 스피커 추가 창을 바로 열고, 모의 결제가 끝나면 이 화면으로 돌아온다. */
const ADD_SPEAKER = withNext(`${PATHS.mySeat}?panel=speaker`, PATHS.experience)

export function MemberArea({ environment, ...sound }: Props) {
  const auth = useAuthState()
  const authLink = useAuthLink()
  const { status, refresh } = useCurrentUse()
  const mic = usePermission('mic-analysis')
  const continuous = usePermission('continuous-sound')
  const waiting = auth.status === 'loading' || status === 'loading'
  // 상태 조회가 실패하면 이전에 받았던 대여 정보가 남아 있어도 장치를 닫는다.
  const ready = !waiting && status === 'ready'
  const canMeasure = ready && mic.allowed

  return (
    <section id="member" aria-labelledby="member-heading" className="exp-section">
      <h2 id="member-heading" className="exp-title">입실 회원 기능</h2>
      <p className="mt-2 text-muted">
        입실 중에 스피커를 빌리면 마이크 분석, 측정 요약 저장, 집중 사운드 연속 재생을 이용할 수 있어요.
      </p>

      {waiting ? (
        <p role="status" className="mt-5">이용 상태를 확인하고 있어요.</p>
      ) : status === 'error' ? (
        <div role="alert" className="mt-5 space-y-3">
          <p>이용 상태를 확인하지 못해 회원 기능을 잠시 닫았어요.</p>
          <Button variant="secondary" onClick={() => void refresh()}>다시 확인하기</Button>
        </div>
      ) : !mic.allowed ? (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {mic.reason === 'signed-out' && (
            <>
              <p className="w-full">로그인하고 입실한 뒤 스피커를 신청해 주세요.</p>
              <ButtonLink to={authLink}>계정 열기</ButtonLink>
              <ButtonLink variant="secondary" to={PATHS.booking}>좌석 예약하기</ButtonLink>
            </>
          )}
          {mic.reason === 'not-checked-in' && (
            <>
              <p className="w-full">지금 이용 중인 좌석이 없어요. 예약 시간이 끝났다면 다시 예약해 주세요.</p>
              <ButtonLink to={PATHS.booking}>좌석 예약하기</ButtonLink>
              <ButtonLink variant="secondary" to={PATHS.mySeat}>예약한 좌석에 입실하기</ButtonLink>
            </>
          )}
          {mic.reason === 'away' && (
            <>
              <p className="w-full">외출 중에는 미리듣기만 가능해요. 복귀 후 직접 다시 시작해 주세요.</p>
              <ButtonLink to={PATHS.mySeat}>내 좌석에서 복귀하기</ButtonLink>
            </>
          )}
          {mic.reason === 'no-speaker' && (
            <>
              <p className="w-full">현재 좌석에 대여 중인 스피커가 없어요.</p>
              <ButtonLink to={ADD_SPEAKER}>스피커 추가 신청</ButtonLink>
            </>
          )}
        </div>
      ) : (
        <div className="mt-6 grid items-start gap-8 lg:grid-cols-2">
          <div id="measure" tabIndex={-1} className="min-w-0 scroll-mt-4">
            <p className="mb-2 text-sm font-semibold text-brand-dark">실제 입력 · 내 마이크</p>
            <MicPanel environment={environment} />
          </div>
          {continuous.allowed && (
            <div className="min-w-0">
              <p className="mb-2 text-sm font-semibold text-brand-dark">합성 예시 · 연속 재생</p>
              <SoundPanel {...sound} />
            </div>
          )}
        </div>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-6">
        <h3 className="mr-auto font-semibold">소리가 불편하거나 주변이 시끄럽나요?</h3>
        {canMeasure && <a href="#measure" className="qd-action qd-secondary">다시 측정하기</a>}
        <ButtonLink variant="secondary" to={PATHS.noiseMap}>좌석 추천 보기</ButtonLink>
      </div>
      {canMeasure && (
        <p className="mt-3 text-sm text-muted">
          배경음은 정지한 뒤 측정해 주세요. 측정을 중지하면 요약 저장에 동의할 수 있어요.
        </p>
      )}
    </section>
  )
}

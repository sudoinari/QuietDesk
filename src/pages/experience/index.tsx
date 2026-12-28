import { useState } from 'react'
import type { UseMicMeterOptions } from '@/audio/mic'
import type { FocusSoundOptions } from '@/audio/sound'
import { ChoiceButton } from '@/ui'
import { AGE_GROUPS, DEFAULT_AGE, SAFETY_NOTE, SOURCES, ceilingFor } from './content'
import { MemberArea } from './MemberArea'
import { Preview } from './Preview'
import { SpeakerStory } from './SpeakerStory'
import { WaveLab } from './WaveLab'
import './experience.css'

interface Props {
  /** 테스트에서만 가짜 장치를 넣는다. */
  readonly micEnvironment?: UseMicMeterOptions['environment']
  readonly createContext?: FocusSoundOptions['createContext']
}

// 스피커 설명에 바로 이어서 설계 기준 전문과 조사 파일의 대표 출처를 보여 준다.
function ProductIntro() {
  return (
    <section aria-label="QuietDesk 스피커" className="exp-description">
      <p>
        <strong>QuietDesk</strong>는 자습실 책상에 놓는 스피커의 개념 모형이에요. 기준 마이크로 주변 소리를 받아
        DSP·앰프 기판에서 처리하고, 두 드라이버로 소리를 내도록 구상했어요. 크기는 약 202 × 84 × 83mm(예시 값)예요.
      </p>
      <p className="mt-3 text-sm leading-relaxed text-muted">{SAFETY_NOTE}</p>
      <ul aria-label="출처" className="mt-1 flex flex-wrap gap-x-4 text-sm text-muted">
        {SOURCES.map(({ name, href }) => (
          <li key={name}>
            <a href={href} target="_blank" rel="noreferrer"
              className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-brand">
              {name}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

// 같은 목표값이 있는 나이대도 눌린 버튼을 구분한다. 나이대는 이 화면에만 남는다.
type Age = (typeof AGE_GROUPS)[number]
const initialAge = AGE_GROUPS.find((group) => group.id === DEFAULT_AGE) ?? AGE_GROUPS[0]

export default function ExperiencePage({ micEnvironment, createContext }: Props) {
  const [age, setAge] = useState<Age>(initialAge)
  // 미리듣기와 회원의 연속 재생 모두 같은 진폭 상한을 쓴다.
  const ceiling = ceilingFor(age.targetDba)

  return (
    <div className="exp-page mx-auto max-w-6xl px-5 pb-16 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 py-6 sm:py-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">소음 제어 체험</h1>
        <nav aria-label="체험 바로가기" className="flex flex-wrap gap-x-4 text-sm font-semibold text-brand-dark sm:gap-x-6">
          <a href="#waves">파형 비교</a>
          <a href="#listen">미리듣기</a>
          <a href="#member">소음 측정</a>
        </nav>
      </header>
      <div className="exp-demo">
        <SpeakerStory />
        <ProductIntro />
        <WaveLab />
      </div>

      <section id="listen" aria-labelledby="listening-heading" className="exp-section grid gap-7 lg:grid-cols-2 lg:gap-12">
        <div>
          <h2 id="listening-heading" className="exp-title">음량 상한과 미리듣기</h2>
          <p className="mt-2 text-muted">
            브라우저가 만든 배경음만 재생해요. 역위상 시뮬레이션은 그래프로만 보여 주며 마이크 소리도 재생하지 않아요.
          </p>
          <div role="group" aria-label="연령별 음량 상한" className="exp-ages">
            {AGE_GROUPS.map((group) => (
              <ChoiceButton key={group.id} selected={age.id === group.id} onClick={() => setAge(group)}>
                <span>{group.label} <span className="sr-only">· </span><b>{group.targetDba}</b></span>
              </ChoiceButton>
            ))}
          </div>
          <div aria-live="polite" aria-atomic="true">
            <p className="font-bold text-brand-dark">설계 목표 {age.targetDba}dBA · 주 40시간 기준</p>
            <p className="mt-1 text-sm text-muted">
              {age.targetDba === 80
                ? '앱의 기본 최대 음량을 사용해요.'
                : '앱의 기본 최대 음량보다 5dB 낮춰요(진폭 0.56배).'}
              {' '}실제 음압은 기기와 거리에 따라 달라요.
            </p>
          </div>
        </div>
        <Preview ceiling={ceiling} createContext={createContext} />
      </section>
      <MemberArea environment={micEnvironment} ceiling={ceiling} createContext={createContext} />
    </div>
  )
}

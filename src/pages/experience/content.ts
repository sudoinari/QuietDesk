// 체험 화면에 적는 고정 문장, 연령 버튼 값, 출처 링크를 한곳에 모은다.
import { DEFAULT_CEILING } from '@/audio/sound'

/** 연령 버튼의 설계 목표. dBA는 주 40시간 기준이며 실제로 잰 음압이 아니다. */
export const AGE_GROUPS = [
  { id: 'child', label: '10세 이하', targetDba: 75 },
  { id: 'teen', label: '11~19세', targetDba: 75 },
  { id: 'adult', label: '20~40세', targetDba: 80 },
  { id: 'middle', label: '41~60세', targetDba: 80 },
  { id: 'senior', label: '61세 이상', targetDba: 75 },
] as const

export type AgeGroupId = (typeof AGE_GROUPS)[number]['id']

/** 처음 선택은 75dBA다. 학교 자습실 화면이라 학생 나이대를 고른 채로 연다. */
export const DEFAULT_AGE: AgeGroupId = 'teen'

/** 80은 앱의 기본 최대 출력(1), 75는 그보다 5dB 낮은 출력(진폭 약 0.56배)이다. */
export const ceilingFor = (targetDba: 75 | 80) => (targetDba === 80 ? 1 : DEFAULT_CEILING)

export const SAFETY_NOTE =
  '연령 버튼의 값은 WHO·ITU 안전 청취 기준(ITU-T H.870: 주 40시간에 성인 80dBA, 어린이 등 민감군 75dBA)을 바탕으로 정한 설계 목표입니다. 이 기준은 개인 음향기기용이라 책상 스피커에 그대로 적용되는 법정 기준은 아닙니다. 61세 이상의 75dBA는 법정 기준이 아니라 팀이 더 낮게 잡은 값입니다. 반대 위상 소리는 없애려는 소음과 비슷한 크기로 만들지만 위상이 어긋나면 오히려 커질 수 있어 출력 상한과 자동 차단이 필요합니다. 이 화면은 개념 시연이며 귀에 닿는 실제 음압을 측정하거나 제한하지 않습니다.'

/** docs/research/safety-sources.md에 있는 링크만 쓴다. 자동 확인이 막힌 링크는 뺐다. */
export const SOURCES = [
  {
    name: 'WHO·ITU (H.870)',
    href: 'https://www.itu.int/epublications/publication/itu-t-h-870-v2-2022-03-guidelines-for-safe-listening-devices-systems',
  },
  { name: '환경부', href: 'https://www.korea.kr/news/policyNewsView.do?newsId=148736282' },
  {
    name: '질병관리청',
    href: 'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5489',
  },
  { name: '한국소비자원', href: 'https://www.korea.kr/briefing/policyBriefingView.do?newsId=156721628' },
  {
    name: '삼성전자',
    href: 'https://news.samsung.com/kr/%EC%82%BC%EC%84%B1%EC%A0%84%EC%9E%90-%EA%B0%A4%EB%9F%AD%EC%8B%9C-%EB%B2%84%EC%A6%88-%EC%B2%AD%EB%A0%A5-%EC%B2%B4%ED%81%AC-%EF%82%9E-%EC%B2%AD%EB%A0%A5-%EC%BC%80%EC%96%B4-%EA%B8%B0%EB%8A%A5',
  },
  { name: '애플', href: 'https://support.apple.com/ko-kr/120850' },
  { name: '보스', href: 'https://www.bose.com/stories/sound-shaped-to-you-bose-customtune-technology' },
  { name: '소니', href: 'https://helpguide.sony.net/mdr/hpc/v1/en/contents/TP1001274112.html' },
  { name: '퀄컴', href: 'https://www.qualcomm.com/audio/technologies/active-noise-cancellation' },
] as const

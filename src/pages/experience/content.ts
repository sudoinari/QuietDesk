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
  '연령 버튼의 값은 WHO·ITU 안전 청취 기준(ITU-T H.870: 주 40시간에 성인 80dBA, 어린이 등 민감군 75dBA)을 바탕으로 정한 설계 목표입니다. 이 기준은 개인 음향기기용이라 책상 스피커에 그대로 적용되는 법정 기준은 아닙니다. 61세 이상의 75dBA는 법정 기준이 아니라 팀이 더 낮게 잡은 값입니다. 반대 위상 소리는 없애려는 소음과 비슷한 크기로 만들지만 위상이 어긋나면 오히려 커질 수 있어 출력 상한과 자동 차단이 필요합니다. 이 화면에서는 귀에 닿는 음압을 측정하거나 제한하지 않습니다.'

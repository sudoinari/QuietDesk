// 여러 모듈이 함께 지키는 이용 규칙의 숫자. 요금은 src/domain/pricing에만 둔다.

/** 한 번에 이용할 수 있는 최소, 최대 시간과 선택 단위(분). */
export const MIN_USE_MINUTES = 60
export const MAX_USE_MINUTES = 12 * 60
export const USE_STEP_MINUTES = 30

/** 외출은 최대 60분이고 50분이 되면 알린다. */
export const OUTING_MAX_MINUTES = 60
export const OUTING_WARN_MINUTES = 50

/** 누르는 동안 시간이 흐르므로 시작 시각이 이만큼 지난 예약까지는 받는다(예시 값). */
export const START_GRACE_MINUTES = 5

/** 권한이 없는 사람의 소리 미리듣기 최대 길이(초). */
export const PREVIEW_MAX_SECONDS = 10

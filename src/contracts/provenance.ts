// 데이터 출처. 실제로 잰 값과 만든 값을 타입에서부터 나눈다.

export type DataSource =
  | 'measured' // 실측: 마이크로 실제로 잰 집계값
  | 'synthetic' // 합성 예시: 화면을 보여 주려고 만든 값
  | 'simulated' // 시뮬레이션: 식으로 계산한 값

/** 화면에 표시할 이름. 다른 말로 바꿔 쓰지 않는다. */
export const DATA_SOURCE_LABEL: Readonly<Record<DataSource, string>> = {
  measured: '측정 기록',
  synthetic: '참고 자료',
  simulated: '계산 결과',
}

/** 출처를 함께 들고 다니는 값. 함수가 특정 출처만 받게 하려면 S를 좁힌다. */
export interface Sourced<T, S extends DataSource = DataSource> {
  readonly source: S
  readonly value: T
}

# 20. 실측 소음 지도와 좌석 추천

> 한 줄 소개: 실측 소음 추천 테스트에서 `verified` 인자 전개 실수로 발생한 타입 오류 2건을 수정했다.

## 1. 문제

**문제 한 문장:** `src/domain/recommend/index.test.ts`의 `verified` 호출부에 `...`가 붙어 `MeasurementSummary`가 전달되면서 `npm run typecheck`가 종료 코드 2로 실패했다.

**상황:**
- 예약 전 원하는 시간대의 조용한 빈자리를 찾을 때
- 이용 중 남은 시간 전체가 빈자리로 이동을 검토·확정할 때

**근거:**
- `tsc --noEmit` 오류 `index.test.ts(121,5)`, `index.test.ts(127,5)` `TS2345` 및 `function verified(...records: MeasurementSummary[][])` 시그니처.

## 2. 해결

**핵심 시나리오:** 소음 지도에서 실측과 합성 예시를 전환해 확인 → 내 기록의 같은 기기·조건을 체크해 비교 확정 → 최근 시각·표본 수·변동성·돌발음과 최대 3석 추천 확인 → 이동 검토 후 확정 클릭 시 저장소가 선점 여부를 최종 판단(실패 시 기존 좌석 유지).

| 구분 | 기능 |
| --- | --- |
| 필수 | ① 환경 메모 정규화 및 빈 그룹·중복 ID 방어 ② 현재 좌석만 남은 경우 `full` 판정 ③ 출처·조건 전환 시 이전 이동 안내/오류 초기화 ④ 좌석 모서리 표시(`×`/`●`) 겹침 완화 CSS ⑤ 동점·정규화·재확인·선점 단위/화면 테스트 추가. |
| 제외 | 연구 화면의 가상 감소 지도 통합 · 자동 좌석 이동 · 기기 식별자 수집 · 셸 명령 기반 테스트·빌드 실행. |

**완성 여부**
- [x] 실행 검증: PASS (워커 종료 코드 0 확인; 관련 로컬 테스트 4건 통과 (npm run typecheck, npm run lint, npm run test, npm run build); origin 연결됨 (커밋·리뷰 후속 진행, 푸시는 별도 승인))
- [ ] 사람 직접 확인: PENDING (확인 전까지 미확정)

## 3. 설계

**화면 흐름:** 소음 지도(`/noise-map`) → 같은 기기 실측 고르기(확인) → 예약 화면(`/booking?seatId=...`) 또는 이동 검토 → 이동 확정.

**데이터 구조:**

```
`SeatNoise`: `seatId`, `latestAt`, `recorded`, `count`, `sampleCount`, `averageDbfs`, `maxStdDevDb`, `eventsPerMinute`, `band`
`NoiseLayer`: `measured(latest/confirmed)` 또는 `synthetic(example)`
`Recommendation`: `full`/`unconfirmed`/`insufficient`/`unclear`/`ready`.
```

**기술 선택:**
- 선택과 이유: `conditionNote`를 쉼표 분리·정규화·정렬해 같은 조건 키를 만들고, `confirmedLayer`에서 소유자·출처·조건·ID 중복을 다시 검증해 섞임을 막았다.
- 고르지 않은 안과 이유: 미측정 좌석에 인접 좌석 값을 보간·복사하는 방식은 근거 없는 측정값을 만들므로 쓰지 않았고, 연구 화면 시뮬레이션 지도는 실측 추천에 섞지 않았다.

**파일 구조 (이번에 바뀐 파일):**

- `src/domain/recommend/index.ts` (추가)
- `src/domain/recommend/noise.ts` (추가)
- `src/pages/noise-map/Compare.tsx` (추가)
- `src/pages/noise-map/SeatMap.tsx` (추가)
- `src/pages/noise-map/Suggestions.tsx` (추가)
- `src/pages/noise-map/VisitTime.tsx` (추가)
- `src/pages/noise-map/index.tsx` (수정)
- `src/domain/recommend/index.test.ts` (추가) `tied`와 `allTied` 테스트에서 `samples(...)` 배열을 그대로 전달하도록 수정.
- `src/pages/noise-map/noise-map.test.tsx` (추가)
- `src/pages/noise-map/noise-map.css` (추가)

```text
src/pages/noise-map/index.tsx | 169 +++++++++++++++++++++++++++++++++++++++++-
 1 file changed, 167 insertions(+), 2 deletions(-)
```

## 4. 실행 링크·실행 방법

실행 방법은 [프로젝트 README](../../README.md)에 있다.

## 5. 실행 화면

이 단계에서 찍은 화면은 없다.

## 6. AI 활용

| 단계 | 도구 | 어떻게 썼나 |
| --- | --- | --- |
| 코드 작성 | `gemini-helium` (추론 `high`) | 배치에서 지정한 모델: sonnet / [폴백 알림] opus/claude-sonnet-5-6 사용량 한도 소진 -> astra/gpt-6.3-astra 로 전환합니다 (크레딧 자동 구매 없음). / [폴백 알림] astra/gpt-6.3-astra 사용량 한도 소진 -> helium/gemini-helium 로 전환합니다 (크레딧 자동 구매 없음). |

**요청:**

```text
실측 소음 지도와 좌석 추천
- 같은 기기, 비슷한 조건의 실측만 비교한다. 최근 시각, 표본 수, 변동성, 돌발음 빈도를 보여준다. 실측이 없는 자리는 회색이고 다른 자리의 값을 복사하지 않는다. 합성 예시는 별도 층으로 표시한다. - 예약 전에는 그 시간에 빈 자리를, 이용 중에는 남은 시간 전체가 빈 자리를 최대 3개 추천하고 근거를 보여준다. 표본이 적거나 차이가 분명하지 않으면 추천을 보류한다. 이동은 사용자가 확정할 때만 한다. - 연구 화면의 가상 감소 지도를 이 추천에 섞지 않는다. 검증: 표본 부족, 모두 사용 중, 같은 값, 다른 기기 자료 섞임, 이동 직전 선점.
```

전체 요청과 AI 답변은 [PROMPT20](../prompts/PROMPT20%20-%20%EC%8B%A4%EC%B8%A1%20%EC%86%8C%EC%9D%8C%20%EC%A7%80%EB%8F%84%EC%99%80%20%EC%A2%8C%EC%84%9D%20%EC%B6%94%EC%B2%9C.md)에 있다.

## 7. 역할

| 맡은 쪽 | 맡은 일 |
| --- | --- |
| jaehyun5471-del | 지시와 승인 |
| `gemini-helium` | 코드와 테스트 작성 |

## 8. 한계와 다음 계획

**한계:**
- 이 환경에서 typecheck·test·lint·build를 실행하지 않아 결과는 미확인이다. 동점 테스트의 7개 좌석 구성은 중앙값이 `-54`라 3위 동점 제외(`picks.pop()`) 분기를 직접 검증하지 못한다.

**다음 계획:**
1. 엔진의 `npm run typecheck`, 단위 테스트, lint, build 통과 여부를 확인하고, 필요 시 동점 테스트 좌석 수(기준값)를 보완한다.

작성: 2026-12-28 12:10:58

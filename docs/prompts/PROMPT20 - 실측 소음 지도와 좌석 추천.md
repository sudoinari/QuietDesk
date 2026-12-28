# PROMPT20 - 실측 소음 지도와 좌석 추천 — 프롬프트·실행 상세 로그 (2026-12-28 12:10:58)

## 원본 지시
```text
[대회 20/24] 실측 소음 지도와 좌석 추천
- 같은 기기, 비슷한 조건의 실측만 비교한다. 최근 시각, 표본 수, 변동성, 돌발음 빈도를 보여준다. 실측이 없는 자리는 회색이고 다른 자리의 값을 복사하지 않는다. 합성 예시는 별도 층으로 표시한다. - 예약 전에는 그 시간에 빈 자리를, 이용 중에는 남은 시간 전체가 빈 자리를 최대 3개 추천하고 근거를 보여준다. 표본이 적거나 차이가 분명하지 않으면 추천을 보류한다. 이동은 사용자가 확정할 때만 한다. - 연구 화면의 가상 감소 지도를 이 추천에 섞지 않는다. 검증: 표본 부족, 모두 사용 중, 같은 값, 다른 기기 자료 섞임, 이동 직전 선점.
```

## 라우팅 결정 및 사유
- 모드: `auto`
- 담당 워커: `helium`
- 모델: `gemini-helium`
- 추론 강도: `high`
- 작업 복잡도: `medium`
- 라우팅 사유: 배치에서 지정한 모델: sonnet | [폴백 알림] opus/claude-sonnet-5-6 사용량 한도 소진 -> astra/gpt-6.3-astra 로 전환합니다 (크레딧 자동 구매 없음). | [폴백 알림] astra/gpt-6.3-astra 사용량 한도 소진 -> helium/gemini-helium 로 전환합니다 (크레딧 자동 구매 없음).

## 실제 워커 프롬프트
```text
실측 소음 지도와 좌석 추천
- 같은 기기, 비슷한 조건의 실측만 비교한다. 최근 시각, 표본 수, 변동성, 돌발음 빈도를 보여준다. 실측이 없는 자리는 회색이고 다른 자리의 값을 복사하지 않는다. 합성 예시는 별도 층으로 표시한다. - 예약 전에는 그 시간에 빈 자리를, 이용 중에는 남은 시간 전체가 빈 자리를 최대 3개 추천하고 근거를 보여준다. 표본이 적거나 차이가 분명하지 않으면 추천을 보류한다. 이동은 사용자가 확정할 때만 한다. - 연구 화면의 가상 감소 지도를 이 추천에 섞지 않는다. 검증: 표본 부족, 모두 사용 중, 같은 값, 다른 기기 자료 섞임, 이동 직전 선점.

# SOLVER ENGINE Rules

- Respond concisely in Korean; minimize token usage.
- Select the lowest capable model and effort; escalate only on complexity or verified failure.
- Fable routing is disabled. Never call other AI models independently.
- Coordinators assign workers and lead the review: gpt-6.3-astra/medium for design and 3D, claude-opus-5-6/high for coding.
- Worker routing: repetitive edits, small style tweaks and documentation gemini-helium/high (no shell commands), to save the other quotas; simple coding claude-sonnet-5-6/high; general coding claude-sonnet-5-6/xhigh; complex coding, algorithms and 3D logic claude-opus-5-6/high; new UI/UX design and the look of 3D gpt-6.3-astra/high; data analysis gemini-helium/high.
- Final review at high effort: the coordinator in charge and gemini-helium, or both coordinators for mixed work. At most 3 concurrent workers, excluding the coordinators. Commit approval and remote push approval are separate.
- Use lightweight subagents for simple lookups; prefer local scripts over AI for deterministic tasks.
- Load only task-relevant skills and context. Ask before installing new skills.
- Avoid repeated file reads and full-context reviews; inspect changed files first.
- Run relevant local tests and secret/unsafe/dependency checks before AI review.
- Limit automatic retries (max 2) to prevent token waste.
- Preserve existing project Markdown files; save revisions as numbered versions.
- Keep original PROMPT logs verbatim (redact secrets only) and compact project memory without dropping decisions or unresolved issues.
- Mark human data verification as pending until confirmed.
- Explain key algorithms for competition Q&A. Complete core functionality before 3D.
- No tutorials, unauthorized deployment, or unapproved Git push.

[Relevant Skills — load only if needed]
- design-system: Design token architecture (primitive/semantic/component), CSS variables, component specs, token vali

[Project Memory]
Unresolved:
- [unsafe] native/fft/fft.test.ts:1: child_process usage
- 로컬 테스트 실패 (종료 코드 2: npm run typecheck)
- 로컬 테스트 실패 (종료 코드 1: npm run test)
Recent:
- [PASS] [대회 17/24] QR 출입증, 고정석, 사물함, 관리 화면 - 세 기능을 각각 끌 수 있고, 꺼도 핵심 흐름이 동작한다. - QR에는 짧게 유효한 일회용 무작위 식별자만 넣는다. 개인정보, 로그인 토큰, 고정 암 (opus/claude-sonnet-5-6/xhigh)
- [FAIL] [대회 15/24] 예약, 이용권, 모의 결제, 로그인 화면 - 예약은 한 화면이다. PC는 왼쪽에 2D와 3D 지도, 오른쪽에 착석 시점과 시간, 금액, 스피커 옵션을 둔다. 모바일은 2D에서 고르면 착석 시점이 (helium/gemini-helium/high)
- [FAIL] [대회 15/24] 예약, 이용권, 모의 결제, 로그인 화면 - 예약은 한 화면이다. PC는 왼쪽에 2D와 3D 지도, 오른쪽에 착석 시점과 시간, 금액, 스피커 옵션을 둔다. 모바일은 2D에서 고르면 착석 시점이 (helium/gemini-helium/high)
- [FAIL] [대회 15/24] 예약, 이용권, 모의 결제, 로그인 화면 - 예약은 한 화면이다. PC는 왼쪽에 2D와 3D 지도, 오른쪽에 착석 시점과 시간, 금액, 스피커 옵션을 둔다. 모바일은 2D에서 고르면 착석 시점이 (helium/gemini-helium/high)
- [PASS] [대회 15/24] 예약, 이용권, 모의 결제, 로그인 화면 - 예약은 한 화면이다. PC는 왼쪽에 2D와 3D 지도, 오른쪽에 착석 시점과 시간, 금액, 스피커 옵션을 둔다. 모바일은 2D에서 고르면 착석 시점이 (helium/gemini-helium/high)
- [PASS] [대회 19/24] 소음 제어 체험과 스피커 화면 - 누구나 보는 영역: 제품 소개, 스피커 3D의 외형·단면·분해·부품 설명, 합성 파형으로 보는 원본·역위상·합성 그래프, 주파수·진폭·위상·지연 조절, 10초 미 (helium/gemini-helium/high)
- [FAIL] [대회 20/24] 실측 소음 지도와 좌석 추천 - 같은 기기, 비슷한 조건의 실측만 비교한다. 최근 시각, 표본 수, 변동성, 돌발음 빈도를 보여준다. 실측이 없는 자리는 회색이고 다른 자리의 값을 복사하지 않는다 (helium/gemini-helium/high)
- [FAIL] [대회 20/24] 실측 소음 지도와 좌석 추천 - 같은 기기, 비슷한 조건의 실측만 비교한다. 최근 시각, 표본 수, 변동성, 돌발음 빈도를 보여준다. 실측이 없는 자리는 회색이고 다른 자리의 값을 복사하지 않는다 (helium/gemini-helium/high)

[Stage README] Before the last line of your final report, write these labelled lines in plain Korean. They become the README of this stage, so be concrete: real screen names, values and file names, short sentences ending in '~다'. Never invent evidence, interviews, tests or results. Leave out a label that does not apply.
한 줄 소개: <무엇을 만들었는지 한 문장>
문제: <누가 언제 무엇 때문에 불편한지 한 문장>
상황: <구체적인 상황 | 다른 상황>
근거: <지시서, 코드, 측정값처럼 확인할 수 있는 것>
핵심 시나리오: <사용자가 하는 일 → 화면의 반응 → 결과>
만든 기능: <기능 | 기능>
제외: <이번에 하지 않은 것 | 것>
화면 흐름: <화면 → 화면>
데이터 구조: <이름: 필드, 필드 | 이름: 필드>
기술 선택: <선택과 이유>
고르지 않은 안: <다른 방법과 고르지 않은 이유>
파일 설명: <경로 = 하는 일 | 경로 = 하는 일>
한계: <남은 문제 | 문제>
다음 할 일: <할 일 | 할 일>

[Change reason] End your final report with exactly one line that says why the change was needed (the problem it solves, not a list of files), in plain Korean:
변경 이유: <한 문장>

[Project Instructions — AGENTS.md · sha256:f510a4a27f64] (전문은 기록하지 않음)

[Protected files with the user's uncommitted changes — do NOT modify or delete]
- AGENTS.md
- QuietDesk-Batch-Final.md
- docs/design/QuietDesk-speaker.png
- docs/design/brand/logo.png
- docs/design/references/01-rounded-partitions.webp
- docs/design/references/02-study-carrels.webp
- docs/design/references/03-library-tables.webp
- docs/design/references/04-window-seats.webp
- docs/design/references/05-lighting-study-zone.webp
- docs/design/references/06-furniture-layout.webp
- docs/design/references/07-refresh-lounge.webp
- docs/design/references/08-refresh-lounge.webp
- docs/design/references/09-floor-plan.webp
- docs/design/speaker/cut.png
- docs/design/speaker/exploded.png
- docs/design/speaker/front.png
- docs/design/speaker/inside.png
- docs/design/speaker/side.png
- docs/design/ui-v2/01-home.png
- docs/design/ui-v2/02-reservation.png
- docs/design/ui-v2/03-passes.png
- docs/design/ui-v2/04-sound-experience.png
- docs/design/ui-v2/05-history.png
- docs/design/ui-v2/06-seat-3d.png
- docs/design/ui-v2/07-seat-pov.png
- docs/design/ui/01-home.png
- docs/design/ui/02-reservation.png
- docs/design/ui/03-passes.png
- docs/design/ui/04-sound-experience.png
- docs/design/ui/05-history.png
- docs/research/safety-sources.md
- docs/research/survey-baseline-2026-12-23.json

[Verification] The engine runs the package typecheck/lint/test/build scripts itself after you finish. If you cannot run them, say so; do not claim they passed.
```

## 워커 응답
```text
(부분 작업 재개: 워커 재실행 없이 기존 변경분을 검증·기록합니다)
```

## 실제 변경 내역
- `[??]` `src/domain/recommend/index.ts`
- `[??]` `src/domain/recommend/noise.ts`
- `[??]` `src/pages/noise-map/Compare.tsx`
- `[??]` `src/pages/noise-map/SeatMap.tsx`
- `[??]` `src/pages/noise-map/Suggestions.tsx`
- `[??]` `src/pages/noise-map/VisitTime.tsx`
- `[M]` `src/pages/noise-map/index.tsx`
- `[??]` `src/domain/recommend/index.test.ts`
- `[??]` `src/pages/noise-map/noise-map.test.tsx`
- `[??]` `docs/development/README20 - 실측 소음 지도와 좌석 추천.md`
- `[??]` `docs/prompts/PROMPT20 - 실측 소음 지도와 좌석 추천.md`
- `[??]` `src/pages/noise-map/noise-map.css`

```text
src/pages/noise-map/index.tsx | 169 +++++++++++++++++++++++++++++++++++++++++-
 1 file changed, 167 insertions(+), 2 deletions(-)
```

## 검증 결과
- 실행 검증: PASS (워커 종료 코드 0 확인; 관련 로컬 테스트 4건 통과 (npm run typecheck, npm run lint, npm run test, npm run build); origin 연결됨 (커밋·리뷰 후속 진행, 푸시는 별도 승인))
- 사람 데이터·동작 검증: PENDING (확인 전까지 미확정)

## 적용된 프로젝트 지침 (AGENTS.md)
- 파일: `AGENTS.md` (10614 bytes, sha256 `f510a4a27f6455471023833f5340ea9de466a48030914341ce8588844250ef88`)
- 적용 방식: injected
- 우선순위: SOLVER ENGINE 규칙·보안 정책 > AGENTS.md
- 충돌 가능 지시 없음

## Astra·Gemini 검토 결과
- 일괄 최종 리뷰에서 1회 검토

## 이전 시도
### 답변
```text
허용된 범위(`src/domain/recommend`, `src/pages/noise-map`)의 기존 구현을 점검하고 경계 버그, 좁은 화면(320px) 겹침 가능성, 누락된 테스트를 보강했습니다. 셸 명령 실행이 금지된 작업이므로 `tsc`, `eslint`, `vitest`, `build`는 실행하지 않았으며 결과는 **미확인**입니다.

### 바꾼 파일 및 이유
- [noise.ts](src/domain/recommend/noise.ts) — `conditionKey`에서 `conditionNote`의 빈 항목(끝 쉼표 등)을 제거해 같은 조건이 갈라지지 않게 하고, `confirmedLayer`에 빈 `group.records` 및 중복 `id` 방어 코드를 추가.
- [index.ts](src/domain/recommend/index.ts) — `recommendSeats`에서 현재 좌석을 먼저 제외한 뒤 빈자리 유무를 확인해, `free`에 현재 좌석만 남아 있을 때도 `full`을 반환하도록 수정.
- [index.tsx](src/pages/noise-map/index.tsx) — 출처(`실측`/`합성 예시`) 또는 같은 기기 확인 조건이 바뀔 때 이전 이동 안내(`message`)와 오류(`command.error`)를 비워 오래된 상태 문구가 남지 않게 수정.
- [noise-map.css](src/pages/noise-map/noise-map.css) — `×`/`●` 표시가 있는 `.noise-seat`에 상단 여백(`.noise-seat:has(.noise-mark)`)을 추가하고 좁은 화면(≤42rem) 좌석 버튼 좌우 여백을 정리해 320px에서의 겹침 위험을 줄임.
- [index.test.ts](src/domain/recommend/index.test.ts) — 마지막 순위 동점 제외·보류, 환경 메모 순서/빈 쉼표 정규화, 새 기록 재확인 전 제외, 빈 그룹·중복 ID 방어, 현재 좌석만 남은 경우 `full` 반환 테스트 추가.
- [noise-map.test.tsx](src/pages/noise-map/noise-map.test.tsx) — 미측정 회색·합성 예시 층 분리, 같은 기기 확인 전후 추천 및 상세 지표(최근 시각·표본 수·변동성·돌발음), 이동 검토 시 미실행 및 이동 직전 선점(`seat-taken`) 오류·현재 좌석 유지 화면 테스트 신규 작성.

### 검사 결과 및 미확인
- 실행한 검사: 없음(셸 명령 실행 금지 조건).
- 미확인: `npm run typecheck`, `npm run lint`, `npx vitest run src/domain/recommend/index.test.ts src/pages/noise-map/noise-map.test.tsx`, `npm run build` (실행 환경에서 검증 필요).
- PENDING: 320/390/768/1024/1440px 실제 브라우저 레이아웃·명암·키보드·스크린리더 확인 및 실제 DB 동시 이동 직전 선점 검증.
- 통합 요청: 없음.

한 줄 소개: 같은 기기·같은 조건의 실측만 비교해 좌석별 소음 지표와 빈자리 기반 최대 3석 추천·확정 이동을 제공하는 소음 지도 모듈과 화면을 점검·보강했다.
문제: 기기가 다르거나 표본이 부족한 측정값, 합성 예시, 가상 감소 지도가 섞이면 사용자가 좌석을 오인해 예약하거나 이동 직전 선점에 실패할 수 있다.
상황: 예약 전 원하는 시간대의 조용한 빈자리를 찾을 때 | 이용 중 남은 시간 전체가 빈자리로 이동을 검토·확정할 때
근거: `src/domain/recommend/noise.ts`의 조건 키·출처 필터, `src/domain/recommend/index.ts`의 `MIN_RECORDS = 3`·`MIN_GAP_DB = 3` 기준, `src/pages/noise-map/`의 확정 이동 흐름과 `src/pages/noise-map/noise-map.test.tsx` 시나리오.
핵심 시나리오: 소음 지도에서 실측과 합성 예시를 전환해 확인 → 내 기록의 같은 기기·조건을 체크해 비교 확정 → 최근 시각·표본 수·변동성·돌발음과 최대 3석 추천 확인 → 이동 검토 후 확정 클릭 시 저장소가 선점 여부를 최종 판단(실패 시 기존 좌석 유지).
만든 기능: 환경 메모 정규화 및 빈 그룹·중복 ID 방어 | 현재 좌석만 남은 경우 `full` 판정 | 출처·조건 전환 시 이전 이동 안내/오류 초기화 | 좌석 모서리 표시(`×`/`●`) 겹침 완화 CSS | 동점·정규화·재확인·선점 단위/화면 테스트 추가.
제외: 연구 화면의 가상 감소 지도 통합 | 자동 좌석 이동 | 기기 식별자 수집 | 셸 명령 기반 테스트·빌드 실행.
화면 흐름: 소음 지도(`/noise-map`) → 같은 기기 실측 고르기(확인) → 예약 화면(`/booking?seatId=...`) 또는 이동 검토 → 이동 확정.
데이터 구조: `SeatNoise`: `seatId`, `latestAt`, `recorded`, `count`, `sampleCount`, `averageDbfs`, `maxStdDevDb`, `eventsPerMinute`, `band` | `NoiseLayer`: `measured(latest/confirmed)` 또는 `synthetic(example)` | `Recommendation`: `full`/`unconfirmed`/`insufficient`/`unclear`/`ready`.
기술 선택: `conditionNote`를 쉼표 분리·정규화·정렬해 같은 조건 키를 만들고, `confirmedLayer`에서 소유자·출처·조건·ID 중복을 다시 검증해 섞임을 막았다.
고르지 않은 안: 미측정 좌석에 인접 좌석 값을 보간·복사하는 방식은 근거 없는 측정값을 만들므로 쓰지 않았고, 연구 화면 시뮬레이션 지도는 실측 추천에 섞지 않았다.
파일 설명: `src/domain/recommend/noise.ts` = 실측 검증·조건별 묶기·에너지 가중 요약 | `src/domain/recommend/index.ts` = 빈자리 계산 및 보수적 좌석 추천 | `src/domain/recommend/index.test.ts` = 추천·분리·경계 조건 단위 테스트 | `src/pages/noise-map/index.tsx` = 소음 지도 화면 상태·이동 확정 연결 | `src/pages/noise-map/noise-map.css` = 반응형 지도 및 상태 표시 스타일 | `src/pages/noise-map/noise-map.test.tsx` = 회색 미측정·합성 분리·이동 직전 선점 화면 테스트.
한계: 셸 명령 금지로 타입 검사·린트·테스트·빌드 결과가 미확인이다 | 실제 기기 마이크 특성과 DB 동시 선점은 실제 환경 확인이 필요하다.
다음 할 일: `tsc`, `eslint`, `vitest`로 변경 범위 테스트 실행 | 320~1440px 실제 브라우저에서 `×`/`●` 표시와 좌석 추천 문구 겹침 여부 확인.
변경 이유: 조건 비교·빈자리 판정·오류 초기화의 경계 버그를 막고 좁은 화면의 좌석 표시 겹침과 이동 직전 선점 검증 공백을 해소하기 위해 수정했다.
```

### 검증
- 실행 검증: FAIL (로컬 테스트 실패 (종료 코드 2: npm run typecheck); 로컬 테스트 실패로 AI 리뷰·푸시 생략)
- 사람 데이터·동작 검증: PENDING (확인 전까지 미확정)

### 답변
```text
### 수정 내용
- **변경 파일**: [index.test.ts](file://~/QuietDesk/src/domain/recommend/index.test.ts#L120-L130)
- **이유**: `verified(...records: MeasurementSummary[][])` 호출부(`tied`, `allTied`)에 불필요한 전개 연산자(`...`)가 붙어 `MeasurementSummary[]` 대신 `MeasurementSummary`가 전달되며 발생한 `TS2345` 오류 2건(121행, 127행)을 제거했다.
- **실행한 검사**: 없음 (셸 명령 미실행). `npm run typecheck`, lint, test, build 결과는 **미확인**이며 엔진 검증으로 확인이 필요하다.
- **실패·미확인 / 참고 사항**:
  - `src/domain/recommend/index.test.ts` 외 다른 파일은 수정하지 않았다.
  - 수정한 동점 테스트(`tied`, `allTied`)는 좌석이 7개라 중앙값(`candidates[Math.floor(7 / 2)]`, 즉 `candidates[3]`)이 `-54`가 된다. 그래서 동점 후보(`A02`, `A03`, `A04`)가 `MIN_GAP_DB`(3 dB) 조건에 걸리지 않아 `picks.pop()` 분기([index.ts](file://~/QuietDesk/src/domain/recommend/index.ts#L55-L56))를 실제로 검증하지는 못할 수 있다. 요청 범위를 벗어나 테스트 데이터는 변경하지 않았다.
  - 기존 미해결 항목(`native/fft/fft.test.ts`의 `child_process` 사용)은 이번 수정 범위 밖이라 손대지 않았다.
- **통합 요청**: 없음 (동점 제외 분기를 확실히 검증하려면 추후 테스트 좌석 수 조정 검토 권장).

한 줄 소개: 실측 소음 추천 테스트에서 `verified` 인자 전개 실수로 발생한 타입 오류 2건을 수정했다.
문제: `src/domain/recommend/index.test.ts`의 `verified` 호출부에 `...`가 붙어 `MeasurementSummary`가 전달되면서 `npm run typecheck`가 종료 코드 2로 실패했다.
근거: `tsc --noEmit` 오류 `index.test.ts(121,5)`, `index.test.ts(127,5)` `TS2345` 및 `function verified(...records: MeasurementSummary[][])` 시그니처.
파일 설명: src/domain/recommend/index.test.ts = `tied`와 `allTied` 테스트에서 `samples(...)` 배열을 그대로 전달하도록 수정.
한계: 이 환경에서 typecheck·test·lint·build를 실행하지 않아 결과는 미확인이다. 동점 테스트의 7개 좌석 구성은 중앙값이 `-54`라 3위 동점 제외(`picks.pop()`) 분기를 직접 검증하지 못한다.
다음 할 일: 엔진의 `npm run typecheck`, 단위 테스트, lint, build 통과 여부를 확인하고, 필요 시 동점 테스트 좌석 수(기준값)를 보완한다.

변경 이유: `verified` 헬퍼 호출부의 불필요한 배열 전개로 발생한 타입 체크 실패(`TS2345`)를 해결했다.
```

### 검증
- 실행 검증: FAIL (로컬 테스트 실패 (종료 코드 1: npm run test); 로컬 테스트 실패로 AI 리뷰·푸시 생략)
- 사람 데이터·동작 검증: PENDING (확인 전까지 미확정)

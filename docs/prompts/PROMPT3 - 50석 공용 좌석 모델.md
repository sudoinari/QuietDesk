# PROMPT3 - 50석 공용 좌석 모델 — 프롬프트·실행 상세 로그 (2026-12-28 09:15:09)

## 원본 지시
```text
[대회 3/24] 50석 공용 좌석 모델
2D, 3D, 1인칭, 예약, 소음 계산이 함께 쓰는 좌석과 공간 데이터를 만든다. 단위는 미터다. - 좌석마다 ID, 종류, x, z, 바라보는 방향, 책상 크기, 앉은 눈높이, 귀 위치, 책상 위 스피커 위치, 카메라 기준점과 시야 한계를 정의한다. - 배치: 북동쪽에 창가석, 가운데에 책상을 맞댄 일반석 세 줄, 서쪽에 북향 집중석 부스 네 줄, 동쪽에 긴 공용 책상 양쪽의 오픈 라이브러리. 남쪽 띠는 입구 홀(키오스크, 게이트, 사물함), 화장실, 창고, 휴게 라운지(커피머신, 정수기, 냉장고, 싱크, 분리수거, 테이블)로 나눈다. 벽, 문, 비상구, 통로도 데이터로 둔다. - 좌석 폭은 일반석과 집중석 1.2m, 창가석 1.1m, 오픈 라이브러리 0.9m를 기준으로 한다. 검증: ID 50개가 고유하고 종류별 수가 18, 16, 10, 6이다. 가구와 벽이 겹치지 않는다. 입구에서 모든 좌석과 비상구까지 폭 0.8m 이상의 길이 있다. 카메라가 벽과 책상 안에 있지 않다. 예약할 수 없는 시설은 좌석 목록에 없다.
```

## 라우팅 결정 및 사유
- 모드: `auto`
- 담당 워커: `opus`
- 모델: `claude-opus-5-6`
- 추론 강도: `high`
- 작업 복잡도: `complex`
- 라우팅 사유: 배치에서 지정한 모델: opus

## 실제 워커 프롬프트
```text
50석 공용 좌석 모델
2D, 3D, 1인칭, 예약, 소음 계산이 함께 쓰는 좌석과 공간 데이터를 만든다. 단위는 미터다. - 좌석마다 ID, 종류, x, z, 바라보는 방향, 책상 크기, 앉은 눈높이, 귀 위치, 책상 위 스피커 위치, 카메라 기준점과 시야 한계를 정의한다. - 배치: 북동쪽에 창가석, 가운데에 책상을 맞댄 일반석 세 줄, 서쪽에 북향 집중석 부스 네 줄, 동쪽에 긴 공용 책상 양쪽의 오픈 라이브러리. 남쪽 띠는 입구 홀(키오스크, 게이트, 사물함), 화장실, 창고, 휴게 라운지(커피머신, 정수기, 냉장고, 싱크, 분리수거, 테이블)로 나눈다. 벽, 문, 비상구, 통로도 데이터로 둔다. - 좌석 폭은 일반석과 집중석 1.2m, 창가석 1.1m, 오픈 라이브러리 0.9m를 기준으로 한다. 검증: ID 50개가 고유하고 종류별 수가 18, 16, 10, 6이다. 가구와 벽이 겹치지 않는다. 입구에서 모든 좌석과 비상구까지 폭 0.8m 이상의 길이 있다. 카메라가 벽과 책상 안에 있지 않다. 예약할 수 없는 시설은 좌석 목록에 없다.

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
Recent:
- [FAIL] [대회 1/24] 프로젝트 골격과 공용 계약 React, TypeScript strict, Vite, Tailwind 앱을 만든다. 이후 작업이 서로 다른 폴더에서 동시에 진행되므로 이 작업이 공용 파일을 모두 확정 (opus/claude-opus-5-6/high)
- [PASS] [대회 1/24] 프로젝트 골격과 공용 계약 React, TypeScript strict, Vite, Tailwind 앱을 만든다. 이후 작업이 서로 다른 폴더에서 동시에 진행되므로 이 작업이 공용 파일을 모두 확정 (opus/claude-opus-5-6/high)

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

[Verification] The engine runs the package typecheck/lint/test/build scripts itself after you finish. If you cannot run them, say so; do not claim they passed.

[Checks] The only command you may run is `python3 ~/solver-engine/system/router/check.py typecheck|lint|test|build|e2e` or `python3 ~/solver-engine/system/router/check.py shot /route [/route ...]`, from the project folder, one command per call. It runs without network. `shot` builds the app and saves screenshots at 320, 390, 768, 1024 and 1440px under test-results/shots/; open them with the Read tool to check the screen. If it refuses or fails to start, say the check was not run.
```

## 워커 응답
```text
50석과 공간 데이터를 `src/domain/seats/`에 만들었고, 지시서의 검증 항목이 모두 테스트를 통과했습니다. 단위는 미터이고 모든 치수는 예시 값입니다.

**바꾼 파일** (모두 새 파일)
- `geometry.ts`: 좌표 타입과 겹침·거리 계산
- `layout.ts`: 50석, 책상 상판, 칸막이
- `room.ts`: 벽, 문, 비상구, 시설, 사물함 12칸, 통로, 서서 보는 시점
- `index.ts`: 다른 폴더가 가져다 쓰는 입구
- `index.test.ts`: 검증 테스트 19개

**검사 결과**

| 검사 | 기댓값 | 결과 |
|---|---|---|
| 좌석 번호와 종류별 수 | 고유 번호 50개, 18·16·10·6석 | 통과 |
| 가구와 벽의 겹침 | 0건 | 통과 |
| 입구에서 50석, 비상구 2곳, 모든 문까지 | 폭 0.8m 길이 있음 | 통과 |
| 게이트를 막았을 때 | 어떤 좌석에도 닿지 못함 | 통과 |
| 카메라 | 벽과 책상 밖, 눈높이 물체와 0.3m 이상 | 통과 |
| 시설 ID | 좌석 번호와 겹치지 않음 | 통과 |
| `typecheck`, `lint` | 오류 없음 | 통과 |
| `test` 전체 | 모두 통과 | 90개 통과 |

- **실행하지 않은 검사:** build, e2e, shot은 돌리지 않았습니다. 이 단계에는 화면이 없습니다.
- **PENDING:** 배치가 자연스러운지는 2D와 3D 화면이 나온 뒤 사람이 봐야 합니다.

**해석한 부분**
- 18.0 × 11.2m는 벽 안쪽 치수로 보았고, 두께 0.2m인 바깥벽은 그 밖에 둡니다.
- 일반석 세 줄은 남북으로 놓았습니다. 동서로 놓으면 남쪽 띠를 뺀 깊이 8m에 0.8m 통로가 들어가지 않습니다.

**통합 요청:** 없습니다. 다음 단계는 `@/domain/seats`에서 가져오면 됩니다. `yaw`는 Three.js의 `rotation.y`와 같은 값입니다.

한 줄 소개: 2D 지도, 3D 공간, 1인칭 카메라, 예약, 소음 계산이 함께 쓸 50석 좌석과 공간 데이터를 만들었다.
문제: 화면마다 좌석 좌표를 따로 적으면 지도에서 고른 자리와 3D나 소음 계산의 자리가 서로 달라진다.
상황: 2D 지도에서 고른 F07을 3D에서 같은 자리의 눈높이로 보여줘야 한다 | 소음 계산이 A01의 귀 위치와 책상 위 스피커 위치를 알아야 한다
근거: `QuietDesk-Batch-Final.md` 3단계 지시와 `AGENTS.md`의 공간 18.0m × 11.2m, 50석 구성을 따랐다. 테스트 19개로 배치를 확인했다.
핵심 시나리오: 다른 화면이 `seatLayout('F07')`을 부른다 → 의자, 책상, 눈, 귀, 스피커, 카메라 좌표를 한 번에 받는다 → 지도와 3D와 소음 계산이 같은 자리를 가리킨다
만든 기능: 50석 배치 | 공용 책상 상판과 칸막이 | 벽, 문, 비상구 2곳, 창 | 키오스크, 게이트, 사물함 12칸, 라운지 설비 | 통로와 구역 이름 | 입구와 라운지에서 서서 보는 시점 | 폭 0.8m 길 찾기 테스트
제외: 2D 지도 화면 | 3D 모델 | 예약 상태 연결 | 소음 계산
데이터 구조: SeatLayout: id, zone, x, z, facing, yaw, seatWidth, chair, desk, eyeHeight, ears, speaker, camera | Worktop: id, zone, seatIds, area, height | SeatPanel: id, zone, kind, box | Wall: id, material, box | Opening: id, kind, name, box | Facility: id, kind, name, box, facing | Aisle: id, name, direction, area | LockerBox: number, box
기술 선택: 좌석 번호와 줄 간격으로 좌표를 계산해 50석을 손으로 적을 때 생기는 실수를 줄였다. 축은 Three.js와 같게 맞춰 3D에서 좌표를 바꾸지 않는다. 길 찾기는 지름 0.8m 원을 5cm 간격으로 옮겨 보는 너비 우선 탐색을 썼다.
고르지 않은 안: 일반석 줄을 동서로 놓는 방법은 남쪽 띠를 뺀 깊이 8m에 0.8m 통로가 들어가지 않아 고르지 않았다 | 좌석 50개의 좌표를 표로 직접 적는 방법은 간격을 바꿀 때 모두 고쳐야 해서 고르지 않았다
파일 설명: src/domain/seats/geometry.ts = 좌표 타입과 겹침, 거리 계산을 한다 | src/domain/seats/layout.ts = 50석의 자리, 책상, 칸막이, 카메라를 만든다 | src/domain/seats/room.ts = 벽, 문, 시설, 사물함, 통로를 정한다 | src/domain/seats/index.ts = 다른 폴더가 가져다 쓰는 입구다 | src/domain/seats/index.test.ts = 좌석 수, 겹침, 통로, 시점을 검사한다
한계: 모든 치수는 가상 공간의 예시 값이며 실제 매장을 잰 값이 아니다 | 문이 열리는 공간은 계산하지 않았다 | 화면으로 본 배치의 자연스러움은 아직 확인하지 않았다
다음 할 일: 2D 예약 지도와 3D 공간이 이 데이터를 읽게 한다 | 3D 화면에서 앉은 시야와 칸막이 높이를 사람이 확인한다
변경 이유: 지도, 3D, 예약, 소음 계산이 서로 다른 좌석 위치를 쓰지 않도록 하나의 기준 데이터가 필요했다.
```

## 실제 변경 내역
- `[??]` `src/domain/seats/geometry.ts`
- `[??]` `src/domain/seats/index.ts`
- `[??]` `src/domain/seats/layout.ts`
- `[??]` `src/domain/seats/room.ts`
- `[??]` `src/domain/seats/index.test.ts`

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

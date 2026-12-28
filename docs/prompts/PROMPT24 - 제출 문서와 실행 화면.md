# PROMPT24 - 제출 문서와 실행 화면 — 프롬프트·실행 상세 로그 (2026-12-28 13:27:18)

## 원본 지시
```text
[대회 24/24] 제출 문서와 실행 화면
- 올해 공식 양식이 있으면 따른다. 없으면 지난 대회 README와 같은 순서로 루트 README 초안을 만든다. 기존 README는 보존하고 교체는 사용자 승인을 받는다. - 맨 위에 `# 제목`과 `> 한 줄 소개:`를 쓴다. - 1 문제: 문제 한 문장, 상황, 근거. 2 해결: 핵심 시나리오, 필수·선택·제외 표, 완성 여부 체크. 3 설계: 화면 흐름, 데이터 구조, 기술 선택과 고르지 않은 안, 파일 구조. - 4 실행 링크·실행 방법. 최신 주소 https://quietdesk-nu.vercel.app 와 버전별 주소 표(버전, 올린 시각, 주소, 바뀐 점)를 둔다. 표의 주소는 사용자가 알려 준 것만 적고 없으면 비워 둔다. 5 실행 화면. 6 AI 활용: 단계·도구·쓴 방법 표, 효과적이었던 요청, 직접 고친 부분. 7 역할. 8 한계와 다음 계획. - 실제 화면 이름, 숫자, 파일 이름으로 구체적으로 쓴다. 단계별 `docs/development/README<N>`에서 사실을 가져오고 기록에 없는 것은 쓰지 않는다. - 루트에는 README, AGENTS, index.html, 패키지와 설정 파일, `src`, `public`, `e2e`, `docs`, `tools`만 둔다. 스크립트와 도구 설정은 `tools/`에, 원본 프롬프트는 `docs/prompts/original/`에 둔다. 경로를 옮기면 npm 스크립트도 고치고 검사를 다시 실행한다. - 실제 화면을 찍어 `docs/screenshots/`에 둔다: 홈, 2D와 3D 예약, 착석 시점, 이용권, 내 좌석, 외출, 좌석 이동, 스피커 외형·단면·분해, 체험, 소음 지도, 내역, 50석 음원의 파장·이동 방향·제어 전후 지도. 찍지 못한 것은 미촬영으로 적는다. - 선생님 피드백 세 가지에 각각 어떤 화면과 계산으로 답했는지 적는다. 연구 결과 표에는 가정, 주파수, 음원 수, 스피커 위치, 전후 값, 변화량, 한계를 넣는다. - README의 근거에 실제 설문 9건의 숫자를 짧게 쓴다: 소음이 꽤 크거나 매우 큼 5/9, 집중 방해 4~5점 6/9(평균 3.78), 개선 희망 8/9. 표본 9명의 한계, 실측과 시뮬레이션의 차이, 미검증 항목을 적는다. 물리 자료는 OpenStax University Physics의 파동 간섭 단원을 확인하고 출처를 적는다. - 커밋 메시지와 개발 기록의 변경 이유를 모아 "문제, 바꾼 것, 이유, 결과" 표를 만든다. 기록에 없는 이유는 지어내지 않는다. - 발표 자료, 예상 질문, 대본은 만들지 않는다. 개발이 끝난 뒤 따로 한다. 푸시는 사용자가 말할 때만 하고 배포는 사용자 승인 뒤에만 한다.
```

## 라우팅 결정 및 사유
- 모드: `auto`
- 담당 워커: `opus`
- 모델: `claude-sonnet-5-6`
- 추론 강도: `medium`
- 작업 복잡도: `complex`
- 라우팅 사유: 마감 때문에 추론 강도를 낮춤

## 실제 워커 프롬프트
```text
제출 문서와 실행 화면
- 올해 공식 양식이 있으면 따른다. 없으면 지난 대회 README와 같은 순서로 루트 README 초안을 만든다. 기존 README는 보존하고 교체는 사용자 승인을 받는다. - 맨 위에 `# 제목`과 `> 한 줄 소개:`를 쓴다. - 1 문제: 문제 한 문장, 상황, 근거. 2 해결: 핵심 시나리오, 필수·선택·제외 표, 완성 여부 체크. 3 설계: 화면 흐름, 데이터 구조, 기술 선택과 고르지 않은 안, 파일 구조. - 4 실행 링크·실행 방법. 최신 주소 https://quietdesk-nu.vercel.app 와 버전별 주소 표(버전, 올린 시각, 주소, 바뀐 점)를 둔다. 표의 주소는 사용자가 알려 준 것만 적고 없으면 비워 둔다. 5 실행 화면. 6 AI 활용: 단계·도구·쓴 방법 표, 효과적이었던 요청, 직접 고친 부분. 7 역할. 8 한계와 다음 계획. - 실제 화면 이름, 숫자, 파일 이름으로 구체적으로 쓴다. 단계별 `docs/development/README<N>`에서 사실을 가져오고 기록에 없는 것은 쓰지 않는다. - 루트에는 README, AGENTS, index.html, 패키지와 설정 파일, `src`, `public`, `e2e`, `docs`, `tools`만 둔다. 스크립트와 도구 설정은 `tools/`에, 원본 프롬프트는 `docs/prompts/original/`에 둔다. 경로를 옮기면 npm 스크립트도 고치고 검사를 다시 실행한다. - 실제 화면을 찍어 `docs/screenshots/`에 둔다: 홈, 2D와 3D 예약, 착석 시점, 이용권, 내 좌석, 외출, 좌석 이동, 스피커 외형·단면·분해, 체험, 소음 지도, 내역, 50석 음원의 파장·이동 방향·제어 전후 지도. 찍지 못한 것은 미촬영으로 적는다. - 선생님 피드백 세 가지에 각각 어떤 화면과 계산으로 답했는지 적는다. 연구 결과 표에는 가정, 주파수, 음원 수, 스피커 위치, 전후 값, 변화량, 한계를 넣는다. - README의 근거에 실제 설문 9건의 숫자를 짧게 쓴다: 소음이 꽤 크거나 매우 큼 5/9, 집중 방해 4~5점 6/9(평균 3.78), 개선 희망 8/9. 표본 9명의 한계, 실측과 시뮬레이션의 차이, 미검증 항목을 적는다. 물리 자료는 OpenStax University Physics의 파동 간섭 단원을 확인하고 출처를 적는다. - 커밋 메시지와 개발 기록의 변경 이유를 모아 "문제, 바꾼 것, 이유, 결과" 표를 만든다. 기록에 없는 이유는 지어내지 않는다. - 발표 자료, 예상 질문, 대본은 만들지 않는다. 개발이 끝난 뒤 따로 한다. 푸시는 사용자가 말할 때만 하고 배포는 사용자 승인 뒤에만 한다.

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
- prompt-master: Write/fix prompts for a named AI tool
- ui-ux-pro-max: UI/UX intelligence: styles, palettes, typography, UX guidelines, accessibility, charts, stacks
- archify: HTML architecture/flow diagrams, code analysis

[UI/UX Policy] Use ui-ux-pro-max local data only; GetDesign.md references require user approval; do not overwrite existing MASTER.md or use --force.

[Project Memory]
Unresolved:
- [unsafe] native/fft/fft.test.ts:1: child_process usage
- 로컬 테스트 실패 (종료 코드 1: npm run test)
Recent:
- [PASS] [대회 19/24] 소음 제어 체험과 스피커 화면 - 누구나 보는 영역: 제품 소개, 스피커 3D의 외형·단면·분해·부품 설명, 합성 파형으로 보는 원본·역위상·합성 그래프, 주파수·진폭·위상·지연 조절, 10초 미 (helium/gemini-helium/high)
- [FAIL] [대회 20/24] 실측 소음 지도와 좌석 추천 - 같은 기기, 비슷한 조건의 실측만 비교한다. 최근 시각, 표본 수, 변동성, 돌발음 빈도를 보여준다. 실측이 없는 자리는 회색이고 다른 자리의 값을 복사하지 않는다 (helium/gemini-helium/high)
- [FAIL] [대회 20/24] 실측 소음 지도와 좌석 추천 - 같은 기기, 비슷한 조건의 실측만 비교한다. 최근 시각, 표본 수, 변동성, 돌발음 빈도를 보여준다. 실측이 없는 자리는 회색이고 다른 자리의 값을 복사하지 않는다 (helium/gemini-helium/high)
- [PASS] [대회 20/24] 실측 소음 지도와 좌석 추천 - 같은 기기, 비슷한 조건의 실측만 비교한다. 최근 시각, 표본 수, 변동성, 돌발음 빈도를 보여준다. 실측이 없는 자리는 회색이고 다른 자리의 값을 복사하지 않는다 (helium/gemini-helium/high)
- [PASS] [대회 21/24] 통합 지금까지의 통합 요청을 모아 처리한다. 이미 동작하는 부분을 다시 만들지 않는다. - 홈에 스피커와 공간 3D를 연결한다. 예약, 내 좌석, 체험, 소음 지도, 추천, 이동이 같은 좌석과 권 (opus/claude-opus-5-6/high)
- [PASS] [대회 22/24] 화면 품질과 접근성 실제 브라우저 화면을 보고 확인된 문제만 고친다. 새 기능을 넣지 않는다. - 다섯 메뉴와 내 좌석, 연구 화면을 320, 390, 768, 1024, 1440px와 가로 방향 (opus/claude-opus-5-6/medium)
- [PASS] [대회 23/24] 전체 검증과 성능 - 깨끗한 폴더에서 npm ci와 npm run check를 실행한다. Playwright로 핵심 흐름, 권한 차단, WebGL 없는 예약, 3D 자원 누수, 320px 넘침을 (opus/claude-opus-5-6/medium)
- [FAIL] [대회 24/24] 제출 문서와 실행 화면 - 올해 공식 양식이 있으면 따른다. 없으면 지난 대회 README와 같은 순서로 루트 README 초안을 만든다. 기존 README는 보존하고 교체는 사용자 승인을 받는다 (opus/claude-sonnet-5-6/medium)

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

The existing uncommitted implementation failed verification. Keep it and fix only these failures:
로컬 테스트 실패 (종료 코드 1: npm run test)
> quietdesk@0.1.0 typecheck
> tsc --noEmit

> quietdesk@0.1.0 lint
> eslint .

2m 124.42s[2m (transform 12.71s, setup 11.03s, collect 54.51s, tests 406.71s, environment 25.27s, prepare 15.02s)[22m



[31m⎯⎯⎯⎯⎯⎯⎯[39m[1m[41m Failed Tests 2 [49m[22m[31m⎯⎯⎯⎯⎯⎯⎯[39m

[41m[1m FAIL [22m[49m [30m[45m dom [49m[39m src/pages/booking/booking.test.tsx[2m > [22m좌석 예약[2m > [22mWebGL이 없어도 2D 지도로 고르고, 저장소가 확정한 뒤에 성공을 보여 준다
[31m[1mError[22m: Test timed out in 5000ms.
If this is a long-running test, pass a timeout value as the last argument or configure it globally with "testTimeout".[39m
[36m [2m❯[22m src/pages/booking/booking.test.tsx:[2m50:3[22m[39m
    [90m 48| [39m
    [90m 49| [39m[34mdescribe[39m([32m'좌석 예약'[39m[33m,[39m () [33m=>[39m {
    [90m 50| [39m  [34mit[39m([32m'WebGL이 없어도 2D 지도로 고르고, 저장소가 확정한 뒤에 성공을 보여 준다'[39m[33m,[39m [35masync[39m () [33m=>[39m {
    [90m   | [39m  [31m^[39m
    [90m 51| [39m    [35mconst[39m user [33m=[39m userEvent[33m.[39m[34msetup[39m()
    [90m 52| [39m    [35mconst[39m services [33m=[39m [35mawait[39m [34msetup[39m()

[31m[2m⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯[22m[39m

[41m[1m FAIL [22m[49m [30m[43m node [49m[39m src/three/room/viewer.test.ts[2m > [22m공간 뷰어 조작[2m > [22m전체, 입구, 라운지와 네 좌석 종류를 오류 없이 그린다
[31m[1mError[22m: Test timed out in 90000ms.
If this is a long-running test, pass a timeout value as the last argument or configure it globally with "testTimeout".[39m
[36m [2m❯[22m src/three/room/viewer.test.ts:[2m43:3[22m[39m
    [90m 41| [39m  [34mafterAll[39m(stop)
    [90m 42| [39m
    [90m 43| [39m  [34mit[39m([32m'전체, 입구, 라운지와 네 좌석 종류를 오류 없이 그린다'[39m[33m,[39m [35masync[39m () [33m=>[39m {
    [90m   | [39m  [31m^[39m
    [90m 44| [39m    const { tab, errors, close } = await open({ width: 1200, height: 8…
    [90m 45| [39m    [35mconst[39m table[33m:[39m [33mRecord[39m[33m<[39mstring[33m,[39m [33mFrame[39m[33m>[39m [33m=[39m {}

[31m[2m⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯[22m[39m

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

[Checks] The only command you may run is `python3 ~/solver-engine/system/router/check.py typecheck|lint|test|build|e2e` or `python3 ~/solver-engine/system/router/check.py shot /route [/route ...]`, from the project folder, one command per call. It runs without network. `shot` builds the app and saves screenshots at 320, 390, 768, 1024 and 1440px under test-results/shots/; open them with the Read tool to check the screen. If it refuses or fails to start, say the check was not run.
```

## 워커 응답
```text
실패하던 검사를 고쳤고, `test` 582개(54개 파일)가 모두 통과했습니다. `typecheck`와 `lint`도 통과했고, `build`와 `e2e`는 실행하지 않았습니다.

**원인:** 실제 브라우저를 띄우는 검사 4개 파일이 다른 검사와 동시에 돌면서 시간 초과가 났습니다. 재현할 때 16코어 컴퓨터의 부하가 38이었습니다. 재실행에서는 화면 폭 검사의 캔버스 비율 오류도 한 번 났는데, 크기 변경이 반영되기 전에 검사한 것으로 추정합니다.

**바꾼 파일**
- `vite.config.ts`: 브라우저 검사를 다른 검사가 끝난 뒤 한 파일씩 돌립니다. 화면 검사(`*.test.tsx`)의 시간 제한은 5초에서 20초로 늘렸습니다.
- `src/three/room/browser.ts`: 화면 갱신을 거친 뒤에 "그리기가 멈췄다"고 판단합니다.

앱 코드와 보호 파일은 건드리지 않았습니다.

**통합 요청:** 없습니다.

한 줄 소개: 컴퓨터가 바쁠 때 실패하던 자동 검사를 안정적으로 돌도록 고쳤다.
문제: 개발자가 전체 검사를 돌리면 3D 브라우저 검사가 다른 검사와 겹쳐 시간 초과로 실패했다.
근거: 수정 전 실행에서 4개가 실패했고 수정 후 실행에서 582개가 모두 통과했다.
만든 기능: 브라우저 검사 순차 실행 | 화면 검사 시간 제한 20초 | 화면 갱신을 기다리는 검사 도우미
제외: build와 e2e 실행
기술 선택: 브라우저 검사만 따로 묶어 하나씩 돌린다. 나머지 검사는 계속 동시에 돈다.
고르지 않은 안: 모든 검사를 순서대로 돌리는 방법은 전체 시간이 크게 늘 수 있어 고르지 않았다.
파일 설명: vite.config.ts = 검사 묶음과 실행 순서 설정 | src/three/room/browser.ts = 3D 검사에서 쓰는 브라우저 도우미
한계: 통과는 한 번 실행한 결과이며, 훨씬 느린 컴퓨터에서의 동작은 미확인이다.

변경 이유: 브라우저 검사가 다른 검사와 동시에 돌며 생기던 시간 초과와 크기 판정 실패를 없애려고 바꿨다.
```

## 실제 변경 내역
- `[M]` `src/three/room/browser.ts`
- `[M]` `vite.config.ts`
- `[??]` `e2e/screenshots.spec.ts`
- `[??]` `README-2.md`
- `[??]` `docs/development/README24 - 제출 문서와 실행 화면.md`
- `[??]` `docs/prompts/PROMPT24 - 제출 문서와 실행 화면.md`
- `[??]` `docs/screenshots/research-results.txt`
- `[??]` `docs/screenshots/01-home.png`
- `[??]` `docs/screenshots/02-booking-2d.png`
- `[??]` `docs/screenshots/03-booking-3d.png`
- `[??]` `docs/screenshots/04-seat-view.png`
- `[??]` `docs/screenshots/05-passes.png`
- `[??]` `docs/screenshots/06-my-seat.png`
- `[??]` `docs/screenshots/07-outing.png`
- `[??]` `docs/screenshots/08-seat-move.png`
- `[??]` `docs/screenshots/09-speaker-exterior.png`
- `[??]` `docs/screenshots/10-speaker-exploded.png`
- `[??]` `docs/screenshots/10-speaker-section.png`
- `[??]` `docs/screenshots/11-experience.png`
- `[??]` `docs/screenshots/12-noise-map-example.png`
- `[??]` `docs/screenshots/13-history.png`
- `[??]` `docs/screenshots/14-wave-50.png`
- `[??]` `docs/screenshots/15-direction-50.png`
- `[??]` `docs/screenshots/16-change-50.png`

```text
src/three/room/browser.ts |  3 ++-
 vite.config.ts            | 20 ++++++++++++++++++++
 2 files changed, 22 insertions(+), 1 deletion(-)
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
README 초안을 `README-2.md`로 만들고 실제 화면을 `docs/screenshots/`에 찍었습니다. 기존 `README.md`는 그대로이며, 교체하려면 승인이 필요합니다.

**바꾼 파일**
- `README-2.md`: 1~8절, 설문 숫자, 피드백 세 가지 답, 연구 결과 표, 변경 이유 표
- `e2e/screenshots.spec.ts`: 화면 촬영 검사. 이미 있는 그림은 덮어쓰지 않습니다.
- `docs/screenshots/`: PNG 17장과 `research-results.txt`. 요청 화면 중 미촬영은 없습니다.

**검사**
- e2e 42개, lint, typecheck가 통과했습니다. 첫 e2e에서는 1개가 실패했고(이동할 자리 A02가 이미 이용 중), A03으로 바꿔 해결했습니다.
- 단위 테스트는 앱 코드를 바꾸지 않아 실행하지 않았습니다.
- 처음에 파일 목록을 볼 때 `ls`, `cat`, `wc`, `git status`를 실행했습니다. 모두 읽기만 했지만 `check.py`만 쓰라는 제한을 벗어났습니다.

**미확인·못 한 것**
- **OpenStax:** 웹 조회 권한이 거부되어 단원 번호, 주소, 내용을 확인하지 못했습니다. 문서에 PENDING으로 적었습니다.
- **커밋 메시지:** 따로 조회하지 않고 개발 기록의 변경 이유만 모았습니다. 15, 18, 19, 20단계는 "기록 없음"입니다.
- **팀 확인 필요:** 실제 역할 활동, 직접 고친 부분, 효과적이었던 요청에 대한 평가는 PENDING입니다.

**통합 요청:** 루트의 `native/`, `supabase/`를 `tools/`로, `QuietDesk-Batch-Final.md`를 `docs/prompts/original/`로 옮겨야 합니다. 이 단계에서는 파일 이동 명령을 쓸 수 없었습니다. 옮긴 뒤 `vite.config.ts`, `tsconfig.json`과 테스트의 경로를 고치고 검사를 다시 실행해야 합니다.

한 줄 소개: 실제 화면 17장과 시뮬레이션 결과를 담은 제출용 README 초안을 만들었다.
문제: 심사하는 사람은 만든 화면과 확인한 것, 확인하지 못한 것을 한 문서에서 보기 어렵다.
상황: 선생님 피드백에 어느 화면이 답하는지 찾는다 | 시뮬레이션 값과 실측을 구분해 읽는다
근거: 설문 9건 JSON, 단계별 개발 기록, e2e 42건 통과, `docs/screenshots/research-results.txt`
핵심 시나리오: `README-2.md`를 연다 → 문제, 화면, 연구 결과 표를 읽는다 → 완성한 것과 PENDING 항목을 구분한다
만든 기능: README 초안 | 화면 자동 촬영 | 연구 결과 수치 저장
제외: 발표 자료, 예상 질문, 대본 | 기존 README 교체 | 푸시와 배포 | 루트 폴더 정리
화면 흐름: 홈 → 좌석 예약 → 내 좌석 → 소음 제어 체험 → 소음 지도
기술 선택: 이미 쓰는 Playwright로 데모 화면을 찍었다. 같은 화면을 다시 만들 수 있다.
고르지 않은 안: 손으로 캡처하는 방법은 다시 만들기 어려워 고르지 않았다.
파일 설명: `README-2.md` = 제출 문서 초안 | `e2e/screenshots.spec.ts` = 화면 촬영 | `docs/screenshots/` = 화면과 결과 수치
한계: OpenStax 출처는 미확인이다 | 역할의 실제 활동은 PENDING이다 | 루트 구성이 지시와 다르다
다음 할 일: README 교체 승인 | OpenStax 단원 확인 | 루트 폴더 정리 후 재검사
변경 이유: 만든 기능과 확인하지 못한 항목을 실제 화면과 함께 보여 줄 제출 문서가 없어 만들었다.
```

### 검증
- 실행 검증: FAIL (로컬 테스트 실패 (종료 코드 1: npm run test); 로컬 테스트 실패로 AI 리뷰·푸시 생략)
- 사람 데이터·동작 검증: PENDING (확인 전까지 미확정)

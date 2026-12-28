# PROMPT1 - 프로젝트 골격과 공용 계약 — 프롬프트·실행 상세 로그 (2026-12-28 09:07:08)

## 원본 지시
```text
[대회 1/24] 프로젝트 골격과 공용 계약
React, TypeScript strict, Vite, Tailwind 앱을 만든다. 이후 작업이 서로 다른 폴더에서 동시에 진행되므로 이 작업이 공용 파일을 모두 확정한다. - 의존성: 이후에 필요한 패키지를 지금 한 번에 설치하고 lockfile을 만든다. react-router, @supabase/supabase-js, three, qrcode, vitest, jsdom, @testing-library/react, @playwright/test, eslint, typescript-eslint, PostgreSQL 마이그레이션 테스트용 @electric-sql/pglite. - `.gitignore`는 지금 Python용이다. `node_modules/`, `dist/`, `.env*.local`, `test-results/`, `playwright-report/`를 넣고, 소스 폴더를 가리는 `lib/`와 `lib64/` 규칙은 뺀다. `.env.example`은 제외하지 않는다. - 배포는 Vercel이다. 루트 `vercel.json`에 `"framework": "vite"`와 모든 경로를 `/index.html`로 보내는 rewrite를 넣어 주소를 직접 열거나 새로고침해도 화면이 열리게 한다. - npm 스크립트: dev, typecheck, lint, test, build, check(lint와 test와 build), test:e2e. - `src/contracts/`: 회원, 좌석, 예약, 이용권, 모의 결제, 이용 세션, 외출 구간, 스피커 권한, 측정 요약, 사물함의 타입과 저장소 인터페이스. 데이터 출처 타입은 실측, 합성 예시, 시뮬레이션으로 나눈다. 시각을 주입하는 Clock과, 마이크와 소리 재생을 한 번에 하나만 허용하는 오디오 점유 계약도 여기에 둔다. 현재 회원의 권한을 판정하는 함수의 시그니처도 정한다. - `src/app/`: 라우터, 공통 레이아웃, 오류 경계, 지연 로딩. 경로별 임시 페이지를 `src/pages/` 아래에 폴더로 만든다: home, booking, passes, experience, my-seat, history, extras, noise-map, auth, admin, research/space. 임시 페이지는 "준비 중"이라고 표시한다. 상단 메뉴는 홈, 좌석 예약, 이용권, 소음 제어 체험, 내 이용 내역이다. research 경로는 메뉴에 넣지 않는다. - `src/data/`에는 인터페이스를 구현한 메모리 저장소와 합성 계정으로 동작하는 로컬 데모를 둔다. 데모 모드라는 사실을 화면에 표시한다. 검증: npm ci, typecheck, lint, test, build가 통과하고 모든 경로가 직접 접근과 새로고침에서 열린다. 화면 흐름과 모듈 관계를 도식 하나로 설명한다.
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
프로젝트 골격과 공용 계약
React, TypeScript strict, Vite, Tailwind 앱을 만든다. 이후 작업이 서로 다른 폴더에서 동시에 진행되므로 이 작업이 공용 파일을 모두 확정한다. - 의존성: 이후에 필요한 패키지를 지금 한 번에 설치하고 lockfile을 만든다. react-router, @supabase/supabase-js, three, qrcode, vitest, jsdom, @testing-library/react, @playwright/test, eslint, typescript-eslint, PostgreSQL 마이그레이션 테스트용 @electric-sql/pglite. - `.gitignore`는 지금 Python용이다. `node_modules/`, `dist/`, `.env*.local`, `test-results/`, `playwright-report/`를 넣고, 소스 폴더를 가리는 `lib/`와 `lib64/` 규칙은 뺀다. `.env.example`은 제외하지 않는다. - 배포는 Vercel이다. 루트 `vercel.json`에 `"framework": "vite"`와 모든 경로를 `/index.html`로 보내는 rewrite를 넣어 주소를 직접 열거나 새로고침해도 화면이 열리게 한다. - npm 스크립트: dev, typecheck, lint, test, build, check(lint와 test와 build), test:e2e. - `src/contracts/`: 회원, 좌석, 예약, 이용권, 모의 결제, 이용 세션, 외출 구간, 스피커 권한, 측정 요약, 사물함의 타입과 저장소 인터페이스. 데이터 출처 타입은 실측, 합성 예시, 시뮬레이션으로 나눈다. 시각을 주입하는 Clock과, 마이크와 소리 재생을 한 번에 하나만 허용하는 오디오 점유 계약도 여기에 둔다. 현재 회원의 권한을 판정하는 함수의 시그니처도 정한다. - `src/app/`: 라우터, 공통 레이아웃, 오류 경계, 지연 로딩. 경로별 임시 페이지를 `src/pages/` 아래에 폴더로 만든다: home, booking, passes, experience, my-seat, history, extras, noise-map, auth, admin, research/space. 임시 페이지는 "준비 중"이라고 표시한다. 상단 메뉴는 홈, 좌석 예약, 이용권, 소음 제어 체험, 내 이용 내역이다. research 경로는 메뉴에 넣지 않는다. - `src/data/`에는 인터페이스를 구현한 메모리 저장소와 합성 계정으로 동작하는 로컬 데모를 둔다. 데모 모드라는 사실을 화면에 표시한다. 검증: npm ci, typecheck, lint, test, build가 통과하고 모든 경로가 직접 접근과 새로고침에서 열린다. 화면 흐름과 모듈 관계를 도식 하나로 설명한다.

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
- ui-ux-pro-max: UI/UX intelligence: styles, palettes, typography, UX guidelines, accessibility, charts, stacks
- design-system: Design token architecture (primitive/semantic/component), CSS variables, component specs, token vali
- tdd: Test-first development

[UI/UX Policy] Use ui-ux-pro-max local data only; GetDesign.md references require user approval; do not overwrite existing MASTER.md or use --force.

[Project Memory]
Unresolved:
- 로컬 테스트 실패 (종료 코드 2: npm run typecheck)
Recent:
- [FAIL] [대회 1/24] 프로젝트 골격과 공용 계약 React, TypeScript strict, Vite, Tailwind 앱을 만든다. 이후 작업이 서로 다른 폴더에서 동시에 진행되므로 이 작업이 공용 파일을 모두 확정 (opus/claude-opus-5-6/high)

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
로컬 테스트 실패 (종료 코드 2: npm run typecheck)
> quietdesk@0.1.0 typecheck
> tsc --noEmit

src/app/currentUse.tsx(98,38): error TS2322: Type '{ status: string; current: CurrentUse | null; now: number; refresh: () => Promise<void>; }' is not assignable to type 'CurrentUseValue'.
  Types of property 'status' are incompatible.
    Type 'string' is not assignable to type '"error" | "loading" | "ready"'.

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
타입 오류 1건을 고쳤고, 타입 검사·린트·테스트·빌드·E2E가 모두 통과했습니다. `npm ci`는 허용된 명령이 아니라서 실행하지 못했습니다(미확인).

**바꾼 파일**
- `src/app/currentUse.tsx:79`: `status`에 `CurrentUseValue['status']` 타입을 붙였습니다. 타입을 적지 않아 `'loading' | 'ready' | 'error'`가 `string`으로 넓어진 것이 원인이었고, 실행 동작은 그대로입니다.

**검사 결과**

| 검사 | 기댓값 | 결과 |
|---|---|---|
| typecheck | 오류 0 | 통과 |
| lint | 오류 0 | 통과 |
| test | 전부 통과 | 파일 7개, 71건 통과 |
| build | 성공 | 성공 |
| e2e | 전부 통과 | 17건 통과 |

E2E는 11개 경로의 직접 접근과 새로고침을 확인합니다. 320·390·768·1024·1440px 가로 스크롤은 홈, 계정, 공간 음파 실험 세 화면만 검사했습니다.

**미확인·PENDING**
- 실제 Vercel 배포에서 새로고침이 되는지는 미확인입니다.
- 화면 모양을 사람이 보는 확인은 PENDING입니다.

**통합 요청**: 없음

한 줄 소개: JUNGSAN STUDY 웹앱의 골격과, 이후 작업이 함께 쓸 타입·저장소 인터페이스·데모 저장소를 만들었다.
문제: 여러 작업이 서로 다른 폴더에서 동시에 진행될 때 공용 타입과 주소가 정해져 있지 않으면 코드가 서로 맞지 않는다.
상황: 예약 화면과 내 좌석 화면을 따로 만들어도 같은 예약 타입을 써야 한다 | 마이크 모듈과 소리 모듈을 따로 만들어도 둘이 동시에 켜지면 안 된다
근거: 공통 지침 `AGENTS.md`의 요금, 이용 규칙, 권한 조건을 따랐다. 단위·화면 테스트 71건과 E2E 17건이 통과했다.
핵심 시나리오: 사용자가 `/auth`에서 합성 데모 계정을 고른다 → 고른 계정에 "사용 중"이 표시된다 → 데모 모드로 로그인된다.
만든 기능: 11개 경로와 "준비 중" 임시 페이지 | 홈, 좌석 예약, 이용권, 소음 제어 체험, 내 이용 내역 상단 메뉴 | 데모 모드 표시와 합성 계정 선택 | 권한 판정 함수 | 마이크와 소리 중 하나만 허용하는 오디오 점유 관리 | 요금 계산
제외: 각 화면의 실제 기능 | Supabase 서버 저장소 구현 | 실제 결제 | 배포
화면 흐름: 홈 → 좌석 예약 → 내 좌석 → 내 이용 내역 (완성했을 때의 흐름이며 지금은 메뉴와 주소로만 이동한다)
데이터 구조: Reservation: id, memberId, seatId, range, status, funding, seatAmountWon, createdAt | UsageSession: id, reservationId, memberId, seatId, state, checkedInAt, endsAt, outings, moves, endedAt, endReason, settlement | OutingInterval: startedAt, returnDueAt, returnedAt | SpeakerRental: id, memberId, reservationId, range, amountWon, status | DataSource: measured(실측), synthetic(합성 예시), simulated(시뮬레이션)
기술 선택: React, TypeScript strict, Vite, Tailwind를 썼다. 화면은 저장소 인터페이스만 보게 해서 데모 저장소와 서버 저장소를 바꿔 끼울 수 있다.
고르지 않은 안: 화면이 `src/data`를 직접 가져오는 방법은 서버로 바꿀 때 화면까지 고쳐야 해서 고르지 않았다.
파일 설명: `src/contracts/` = 공용 타입과 저장소 인터페이스 | `src/app/` = 라우터, 공통 틀, 오류 경계, 이용 상태 공유 | `src/data/memory/` = 합성 계정으로 동작하는 데모 저장소 | `src/data/supabase/index.ts` = 앞으로 채울 서버 저장소 자리 | `src/domain/permission/` = 권한 판정 | `src/domain/pricing/` = 요금 계산 | `src/audio/occupancy.ts` = 마이크와 소리 중 하나만 허용 | `docs/architecture.md` = 화면 흐름과 모듈 관계 도식
한계: 모든 화면이 아직 "준비 중"이다 | 데모 상태는 현재 탭의 sessionStorage에만 남는다 | 서버 모드는 아직 동작하지 않는다 | 사물함 12개와 출입 코드 60초는 예시 값이다
다음 할 일: 좌석 데이터와 예약 화면을 만든다 | Supabase 저장소를 구현한다 | `npm ci` 설치와 Vercel 새로고침을 확인한다

변경 이유: 이용 상태 값의 타입이 넓게 추론되어 타입 검사가 실패했고, 그대로 두면 이후 작업이 공용 골격 위에서 검증을 통과할 수 없었기 때문이다.
```

## 실제 변경 내역
- `[??]` `package.json`
- `[??]` `eslint.config.js`
- `[??]` `playwright.config.ts`
- `[??]` `src/app/App.tsx`
- `[??]` `src/app/AudioGuard.tsx`
- `[??]` `src/app/ComingSoon.tsx`
- `[??]` `src/app/ErrorBoundary.tsx`
- `[??]` `src/app/Layout.tsx`
- `[??]` `src/app/currentUse.tsx`
- `[??]` `src/app/routes.ts`
- `[??]` `src/app/services.tsx`
- `[??]` `src/audio/occupancy.ts`
- `[??]` `src/contracts/audio.ts`
- `[??]` `src/contracts/clock.ts`
- `[??]` `src/contracts/common.ts`
- `[??]` `src/contracts/index.ts`
- `[??]` `src/contracts/locker.ts`
- `[??]` `src/contracts/measurement.ts`
- `[??]` `src/contracts/member.ts`
- `[??]` `src/contracts/pass.ts`
- `[??]` `src/contracts/payment.ts`
- `[??]` `src/contracts/permission.ts`
- `[??]` `src/contracts/provenance.ts`
- `[??]` `src/contracts/repositories.ts`
- `[??]` `src/contracts/reservation.ts`
- `[??]` `src/contracts/rules.ts`
- `[??]` `src/contracts/seat.ts`
- `[??]` `src/contracts/session.ts`
- `[??]` `src/contracts/speaker.ts`
- `[??]` `src/data/createServices.ts`
- `[??]` `src/data/memory/rules.ts`
- `[??]` `src/data/memory/seed.ts`
- `[??]` `src/data/memory/services.ts`
- `[??]` `src/data/memory/state.ts`
- `[??]` `src/data/memory/store.ts`
- `[??]` `src/data/supabase/index.ts`
- `[??]` `src/domain/permission/index.ts`
- `[??]` `src/domain/pricing/index.ts`
- `[??]` `src/env.d.ts`
- `[??]` `src/lib/format.ts`
- `[??]` `src/main.tsx`
- `[??]` `src/pages/admin/index.tsx`
- `[??]` `src/pages/auth/index.tsx`
- `[??]` `src/pages/booking/index.tsx`
- `[??]` `src/pages/experience/index.tsx`
- `[??]` `src/pages/extras/index.tsx`
- `[??]` `src/pages/history/index.tsx`
- `[??]` `src/pages/home/index.tsx`
- `[??]` `src/pages/my-seat/index.tsx`
- `[??]` `src/pages/noise-map/index.tsx`
- `[??]` `src/pages/passes/index.tsx`
- `[??]` `src/pages/research/space/index.tsx`
- `[??]` `src/test/setup.ts`
- `[??]` `src/ui/BrandLogo.tsx`
- `[??]` `tsconfig.json`
- `[??]` `vercel.json`
- `[??]` `vite.config.ts`
- `[??]` `e2e/routes.spec.ts`
- `[??]` `src/app/App.test.tsx`
- `[??]` `src/audio/occupancy.test.ts`
- `[??]` `src/contracts/contracts.test.ts`
- `[??]` `src/data/memory/services.test.ts`
- `[??]` `src/domain/permission/index.test.ts`
- `[??]` `src/domain/pricing/index.test.ts`
- `[??]` `src/lib/format.test.ts`
- `[??]` `.env.example`
- `[M]` `.gitignore`
- `[??]` `docs/architecture.md`
- `[??]` `docs/development/README1 - 프로젝트 골격과 공용 계약.md`
- `[??]` `docs/prompts/PROMPT1 - 프로젝트 골격과 공용 계약.md`
- `[??]` `index.html`
- `[??]` `src/styles/index.css`
- `[??]` `package-lock.json`
- `[??]` `public/brand/favicon.svg`

```text
.gitignore | 12 ++++++++++--
 1 file changed, 10 insertions(+), 2 deletions(-)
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
프로젝트 골격과 공용 계약을 작성했지만 검사는 아직 하나도 통과 확인을 못 했습니다. `node_modules`가 없어 `typecheck`가 `tsc: not found`(종료 코드 127)로 끝났습니다.

**바꾼 것**
- **설정**: `package.json`(지시한 의존성과 스크립트 전부), `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `playwright.config.ts`, `vercel.json`, `.env.example`, `.gitignore`(Node 규칙 추가, `lib/`·`lib64/` 제거).
- **`src/contracts/`**: 요청한 타입과 저장소 인터페이스, Clock, 오디오 점유, 권한 판정 시그니처. 17단계에 필요한 출입 코드와 관리 집계도 미리 넣었습니다.
- **`src/app/`, `src/pages/`**: 라우터, 공통 틀, 오류 경계, 지연 로딩, "준비 중" 화면 11개. `/research/space`는 메뉴에 없습니다.
- **`src/data/`**: 데모 저장소와 합성 계정 3개(하늘, 바다, 관리자). 화면 맨 위에 "데모 모드"를 표시합니다.
- **`docs/architecture.md`**: 화면 흐름과 모듈 관계 도식 하나, 다음 단계가 지킬 약속.

**범위를 넘어 만든 것**
- `src/domain/pricing/`에 확정 요금의 기본 계산을 넣었습니다. 데모 결제가 금액을 다시 확인하는 데 필요합니다. 2단계가 이어서 확장하면 됩니다.
- `src/domain/permission/`에 권한 판정을 구현했습니다. 맡은 단계가 없어서입니다.
- `src/ui/BrandLogo.tsx`, `src/styles/index.css`, `public/brand/favicon.svg`는 헤더에 필요한 초안입니다. 8단계가 이름을 유지하고 내용을 바꾸면 됩니다.

**검사**

| 항목 | 상태 |
|---|---|
| typecheck | 시작 실패(패키지 없음) |
| npm ci, lint, test, build, e2e, 화면 촬영 | 미실행 |
| 모든 경로의 직접 접근과 새로고침 | 미확인(`e2e/routes.spec.ts`만 작성) |
| Playwright 브라우저와 설치될 버전의 일치 | 미확인 |

**통합 요청**
- 엔진이 설치한 뒤 e2e도 한 번 실행해 주세요.
- 5단계가 끝나면 `src/data/memory/rules.ts`의 외출·정산 규칙을 `src/domain/session/`으로 합쳐야 합니다.

한 줄 소개: 학교 자습실 좌석 예약과 소음 제어 시뮬레이션을 담을 JUNGSAN STUDY 웹 앱의 뼈대와 공용 약속을 만들었다.
문제: 여러 작업이 서로 다른 폴더에서 동시에 진행되면 좌석 번호, 금액, 권한의 기준이 서로 달라질 수 있다.
상황: 예약 화면과 3D 화면이 같은 좌석 번호를 써야 한다 | 서버가 없어도 심사 자리에서 흐름을 보여 줘야 한다 | 외출하거나 화면을 떠나면 마이크와 소리가 바로 멈춰야 한다
근거: `QuietDesk-Batch-Final.md` 1단계 지시와 `AGENTS.md`의 확정 데이터(50석, 요금표, 외출 60분)를 따랐다.
핵심 시나리오: 계정 화면에서 합성 계정 '바다'를 고른다 → 헤더의 '로그인'이 '바다'로 바뀐다 → 다른 화면으로 옮겨도 같은 계정이 유지된다.
만든 기능: 주소 11개와 '준비 중' 화면 | 다섯 개 상단 메뉴와 좁은 화면용 메뉴 | 데모 모드 표시 | 합성 계정 3개 | 예약, 입실, 외출, 연장, 이동, 퇴실을 처리하는 메모리 저장소 | 마이크와 소리 중 하나만 허용하는 오디오 점유 | 권한 판정
제외: 각 화면의 실제 기능 | Supabase 서버 연결 | 3D와 음파 계산 | 좌석 좌표
화면 흐름: 홈 → 좌석 예약 → 내 좌석 → 내 이용 내역 (완성했을 때의 흐름이며 지금은 메뉴와 주소로만 이동한다)
데이터 구조: Reservation: id, memberId, seatId, range, status, funding, seatAmountWon | UsageSession: reservationId, seatId, state, checkedInAt, endsAt, outings, settlement | Pass: kind, expiresAt, remainingMinutes, seatId | SpeakerRental: reservationId, range, amountWon, status | MeasurementSummary: seatId, source, averageDbfs, peaks, noiseKind
기술 선택: 데모와 서버가 같은 저장소 인터페이스를 구현해 화면 코드를 바꾸지 않고 모드를 나눈다 | 시각은 UTC 밀리초 정수로 두어 60분 같은 경계를 시계 주입으로 테스트한다 | 화면마다 파일을 나눠 열 때만 내려받는다
고르지 않은 안: 서버 연결에 실패하면 데모로 바꾸는 방법은 가짜 예약을 진짜로 믿을 수 있어 고르지 않았다 | 시각을 글자로 저장하는 방법은 표기가 다르면 비교가 틀릴 수 있어 고르지 않았다
파일 설명: src/contracts = 공용 타입과 저장소 약속 | src/app/App.tsx = 주소와 화면 연결 | src/app/Layout.tsx = 모드 표시와 메뉴 | src/app/currentUse.tsx = 현재 이용과 권한 공유 | src/data/createServices.ts = 데모와 서버 선택 | src/data/memory = 데모 저장소 | src/audio/occupancy.ts = 오디오 점유 | docs/architecture.md = 도식과 약속
한계: 타입 검사, 테스트, 빌드, 브라우저 확인을 아직 실행하지 못했다 | 데모 상태는 한 탭의 sessionStorage에만 남아 다른 탭이나 기기와 맞지 않는다 | 연결 정보를 넣어도 서버 구현 전이라 데모로 동작한다 | 사물함 12개와 출입 코드 60초는 예시 값이다
다음 할 일: 패키지 설치 뒤 전체 검사 실행 | 요금, 좌석, 이용 상태 규칙 구현 | Supabase 저장소 구현 | 디자인 시스템과 홈 화면 제작

변경 이유: 여러 작업이 동시에 진행돼도 좌석, 금액, 권한, 오디오 규칙이 어긋나지 않도록 공통 뼈대와 약속을 먼저 정해야 했다.
```

### 검증
- 실행 검증: FAIL (로컬 테스트 실패 (종료 코드 2: npm run typecheck); 로컬 테스트 실패로 AI 리뷰·푸시 생략)
- 사람 데이터·동작 검증: PENDING (확인 전까지 미확정)

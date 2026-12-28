# PROMPT2 - 요금과 이용권 규칙 — 프롬프트·실행 상세 로그 (2026-12-28 09:20:33)

## 원본 지시
```text
[대회 2/24] 요금과 이용권 규칙
AGENTS.md의 확정 요금만 쓰는 카탈로그와 순수 함수를 만든다. UI는 만들지 않는다. - 시간 요금, 스피커 요금, 이용권 구매, 잔액, 만료, 차감, 정산. 충전권은 외출을 포함한 경과 시간만큼 차감하고 남은 시간은 유효기간까지 보관한다. 만료일이 다른 이용권은 합치지 않고 고른 이용권부터 차감한다. - 연장 요금은 늘어난 전체 시간의 요금에서 이미 낸 기본요금을 뺀 차액이다. 전체 12시간을 넘는 연장은 거절한다. - 고정석권은 지정 좌석에서만 쓰고, 사물함은 입실에 쓸 수 없다. 같은 요청 ID는 한 번만 처리한다. 검증 기댓값: 60분 2,000원, 90분 2,750원, 120분 3,500원, 180분 4,750원, 240분 6,000원, 300분 7,000원, 360분 8,000원, 540분 10,000원, 720분 12,000원. 스피커 90분 750원. 30분 단위가 아닌 값, 음수, 720분 초과는 거절한다. 시간이 늘 때 금액이 줄지 않고, 나눠 사는 금액이 한 번에 사는 금액보다 싸지 않다. 만료 직전과 만료 시각, 잔액 부족, 중복 구매를 확인한다.
```

## 라우팅 결정 및 사유
- 모드: `auto`
- 담당 워커: `opus`
- 모델: `claude-sonnet-5-6`
- 추론 강도: `xhigh`
- 작업 복잡도: `medium`
- 라우팅 사유: 배치에서 지정한 모델: sonnet

## 실제 워커 프롬프트
```text
요금과 이용권 규칙
AGENTS.md의 확정 요금만 쓰는 카탈로그와 순수 함수를 만든다. UI는 만들지 않는다. - 시간 요금, 스피커 요금, 이용권 구매, 잔액, 만료, 차감, 정산. 충전권은 외출을 포함한 경과 시간만큼 차감하고 남은 시간은 유효기간까지 보관한다. 만료일이 다른 이용권은 합치지 않고 고른 이용권부터 차감한다. - 연장 요금은 늘어난 전체 시간의 요금에서 이미 낸 기본요금을 뺀 차액이다. 전체 12시간을 넘는 연장은 거절한다. - 고정석권은 지정 좌석에서만 쓰고, 사물함은 입실에 쓸 수 없다. 같은 요청 ID는 한 번만 처리한다. 검증 기댓값: 60분 2,000원, 90분 2,750원, 120분 3,500원, 180분 4,750원, 240분 6,000원, 300분 7,000원, 360분 8,000원, 540분 10,000원, 720분 12,000원. 스피커 90분 750원. 30분 단위가 아닌 값, 음수, 720분 초과는 거절한다. 시간이 늘 때 금액이 줄지 않고, 나눠 사는 금액이 한 번에 사는 금액보다 싸지 않다. 만료 직전과 만료 시각, 잔액 부족, 중복 구매를 확인한다.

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
- writing-for-agents: Authoring skills/AGENTS.md/CLAUDE.md
- design-system: Design token architecture (primitive/semantic/component), CSS variables, component specs, token vali

[Project Memory]
Unresolved:
- [unsafe] native/fft/fft.test.ts:1: child_process usage
Recent:
- [FAIL] [대회 1/24] 프로젝트 골격과 공용 계약 React, TypeScript strict, Vite, Tailwind 앱을 만든다. 이후 작업이 서로 다른 폴더에서 동시에 진행되므로 이 작업이 공용 파일을 모두 확정 (opus/claude-opus-5-6/high)
- [PASS] [대회 1/24] 프로젝트 골격과 공용 계약 React, TypeScript strict, Vite, Tailwind 앱을 만든다. 이후 작업이 서로 다른 폴더에서 동시에 진행되므로 이 작업이 공용 파일을 모두 확정 (opus/claude-opus-5-6/high)
- [PASS] [대회 3/24] 50석 공용 좌석 모델 2D, 3D, 1인칭, 예약, 소음 계산이 함께 쓰는 좌석과 공간 데이터를 만든다. 단위는 미터다. - 좌석마다 ID, 종류, x, z, 바라보는 방향, 책상 크기, 앉은 눈 (opus/claude-opus-5-6/high)
- [PASS] [대회 6/24] 음량 계산과 C++ FFT - 정규화된 입력의 RMS = sqrt(mean(x²)), dBFS = 20log10(RMS). 무음은 따로 표시한다. 10초와 60초 평균은 샘플 수를 반영한 제곱 평균 (opus/claude-opus-5-6/high)
- [PASS] [대회 9/24] 스피커 3D 초안 AGENTS.md의 스피커 설명과 `docs/design/speaker/`의 렌더를 보고 Three.js 기하로 직접 만든다. 외부 모델 파일을 쓰지 않는다. - 부품마다 ID, (astra/gpt-6.3-astra/high)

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
요금 카탈로그와 이용권 규칙 순수 함수를 `src/domain/pricing`에 만들었고, UI는 만들지 않았습니다.

**바꾼 파일**
- `catalog.ts`: 기존 요금 코드를 옮기고 연장 차액 함수 `extensionPrice`를 추가했습니다.
- `passes.ts`: 구매, 만료, 잔액, 사용 확인, 차감, 정산, 중복 요청 처리를 담았습니다.
- `index.ts`: 두 파일을 내보내는 입구입니다.
- `index.test.ts`, `passes.test.ts`: 검증 기댓값과 경계를 확인합니다.

**검사 결과**
- typecheck와 lint는 통과했습니다. 처음 lint에서 테스트 도우미 이름 `use`를 React Hook으로 오인해 이름을 바꿨습니다.
- test는 전체 185개가 통과했고, 그중 요금·이용권 테스트는 54개입니다.
- 좌석 60~720분 기댓값과 스피커 90분 750원이 맞습니다.
- build와 e2e는 실행하지 않았습니다.

**확인해 주세요**
- **시간권이 충전권보다 쌉니다.** 12시간권 5장은 60시간에 60,000원인데 50시간 충전권은 85,000원입니다. "나눠 사도 싸지 않다"는 같은 종류 안에서만 지켜집니다. 확정 요금이라 바꾸지 않았습니다.
- **시간권 차감:** 예약한 시간만 빼고, 남은 시간은 만료 전까지 다시 쓸 수 있게 했습니다. 기존 데모 저장소와 같은 방식입니다. 1회용이어야 하면 알려 주세요.
- **잔액이 모자랄 때:** 다른 이용권에서 이어서 빼지 않고 '잔액 부족'으로 거절합니다.

**통합 요청**
- `src/data/memory/rules.ts`와 `services.ts`의 구매, 사용 확인, 차감, 연장 계산을 `purchasePass`, `checkPassUse`, `settlePass`, `extensionPrice`로 바꿔 중복을 없애야 합니다.
- 서버 SQL이 같은 규칙을 따르는지는 미확인입니다.

한 줄 소개: 확정 요금표와 이용권의 구매·만료·차감 규칙을 순수 함수로 만들었다.
문제: 자습실 이용자는 곳마다 요금과 차감 계산이 다르면 낼 금액과 남은 시간을 믿기 어렵다.
상황: 충전권을 산 이용자가 예약보다 일찍 퇴실한다 | 구매 버튼을 두 번 누른다 | 이용 중에 시간을 연장한다
근거: `AGENTS.md` 5절의 확정 요금이다 | `QuietDesk-Batch-Final.md` 2단계의 검증 기댓값이다
핵심 시나리오: 이용자가 50시간 충전권으로 180분을 예약하고 100분 만에 퇴실하면, 정산 함수가 100분만 빼고 남은 2,900분을 만료일까지 보관한다.
만든 기능: 좌석·스피커 요금 | 연장 차액 | 이용권 구매 | 만료와 잔액 확인 | 고정석 제한 | 차감과 정산 | 중복 요청 방지
제외: 화면 | 저장소 연결 | 환불 | 실제 결제
데이터 구조: Wallet: passes, processed | PassUse: memberId, seatId, range, heldMinutes | PassUsage: reservedRange, checkedInAt, endedAt
기술 선택: 현재 시각과 이용권 번호를 인자로 받는 순수 함수로 만들어 만료 경계를 그대로 테스트한다. 정산은 예약 ID당 한 번만 처리한다.
고르지 않은 안: 여러 이용권의 잔액을 합치는 방식은 만료일이 달라 고르지 않았다.
파일 설명: `src/domain/pricing/catalog.ts` = 요금표와 연장 차액 | `src/domain/pricing/passes.ts` = 이용권 규칙 | `src/domain/pricing/index.ts` = 공용 입구
한계: 데모 저장소는 아직 자체 차감 코드를 쓴다 | 12시간 시간권을 반복해서 사면 충전권보다 싸다
다음 할 일: 데모 저장소를 새 함수에 연결한다 | 시간권과 충전권의 가격 관계를 확인한다

변경 이유: 요금과 이용권 차감 기준이 저장소 코드에 흩어지지 않고 한곳에서 같은 결과를 내도록 하기 위해서다.
```

## 실제 변경 내역
- `[??]` `src/domain/pricing/catalog.ts`
- `[M]` `src/domain/pricing/index.ts`
- `[??]` `src/domain/pricing/passes.ts`
- `[M]` `src/domain/pricing/index.test.ts`
- `[??]` `src/domain/pricing/passes.test.ts`

```text
src/domain/pricing/index.test.ts | 106 +++++++++++++++++++++++++++++++++++++--
 src/domain/pricing/index.ts      |  92 ++-------------------------------
 2 files changed, 104 insertions(+), 94 deletions(-)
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

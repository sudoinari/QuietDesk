# PROMPT5 - 입실, 외출, 연장, 이동, 퇴실 상태 전이 — 프롬프트·실행 상세 로그 (2026-12-28 09:39:08)

## 원본 지시
```text
[대회 5/24] 입실, 외출, 연장, 이동, 퇴실 상태 전이
입실 전, 이용 중, 외출 중, 퇴실, 만료 상태를 순수 함수로 관리한다. UI와 저장은 다루지 않는다. - 외출과 복귀 마감, 50분 알림, 종료 직전 외출. 연장은 다음 예약과 이용권 만료를 넘지 못하고 가능한 최대 시간을 알려준다. 좌석 이동은 새 좌석 확보에 성공했을 때만 기존 좌석을 반환하고 종료 시각, 이용권, 스피커 권한을 유지한다. 추가 결제는 없다. - 만료, 외출 초과, 직접 퇴실이 겹치면 가장 이른 유효 종료 시각으로 한 번만 정산한다. 늦게 입실해도 다음 예약을 침범하지 않는다. - 순착석 시간과 차감 시간을 따로 계산한다. 한국 시간 자정과 월요일 시작 주간 경계에서 구간을 나눈다. 검증: 외출 5분, 49분 59초, 50분, 59분 59초, 60분. 종료 3분 전 외출. 두 번 복귀. 180분 이용 중 10분과 20분 외출이면 순착석 150분, 차감 180분. 같은 좌석으로 이동, 이동 실패, 이동 중 만료, 중복 입실을 확인한다.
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
입실, 외출, 연장, 이동, 퇴실 상태 전이
입실 전, 이용 중, 외출 중, 퇴실, 만료 상태를 순수 함수로 관리한다. UI와 저장은 다루지 않는다. - 외출과 복귀 마감, 50분 알림, 종료 직전 외출. 연장은 다음 예약과 이용권 만료를 넘지 못하고 가능한 최대 시간을 알려준다. 좌석 이동은 새 좌석 확보에 성공했을 때만 기존 좌석을 반환하고 종료 시각, 이용권, 스피커 권한을 유지한다. 추가 결제는 없다. - 만료, 외출 초과, 직접 퇴실이 겹치면 가장 이른 유효 종료 시각으로 한 번만 정산한다. 늦게 입실해도 다음 예약을 침범하지 않는다. - 순착석 시간과 차감 시간을 따로 계산한다. 한국 시간 자정과 월요일 시작 주간 경계에서 구간을 나눈다. 검증: 외출 5분, 49분 59초, 50분, 59분 59초, 60분. 종료 3분 전 외출. 두 번 복귀. 180분 이용 중 10분과 20분 외출이면 순착석 150분, 차감 180분. 같은 좌석으로 이동, 이동 실패, 이동 중 만료, 중복 입실을 확인한다.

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
Recent:
- [FAIL] [대회 1/24] 프로젝트 골격과 공용 계약 React, TypeScript strict, Vite, Tailwind 앱을 만든다. 이후 작업이 서로 다른 폴더에서 동시에 진행되므로 이 작업이 공용 파일을 모두 확정 (opus/claude-opus-5-6/high)
- [PASS] [대회 1/24] 프로젝트 골격과 공용 계약 React, TypeScript strict, Vite, Tailwind 앱을 만든다. 이후 작업이 서로 다른 폴더에서 동시에 진행되므로 이 작업이 공용 파일을 모두 확정 (opus/claude-opus-5-6/high)
- [PASS] [대회 3/24] 50석 공용 좌석 모델 2D, 3D, 1인칭, 예약, 소음 계산이 함께 쓰는 좌석과 공간 데이터를 만든다. 단위는 미터다. - 좌석마다 ID, 종류, x, z, 바라보는 방향, 책상 크기, 앉은 눈 (opus/claude-opus-5-6/high)
- [PASS] [대회 6/24] 음량 계산과 C++ FFT - 정규화된 입력의 RMS = sqrt(mean(x²)), dBFS = 20log10(RMS). 무음은 따로 표시한다. 10초와 60초 평균은 샘플 수를 반영한 제곱 평균 (opus/claude-opus-5-6/high)
- [PASS] [대회 9/24] 스피커 3D 초안 AGENTS.md의 스피커 설명과 `docs/design/speaker/`의 렌더를 보고 Three.js 기하로 직접 만든다. 외부 모델 파일을 쓰지 않는다. - 부품마다 ID, (astra/gpt-6.3-astra/high)
- [PASS] [대회 2/24] 요금과 이용권 규칙 AGENTS.md의 확정 요금만 쓰는 카탈로그와 순수 함수를 만든다. UI는 만들지 않는다. - 시간 요금, 스피커 요금, 이용권 구매, 잔액, 만료, 차감, 정산. 충전권은 외 (opus/claude-sonnet-5-6/xhigh)
- [PASS] [대회 4/24] 공용 DB, 인증, 실시간 동기화 버전이 있는 SQL 마이그레이션과 Supabase 저장소 구현을 만든다. 원격 DB에는 적용하지 않는다. 적용할 SQL과 순서를 문서로 남겨 사용자가 승인한 뒤 실 (opus/claude-opus-5-6/high)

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
입실, 외출, 복귀, 연장, 좌석 이동, 퇴실, 만료를 처리하는 순수 함수를 `src/domain/session/`에 만들었다. 지시서의 검증 항목은 모두 테스트로 확인했고, 이 모듈은 아직 화면이나 저장소에 연결되지 않았다.

**검사 결과**
- `typecheck`와 `lint`는 오류 없이 통과했다.
- `test`는 전체 221개가 통과했고, 그중 이번 단계 테스트가 31개다. 검사 도구가 전체 테스트만 실행해서 다른 단계의 테스트도 함께 돌았다.
- `build`와 `e2e`는 실행하지 않았다. 화면 변경이 없고 전체 검증 단계의 몫이다.

| 확인한 상황 | 결과 |
|---|---|
| 외출 5분, 49분 59초 | 복귀 가능, 알림 없음 |
| 외출 50분, 59분 59초 | 복귀 가능, 알림 표시 |
| 외출 60분 | 외출 초과로 종료 |
| 종료 3분 전 외출 | 마감은 이용 종료 시각, 50분 알림 없음 |
| 두 번 복귀, 중복 입실, 같은 좌석으로 이동 | 거절 |
| 180분 이용 중 10분과 20분 외출 | 순착석 150분, 차감 180분 |
| 이동 실패 | 기존 좌석 유지 |
| 이동 중 만료 | 이용 종료, 확보한 새 좌석 반환 |

**통합 요청**
- `src/data/memory/rules.ts`와 `services.ts`에 외출 마감, 정산, 연장 한도, 이동 규칙이 따로 구현돼 있다. 통합 단계에서 이 모듈을 쓰도록 바꿔야 한다.
- 저장소는 동작을 처리하기 전에 `settleUse` 결과를 먼저 저장해야 한다. 동작 함수는 실패하면 오류만 돌려준다.
- 이용권 차감은 `src/domain/pricing`의 `settleReservation`에 `checkedInAt`과 `endedAt`을 넘겨 처리한다. 연장 결제 금액도 저장소가 더한다.
- 4단계 SQL도 같은 경계를 써야 한다. 마감 시각이 되는 순간 종료되고, 외출 중에는 연장과 이동을 할 수 없다.

한 줄 소개: 입실부터 퇴실까지의 상태와 시간 정산을 한곳에서 판단하는 순수 함수 모듈을 만들었다.
문제: 자습실 이용자가 외출, 연장, 이동, 퇴실을 섞어 쓰면 언제 이용이 끝났고 몇 분을 썼는지 어긋나기 쉽다.
상황: 종료 3분 전에 외출한다 | 자리를 옮기는 사이에 이용 시간이 끝난다 | 외출 초과 뒤에 퇴실 버튼을 누른다
근거: AGENTS.md의 이용 규칙(외출 최대 60분, 50분 알림, 끝 제외 구간) | `src/contracts/session.ts`의 타입 | `src/domain/session/index.test.ts`의 테스트 31개
핵심 시나리오: 180분 예약에 입실한다 → 10분과 20분 외출한 뒤 돌아온다 → 종료 때 순착석 150분, 차감 180분으로 한 번만 정산된다
만든 기능: 입실과 중복 입실 차단 | 외출, 복귀 마감, 50분 알림 | 연장 가능한 최대 시간과 이유 안내 | 새 좌석을 확보했을 때만 확정하는 이동 | 가장 이른 종료 시각으로 한 번만 하는 정산 | 한국 시간 날짜와 월요일 시작 주별 이용 시간
제외: 화면 | 저장과 DB 트랜잭션 | 연장 금액 계산과 결제 | 월별 통계
데이터 구조: CurrentUse: session, reservation, speaker | OutingStatus: returnDueAt, limitedBy, warnAt, shouldWarn, remainingMs | ExtensionContext: blocks, pass, heldMinutes | SeatHold: seatId, range | MoveOutcome: current, releaseSeatId, error | PeriodUsage: periodStartAt, range, netSeatedMinutes, chargedMinutes
기술 선택: 현재 시각을 인자로 받는 순수 함수로 만들어 49분 59초와 60분 같은 경계를 그대로 테스트한다.
고르지 않은 안: 타이머로 만료를 처리하는 방법은 탭이 꺼지면 멈추므로 쓰지 않고, 확인할 때마다 저장된 마감 시각으로 계산한다 | 날짜 조각마다 따로 반올림하는 방법은 합계가 정산과 달라져 쓰지 않고, 누적값의 차이를 쓴다
파일 설명: src/domain/session/index.ts = 모듈 입구 | src/domain/session/usage.ts = 종료 시각 판단과 시간 정산 | src/domain/session/lifecycle.ts = 입실, 외출, 복귀, 퇴실 | src/domain/session/extension.ts = 연장 한도와 연장 | src/domain/session/move.ts = 좌석 이동 계획, 확보, 확정 | src/domain/session/periods.ts = 한국 시간 날짜와 주 경계 나누기 | src/domain/session/index.test.ts = 경계와 겹침 상황 테스트
한계: 데모 저장소가 아직 자체 규칙을 쓴다 | 여러 기기의 동시 이동은 DB 제약이 필요하며 미확인이다
다음 할 일: 통합 단계에서 데모 저장소가 이 모듈을 쓰게 한다 | 내 좌석 화면에 복귀 마감과 연장 한도를 보여 준다 | 서버 SQL이 같은 경계로 동작하는지 비교한다
변경 이유: 외출, 연장, 이동, 만료, 퇴실이 겹쳐도 이용이 한 번만 정확한 시각에 끝나고 다음 예약을 침범하지 않게 하려고 바꿨다.
```

## 실제 변경 내역
- `[??]` `src/domain/session/extension.ts`
- `[??]` `src/domain/session/index.ts`
- `[??]` `src/domain/session/lifecycle.ts`
- `[??]` `src/domain/session/move.ts`
- `[??]` `src/domain/session/periods.ts`
- `[??]` `src/domain/session/usage.ts`
- `[??]` `src/domain/session/index.test.ts`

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

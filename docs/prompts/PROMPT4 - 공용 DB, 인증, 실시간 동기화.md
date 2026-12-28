# PROMPT4 - 공용 DB, 인증, 실시간 동기화 — 프롬프트·실행 상세 로그 (2026-12-28 09:38:31)

## 원본 지시
```text
[대회 4/24] 공용 DB, 인증, 실시간 동기화
버전이 있는 SQL 마이그레이션과 Supabase 저장소 구현을 만든다. 원격 DB에는 적용하지 않는다. 적용할 SQL과 순서를 문서로 남겨 사용자가 승인한 뒤 실행하게 한다. - 회원, 좌석, 이용권, 예약, 세션, 외출, 모의 결제, 스피커 대여, 사물함, 측정 요약 테이블. 예약은 시작 포함, 끝 제외 구간이고 같은 좌석의 겹침을 배제 제약으로 막는다. 고정석도 같은 제약을 따른다. - 예약 확정, 취소, 입실, 외출, 복귀, 연장, 좌석 이동, 퇴실, 만료 정산, 사물함 대여를 각각 트랜잭션 함수로 만들고 요청 ID로 중복 실행을 막는다. 서버 시각을 쓴다. 가격과 권한은 클라이언트가 보낸 값을 믿지 않고 서버에서 다시 확인한다. - RLS로 본인 자료만 읽게 한다. 공개 좌석 상태는 좌석 ID, 구간, 상태만 담은 별도 자료로 제공한다. 관리자 집계는 권한을 확인한 함수로만 제공한다. - Supabase Auth로 가입, 로그인, 로그아웃, 세션 복원을 연결한다. 실명, 학번, 전화번호를 필수로 받지 않는다. 연결 정보가 없으면 로컬 데모로만 동작하고 실제 비밀번호를 받지 않는다. - Realtime 구독, 재접속과 포커스 복귀 때 최신 상태 재조회, 중복되거나 순서가 바뀐 이벤트 처리. 접속 기기 수를 고정하지 않는다. 검증: PGlite 같은 격리 DB에서 겹치는 예약 거절, 같은 요청 재전송, 다른 회원 자료 조회 거부, 실패 시 롤백을 확인한다. 실제 동시 접속과 Realtime은 원격 적용 전까지 미확인으로 적는다.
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
공용 DB, 인증, 실시간 동기화
버전이 있는 SQL 마이그레이션과 Supabase 저장소 구현을 만든다. 원격 DB에는 적용하지 않는다. 적용할 SQL과 순서를 문서로 남겨 사용자가 승인한 뒤 실행하게 한다. - 회원, 좌석, 이용권, 예약, 세션, 외출, 모의 결제, 스피커 대여, 사물함, 측정 요약 테이블. 예약은 시작 포함, 끝 제외 구간이고 같은 좌석의 겹침을 배제 제약으로 막는다. 고정석도 같은 제약을 따른다. - 예약 확정, 취소, 입실, 외출, 복귀, 연장, 좌석 이동, 퇴실, 만료 정산, 사물함 대여를 각각 트랜잭션 함수로 만들고 요청 ID로 중복 실행을 막는다. 서버 시각을 쓴다. 가격과 권한은 클라이언트가 보낸 값을 믿지 않고 서버에서 다시 확인한다. - RLS로 본인 자료만 읽게 한다. 공개 좌석 상태는 좌석 ID, 구간, 상태만 담은 별도 자료로 제공한다. 관리자 집계는 권한을 확인한 함수로만 제공한다. - Supabase Auth로 가입, 로그인, 로그아웃, 세션 복원을 연결한다. 실명, 학번, 전화번호를 필수로 받지 않는다. 연결 정보가 없으면 로컬 데모로만 동작하고 실제 비밀번호를 받지 않는다. - Realtime 구독, 재접속과 포커스 복귀 때 최신 상태 재조회, 중복되거나 순서가 바뀐 이벤트 처리. 접속 기기 수를 고정하지 않는다. 검증: PGlite 같은 격리 DB에서 겹치는 예약 거절, 같은 요청 재전송, 다른 회원 자료 조회 거부, 실패 시 롤백을 확인한다. 실제 동시 접속과 Realtime은 원격 적용 전까지 미확인으로 적는다.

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
공용 DB의 SQL 마이그레이션 4개와 Supabase 저장소, 로그인, 실시간 동기화 코드를 만들었다. **원격 DB에는 적용하지 않았다.** 적용 순서와 확인용 SQL은 `supabase/README.md`에 있고, 승인한 뒤 실행하면 된다.

**바꾼 파일**
- `supabase/migrations/` 4개, `supabase/tests/` 4개, `supabase/README.md`
- `src/data/supabase/`: `index.ts`를 채우고 `client`, `rpc`, `repositories`, `auth`, `sync`, `signals`, `serverClock`과 테스트 3개를 추가했다.

**실행한 검사**

| 검사 | 결과 |
| --- | --- |
| typecheck, lint, build | 통과 |
| test | 301개 모두 통과 |
| 겹치는 예약 | 거절. 앱을 거치지 않고 DB에 직접 넣어도 제약이 막는다 |
| 같은 요청 재전송 | 처음 결과를 돌려주고 DB 내용은 그대로다 |
| 다른 회원 자료 조회 | 회원 표 11개에서 남의 줄이 보이지 않는다 |
| 실패 시 롤백 | 거절된 요청 앞뒤로 표 14개의 내용이 같다 |
| 데모와 서버 비교 | 같은 조작 45개의 값, 오류 코드, 문장이 모두 같다 |

e2e와 화면 캡처는 화면을 바꾸지 않아 실행하지 않았다.

**미확인**
- 실제 Supabase에 적용, 여러 기기의 동시 접속, Realtime 수신, 가입 메일과 실제 로그인. PGlite는 연결이 하나라 진짜 동시 요청을 만들 수 없다.
- 연결 정보를 넣은 서버 모드 빌드와 화면.

**통합 요청**
- `docs/architecture.md`의 "서버: 아직 구현 전"을 고쳐야 한다.
- `src/data/createServices.ts`의 `if (server) return server`는 `return server`로 바꾸는 편이 안전하다. 서버 구현은 이제 `null`을 돌려주지 않는다.
- 서버의 관리자 집계는 출처가 `measured`라서 화면에 그대로 "실측"이라고 쓰면 마이크 측정으로 읽힌다. 17단계 화면은 "이용 기록 집계"처럼 적어야 한다.
- 새 패키지는 필요 없다.

한 줄 소개: 여러 기기가 같은 좌석 예약을 함께 쓰도록 Supabase용 DB, 로그인, 실시간 동기화를 만들었다.
문제: 데모 저장소는 한 탭 안에서만 동작해서 두 사람이 다른 기기로 같은 자리를 예약해도 서로 알 수 없다.
상황: 두 사람이 A01을 겹치는 시간에 예약한다 | 예약 응답을 못 받아 같은 요청을 다시 보낸다 | 휴대폰에서 외출을 눌렀는데 노트북의 마이크가 켜져 있다
근거: `QuietDesk-Batch-Final.md` 4단계 지시 | `src/contracts/repositories.ts`의 저장소 약속 | PGlite에서 실행한 `supabase/tests`
핵심 시나리오: 회원이 A01을 1시간 뒤부터 2시간 예약한다 → 서버가 시각과 3,500원을 다시 계산하고 겹침 제약을 통과하면 확정한다 → 다른 회원이 겹치는 시간을 요청하면 "방금 다른 이용이 잡힌 자리예요"로 거절하고 결제를 기록하지 않는다
만든 기능: 예약, 취소, 입실, 외출, 복귀, 연장, 좌석 이동, 퇴실, 만료 정산 | 이용권, 스피커, 사물함, 측정 요약, 출입 코드 | 가입, 로그인, 로그아웃, 로그인 복원 | 재접속과 창 포커스 때 다시 읽기 | 서버에 맞춘 시계
제외: 원격 DB 적용 | 로그인과 예약 화면 | 실제 결제
데이터 구조: reservations: seat_id, start_at, end_at, status, pass_id, seat_amount_won | usage_sessions: state, checked_in_at, ends_at, end_reason, net_seated_minutes, charged_minutes | seat_claims: seat_id, member_id, kind, period, state | seat_occupancy: seat_id, start_at, end_at, state | member_signals: revision, stop_revision, stop_reason
기술 선택: 예약과 고정석의 구간을 `private.seat_claims` 표 하나에 모아 배제 제약을 걸었다. 동시에 눌러도 DB가 한 명만 통과시키기 때문이다 | 실시간 알림은 내용 대신 변경 번호만 보낸다. 중복되거나 순서가 바뀐 알림을 번호로 가려낼 수 있기 때문이다
고르지 않은 안: 빈자리인지 먼저 조회한 뒤 저장하는 방법은 두 사람이 동시에 조회하면 둘 다 통과할 수 있어 쓰지 않았다 | 서버에 연결하지 못할 때 데모로 바꾸는 방법은 가짜 예약을 진짜로 믿게 만들어 쓰지 않았다
파일 설명: supabase/migrations/20261228090000_tables.sql = 표, 겹침 제약, 읽기 권한 | supabase/migrations/20261228090100_rules.sql = 요금, 만료 정산, 중복 요청 확인 | supabase/migrations/20261228090200_commands.sql = 자료를 바꾸는 함수 | supabase/migrations/20261228090300_reads.sql = 조회, 관리자 집계, 실시간 설정 | supabase/README.md = 적용 순서와 확인 방법 | src/data/supabase/repositories.ts = 앱의 저장소를 DB 함수에 연결 | src/data/supabase/auth.ts = 로그인과 복원 | src/data/supabase/sync.ts = 실시간 알림과 재접속
한계: 실제 동시 접속과 Realtime은 미확인이다 | 만료 정산은 누군가 조회하거나 변경할 때 실행된다. 늦게 실행돼도 종료 시각과 차감 시간은 같다 | 요금이 앱과 DB 두 곳에 있어 함께 바꿔야 하며, 다르면 테스트가 실패한다
다음 할 일: 사용자 승인 뒤 SQL 4개를 순서대로 적용한다 | 기기 두 대로 같은 자리를 동시에 예약해 본다 | 실제 가입 메일과 로그인을 확인한다

변경 이유: 데모 저장소는 한 탭 안에서만 동작해 여러 기기의 겹치는 예약을 막을 수 없으므로, 서버가 시각, 금액, 권한을 다시 확인하고 DB가 겹침을 거절하게 하려고 바꿨다.
```

## 실제 변경 내역
- `[??]` `src/data/supabase/auth.ts`
- `[??]` `src/data/supabase/client.ts`
- `[M]` `src/data/supabase/index.ts`
- `[??]` `src/data/supabase/repositories.ts`
- `[??]` `src/data/supabase/rpc.ts`
- `[??]` `src/data/supabase/serverClock.ts`
- `[??]` `src/data/supabase/signals.ts`
- `[??]` `src/data/supabase/sync.ts`
- `[??]` `supabase/tests/testDb.ts`
- `[??]` `src/data/supabase/auth.test.ts`
- `[??]` `src/data/supabase/connection.test.ts`
- `[??]` `src/data/supabase/sync.test.ts`
- `[??]` `supabase/tests/access.test.ts`
- `[??]` `supabase/tests/commands.test.ts`
- `[??]` `supabase/tests/parity.test.ts`
- `[??]` `supabase/README.md`
- `[??]` `supabase/migrations/20261228090000_tables.sql`
- `[??]` `supabase/migrations/20261228090100_rules.sql`
- `[??]` `supabase/migrations/20261228090200_commands.sql`
- `[??]` `supabase/migrations/20261228090300_reads.sql`

```text
src/data/supabase/index.ts | 63 ++++++++++++++++++++++++++++++++++++++++------
 1 file changed, 56 insertions(+), 7 deletions(-)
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

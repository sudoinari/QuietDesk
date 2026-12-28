# PROMPT23 - 전체 검증과 성능 — 프롬프트·실행 상세 로그 (2026-12-28 13:06:52)

## 원본 지시
```text
[대회 23/24] 전체 검증과 성능
- 깨끗한 폴더에서 npm ci와 npm run check를 실행한다. Playwright로 핵심 흐름, 권한 차단, WebGL 없는 예약, 3D 자원 누수, 320px 넘침을 확인한다. 실행 환경이 막히면 사용자가 실행할 명령을 남기고 미실행으로 적는다. - 초기 번들 크기, 3D 지연 로딩, 그리기 호출 수, 정지 상태의 렌더 여부를 잰다. - 원격 DB가 승인되어 적용됐으면 독립 브라우저 3개 이상에서 같은 좌석 동시 예약이 한 건만 성공하는지, 상태 변경이 서로 반영되는지 확인한다. 적용되지 않았으면 미확인으로 적는다. 검증한 기기 수와 조건을 기록한다. - 전체 회귀는 한 번 실행하고 실패한 항목만 고쳐 다시 실행한다.
   - 15, 19, 20단계(예약·결제, 소음 제어 체험, 소음 지도)는 가벼운 모델이 만들었다. 이 화면들의 동작, 계산, 문구, 접근성을 특히 꼼꼼히 확인하고 틀린 곳을 고친다. 재지 않은 값은 '예시 값'으로 표시한다.
```

## 라우팅 결정 및 사유
- 모드: `auto`
- 담당 워커: `opus`
- 모델: `claude-opus-5-6`
- 추론 강도: `medium`
- 작업 복잡도: `complex`
- 라우팅 사유: 마감 때문에 추론 강도를 낮춤

## 실제 워커 프롬프트
```text
전체 검증과 성능
- 깨끗한 폴더에서 npm ci와 npm run check를 실행한다. Playwright로 핵심 흐름, 권한 차단, WebGL 없는 예약, 3D 자원 누수, 320px 넘침을 확인한다. 실행 환경이 막히면 사용자가 실행할 명령을 남기고 미실행으로 적는다. - 초기 번들 크기, 3D 지연 로딩, 그리기 호출 수, 정지 상태의 렌더 여부를 잰다. - 원격 DB가 승인되어 적용됐으면 독립 브라우저 3개 이상에서 같은 좌석 동시 예약이 한 건만 성공하는지, 상태 변경이 서로 반영되는지 확인한다. 적용되지 않았으면 미확인으로 적는다. 검증한 기기 수와 조건을 기록한다. - 전체 회귀는 한 번 실행하고 실패한 항목만 고쳐 다시 실행한다.
   - 15, 19, 20단계(예약·결제, 소음 제어 체험, 소음 지도)는 가벼운 모델이 만들었다. 이 화면들의 동작, 계산, 문구, 접근성을 특히 꼼꼼히 확인하고 틀린 곳을 고친다. 재지 않은 값은 '예시 값'으로 표시한다.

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

[Project Memory]
Unresolved:
- [unsafe] native/fft/fft.test.ts:1: child_process usage
Recent:
- [FAIL] [대회 15/24] 예약, 이용권, 모의 결제, 로그인 화면 - 예약은 한 화면이다. PC는 왼쪽에 2D와 3D 지도, 오른쪽에 착석 시점과 시간, 금액, 스피커 옵션을 둔다. 모바일은 2D에서 고르면 착석 시점이 (helium/gemini-helium/high)
- [PASS] [대회 15/24] 예약, 이용권, 모의 결제, 로그인 화면 - 예약은 한 화면이다. PC는 왼쪽에 2D와 3D 지도, 오른쪽에 착석 시점과 시간, 금액, 스피커 옵션을 둔다. 모바일은 2D에서 고르면 착석 시점이 (helium/gemini-helium/high)
- [PASS] [대회 19/24] 소음 제어 체험과 스피커 화면 - 누구나 보는 영역: 제품 소개, 스피커 3D의 외형·단면·분해·부품 설명, 합성 파형으로 보는 원본·역위상·합성 그래프, 주파수·진폭·위상·지연 조절, 10초 미 (helium/gemini-helium/high)
- [FAIL] [대회 20/24] 실측 소음 지도와 좌석 추천 - 같은 기기, 비슷한 조건의 실측만 비교한다. 최근 시각, 표본 수, 변동성, 돌발음 빈도를 보여준다. 실측이 없는 자리는 회색이고 다른 자리의 값을 복사하지 않는다 (helium/gemini-helium/high)
- [FAIL] [대회 20/24] 실측 소음 지도와 좌석 추천 - 같은 기기, 비슷한 조건의 실측만 비교한다. 최근 시각, 표본 수, 변동성, 돌발음 빈도를 보여준다. 실측이 없는 자리는 회색이고 다른 자리의 값을 복사하지 않는다 (helium/gemini-helium/high)
- [PASS] [대회 20/24] 실측 소음 지도와 좌석 추천 - 같은 기기, 비슷한 조건의 실측만 비교한다. 최근 시각, 표본 수, 변동성, 돌발음 빈도를 보여준다. 실측이 없는 자리는 회색이고 다른 자리의 값을 복사하지 않는다 (helium/gemini-helium/high)
- [PASS] [대회 21/24] 통합 지금까지의 통합 요청을 모아 처리한다. 이미 동작하는 부분을 다시 만들지 않는다. - 홈에 스피커와 공간 3D를 연결한다. 예약, 내 좌석, 체험, 소음 지도, 추천, 이동이 같은 좌석과 권 (opus/claude-opus-5-6/high)
- [PASS] [대회 22/24] 화면 품질과 접근성 실제 브라우저 화면을 보고 확인된 문제만 고친다. 새 기능을 넣지 않는다. - 다섯 메뉴와 내 좌석, 연구 화면을 320, 390, 768, 1024, 1440px와 가로 방향 (opus/claude-opus-5-6/medium)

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
전체 검증을 마쳤고, 실행한 검사는 모두 통과했습니다. 깨끗한 폴더의 `npm ci`와 원격 DB 동시 예약은 확인하지 못했습니다.

**고친 것**
- `src/pages/booking/Booking.tsx`: 이용권으로 앉고 스피커만 결제하면 완료 안내에 "모의 결제 1,000원"만 나와 이용권을 쓴 사실이 빠졌습니다. 이제 "이용권 사용 · 스피커 모의 결제 1,000원"으로 나옵니다.
- `src/pages/booking/booking.test.tsx`: 위 문구를 확인하는 테스트 1건을 더했습니다.
- `e2e/verify.spec.ts`(새 파일): 권한 차단, WebGL 없는 예약, 3D 지연 로딩, 자원 누수를 배포용 빌드에서 확인하는 검사 4건입니다.

15, 19, 20단계는 화면 코드와 추천·파형 계산을 읽고, 주요 화면을 320px와 1440px 사진으로 봤습니다. 위 문구 말고는 고칠 오류를 찾지 못했습니다.

**검사 결과**

| 검사 | 결과 |
| --- | --- |
| typecheck, lint | 통과 |
| 단위·화면 테스트 | 582건 통과 |
| build | 통과. 3D 묶음이 500kB를 넘는다는 경고 1건 |
| e2e | 37건 통과. 320px 전체 화면 넘침 0 포함 |

처음 전체 회귀도 실패가 없었습니다(단위 581건, e2e 33건). 코드를 고친 뒤 전체를 한 번 더 돌린 결과가 위 표입니다.

**성능** (데모 모드 빌드, Chromium, 이 컴퓨터 1대)

| 항목 | 측정값 |
| --- | --- |
| 홈 첫 JS | 322,580바이트(압축 전), 3D 코드 없음 |
| 스피커 3D를 누른 뒤 추가 JS | 560,216바이트(압축 전) |
| 프레임당 그리기 호출 | 홈 스피커 최대 66번, 분해 화면 95번, 예약 공간 최대 22번 |
| 정지 1초 동안 렌더 | 0번 |
| 예약 공간 3D를 3번 연 뒤 남은 WebGL 화면 | 0개 |

**미실행·미확인**
- 깨끗한 폴더의 `npm ci`는 여기서 npm을 쓸 수 없어 미실행입니다. 커밋한 뒤 저장소 폴더에서 실행해 주세요.
  `git clone . ../quietdesk-clean && cd ../quietdesk-clean && npm ci && npm run check && npx playwright install chromium && npm run test:e2e`
- 원격 DB는 적용 기록이 없어 독립 브라우저 3개의 동시 예약과 기기 간 반영은 미확인입니다(검증한 기기 0대). 메모리 DB의 겹침 거절과 데모 모드 두 탭의 동시 예약만 통과했습니다.
- 서버 모드의 번들 크기는 재지 않았습니다.
- PENDING: 실제 휴대전화·태블릿·키오스크, 실제 마이크와 스피커, 스크린리더 확인.

통합 요청: 없음.

한 줄 소개: 예약부터 외출까지의 흐름, 권한, 3D 성능을 배포용 빌드에서 자동으로 확인하는 검사를 갖췄다.
문제: 이용권으로 앉고 스피커만 결제한 회원은 예약 완료 안내에서 이용권을 쓴 사실을 볼 수 없었다.
상황: 충전권으로 2시간을 예약하며 스피커를 빌린다 | WebGL이 없는 320px 화면에서 예약한다 | 스피커를 빌리지 않고 체험 화면 주소를 직접 연다
근거: QuietDesk-Batch-Final.md 23단계 지시, 단위·화면 테스트 582건과 e2e 37건의 통과 결과, e2e/verify.spec.ts의 측정값이다.
핵심 시나리오: 50시간 충전권과 스피커를 골라 A01을 예약한다 → 모의 결제 1,000원을 승인한다 → 완료 안내에 "이용권 사용 · 스피커 모의 결제 1,000원"이 나온다
만든 기능: 예약 완료 안내의 이용권·스피커 결제 구분 | 권한 차단 검사 | WebGL 없는 320px 예약 검사 | 3D 지연 로딩·그리기 호출·정지 렌더 측정 | 3D 자원 누수 검사
제외: 원격 DB 동시 예약 검증 | 깨끗한 폴더의 npm ci | 실제 기기 검증
화면 흐름: 계정 → 좌석 예약 → 모의 결제 확인 → 예약 완료 → 내 좌석 → 소음 제어 체험
기술 선택: Playwright로 배포용 빌드를 열고 WebGL 그리기 명령을 세었다. 앱 코드에 측정용 코드를 넣지 않아도 되기 때문이다.
고르지 않은 안: 프레임 시간을 합격 기준으로 쓰지 않았다. 컴퓨터마다 달라져 같은 코드도 실패할 수 있기 때문이다.
파일 설명: e2e/verify.spec.ts = 권한, WebGL 없는 예약, 3D 성능과 누수를 확인한다 | src/pages/booking/Booking.tsx = 예약 완료 안내에 이용권과 스피커 결제를 함께 적는다 | src/pages/booking/booking.test.tsx = 완료 안내 문구와 결제 금액을 확인한다
한계: 원격 DB의 동시 예약과 기기 간 반영은 미확인이다 | 측정은 컴퓨터 1대의 Chromium에서만 했다 | 3D 묶음은 압축 전 556.69kB라 처음 열 때 내려받는 시간이 필요하다
다음 할 일: 사용자가 깨끗한 폴더에서 npm ci와 전체 검사를 실행한다 | 원격 DB 적용을 승인하면 독립 브라우저 3개로 동시 예약을 확인한다 | 실제 휴대전화와 키오스크에서 화면을 확인한다

변경 이유: 이용권과 스피커 결제를 함께 쓴 예약의 완료 안내가 이용권 사용을 빠뜨렸고, 권한 차단과 3D 성능을 배포용 빌드에서 확인할 자동 검사가 없었기 때문이다.
```

## 실제 변경 내역
- `[M]` `src/pages/booking/Booking.tsx`
- `[??]` `e2e/verify.spec.ts`
- `[M]` `src/pages/booking/booking.test.tsx`

```text
src/pages/booking/Booking.tsx      |  9 +++++++--
 src/pages/booking/booking.test.tsx | 16 ++++++++++++++++
 2 files changed, 23 insertions(+), 2 deletions(-)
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

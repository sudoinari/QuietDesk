# PROMPT22 - 화면 품질과 접근성 — 프롬프트·실행 상세 로그 (2026-12-28 12:57:12)

## 원본 지시
```text
[대회 22/24] 화면 품질과 접근성
실제 브라우저 화면을 보고 확인된 문제만 고친다. 새 기능을 넣지 않는다. - 다섯 메뉴와 내 좌석, 연구 화면을 320, 390, 768, 1024, 1440px와 가로 방향에서 찍는다. 겹침, 잘림, 여백, 글자 위계, 버튼 크기, 명암, 포커스 순서, 스크린리더 라벨, 움직임 줄이기, 로딩·빈·실패 상태를 확인한다. - 로고, 색, 버튼, 선택 상태를 모든 화면에서 통일한다. 카드와 설명 문구가 많은 곳을 줄인다. - 고친 화면은 전후를 같은 크기로 비교한다.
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
화면 품질과 접근성
실제 브라우저 화면을 보고 확인된 문제만 고친다. 새 기능을 넣지 않는다. - 다섯 메뉴와 내 좌석, 연구 화면을 320, 390, 768, 1024, 1440px와 가로 방향에서 찍는다. 겹침, 잘림, 여백, 글자 위계, 버튼 크기, 명암, 포커스 순서, 스크린리더 라벨, 움직임 줄이기, 로딩·빈·실패 상태를 확인한다. - 로고, 색, 버튼, 선택 상태를 모든 화면에서 통일한다. 카드와 설명 문구가 많은 곳을 줄인다. - 고친 화면은 전후를 같은 크기로 비교한다.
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

[Relevant Skills — load only if needed]
- ui-ux-pro-max: UI/UX intelligence: styles, palettes, typography, UX guidelines, accessibility, charts, stacks

[UI/UX Policy] Use ui-ux-pro-max local data only; GetDesign.md references require user approval; do not overwrite existing MASTER.md or use --force.

[Project Memory]
Unresolved:
- [unsafe] native/fft/fft.test.ts:1: child_process usage
Recent:
- [FAIL] [대회 15/24] 예약, 이용권, 모의 결제, 로그인 화면 - 예약은 한 화면이다. PC는 왼쪽에 2D와 3D 지도, 오른쪽에 착석 시점과 시간, 금액, 스피커 옵션을 둔다. 모바일은 2D에서 고르면 착석 시점이 (helium/gemini-helium/high)
- [FAIL] [대회 15/24] 예약, 이용권, 모의 결제, 로그인 화면 - 예약은 한 화면이다. PC는 왼쪽에 2D와 3D 지도, 오른쪽에 착석 시점과 시간, 금액, 스피커 옵션을 둔다. 모바일은 2D에서 고르면 착석 시점이 (helium/gemini-helium/high)
- [PASS] [대회 15/24] 예약, 이용권, 모의 결제, 로그인 화면 - 예약은 한 화면이다. PC는 왼쪽에 2D와 3D 지도, 오른쪽에 착석 시점과 시간, 금액, 스피커 옵션을 둔다. 모바일은 2D에서 고르면 착석 시점이 (helium/gemini-helium/high)
- [PASS] [대회 19/24] 소음 제어 체험과 스피커 화면 - 누구나 보는 영역: 제품 소개, 스피커 3D의 외형·단면·분해·부품 설명, 합성 파형으로 보는 원본·역위상·합성 그래프, 주파수·진폭·위상·지연 조절, 10초 미 (helium/gemini-helium/high)
- [FAIL] [대회 20/24] 실측 소음 지도와 좌석 추천 - 같은 기기, 비슷한 조건의 실측만 비교한다. 최근 시각, 표본 수, 변동성, 돌발음 빈도를 보여준다. 실측이 없는 자리는 회색이고 다른 자리의 값을 복사하지 않는다 (helium/gemini-helium/high)
- [FAIL] [대회 20/24] 실측 소음 지도와 좌석 추천 - 같은 기기, 비슷한 조건의 실측만 비교한다. 최근 시각, 표본 수, 변동성, 돌발음 빈도를 보여준다. 실측이 없는 자리는 회색이고 다른 자리의 값을 복사하지 않는다 (helium/gemini-helium/high)
- [PASS] [대회 20/24] 실측 소음 지도와 좌석 추천 - 같은 기기, 비슷한 조건의 실측만 비교한다. 최근 시각, 표본 수, 변동성, 돌발음 빈도를 보여준다. 실측이 없는 자리는 회색이고 다른 자리의 값을 복사하지 않는다 (helium/gemini-helium/high)
- [PASS] [대회 21/24] 통합 지금까지의 통합 요청을 모아 처리한다. 이미 동작하는 부분을 다시 만들지 않는다. - 홈에 스피커와 공간 3D를 연결한다. 예약, 내 좌석, 체험, 소음 지도, 추천, 이동이 같은 좌석과 권 (opus/claude-opus-5-6/high)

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
22단계 화면 품질 점검을 마쳤다. 화면을 찍어 확인한 문제만 고쳤고, 마지막 수정까지 넣은 상태에서 테스트와 e2e가 모두 통과했다. 커밋은 하지 않았다.

## 바꾼 것과 이유
**소음 지도** (`src/pages/noise-map/`)
- 합성 예시는 최근 한 건의 값인데 '평균'이라고 적혀 있어 '최근 한 건'으로 고쳤다. 예시 좌석에 붙던 실제 예약 상태도 뺐다.
- 내 고정석이 '시간 겹침'으로 나오던 것을 '빈자리'로 바로잡았다.
- 예약 화면은 48시간 안의 시작 시각만 받는데 지도는 더 늦은 시각도 추천했다. 이제 "지금부터 48시간 안의 시작 시각을 골라 주세요."라고 알린다.

**소음 제어 체험** (`src/pages/experience/`, `src/audio/`)
- 역위상 진폭이 너무 커서 소리가 커질 때도 위상 탓으로만 설명하던 문구를 고쳤다.
- 연령 버튼에 dBA 단위를 붙이고, 버튼 하나만 다음 줄로 떨어지던 배치를 고쳤다.
- 집중 사운드 버튼을 공용 버튼으로 바꾸고 제목 단계를 맞췄다.
- 슬라이더의 누르는 높이를 44px로, 라디오·체크박스를 20px로 키웠다.

**예약과 이용권** (`src/pages/booking/`, `src/pages/passes/`)
- 아래 요약의 금액과 버튼 높이를 맞추고, 1024px보다 좁은 화면의 좌석 상태 글자를 키웠다.
- 시간권의 '30일권'은 30일 기간권과 헷갈려 '유효 30일'로 바꿨다.

**연구 화면** (`src/pages/research/space/`)
- 첫 계산 중에 나오던 '준비 중'을 '음파를 계산하고 있습니다.'로 바꾸고, 지도 자리를 미리 비워 조작부가 밀리지 않게 했다.

**공통** (`src/styles/controls.css` 등)
- 네 화면의 전환 버튼을 `qd-segment` 하나로 통일했고, 연구 화면도 같은 모양에 맞췄다.
- 예약, 체험, 소음 지도, 연구, 내 좌석, 내역, 출입증, 관리 화면의 제목 크기나 위 여백을 맞췄다.

## 실행한 검사
| 검사 | 기댓값 | 결과 |
|---|---|---|
| typecheck, lint | 오류 0건 | 통과 |
| test | 전부 통과 | 581건 통과. 첫 실행에서 1건 실패했는데, 연령 버튼 이름의 띄어쓰기 기댓값을 고친 뒤 통과했다 |
| e2e | 전부 통과 | 33건 통과 |
| shot, 11개 경로 × 5폭 | 가로 넘침 없음 | 55장 모두 넘침 없음 |

가로 방향(844×390)은 새로 만든 `e2e/quality.spec.ts`가 320×700, 1440×900과 함께 찍는다. 빌드는 shot과 e2e 안에서 성공했고, 500kB가 넘는 파일이 있다는 경고가 남아 있다.

## 미확인
- **전후 비교:** 같은 크기로 찍어 봤지만, 고치기 전 캡처는 검사가 다시 돌 때 지워져 나란히 둔 파일은 없다.
- **캡처 확인 범위:** 고친 뒤 직접 열어 본 것은 예약, 이용권, 체험, 소음 지도, 연구 화면의 주요 폭이다. 나머지는 자동 검사로만 확인했다.
- **명암:** 눈으로만 봤고 명암비는 재지 않았다.
- **초점 순서:** 소음 지도의 좁은 화면에서 초점이 보이는 순서대로 가게 한 설정은 브라우저에서 확인하지 못했다.
- **PENDING:** 실제 휴대전화와 스크린리더 확인은 사람이 해야 한다.

## 통합 요청
- `src/pages/my-seat/tmpPreview.ts`와 `src/app/ComingSoon.tsx`는 쓰이지 않는 것으로 보인다. 내가 만든 파일이 아니라 지우지 않았으니 삭제 여부를 정해 달라.

한 줄 소개: 모든 화면의 선택 버튼과 제목을 통일하고, 소음 지도와 체험 화면의 틀린 표시를 바로잡았다.
문제: 화면마다 선택 버튼 모양과 제목 크기가 달랐고, 소음 지도는 합성 예시 한 건을 '평균'으로, 내 고정석을 '시간 겹침'으로 잘못 보여 줬다.
상황: 320px 휴대전화에서 좌석 상태 글자를 읽을 때 | 고정석 회원이 소음 지도에서 자기 자리를 볼 때 | 사흘 뒤 시각으로 좌석 추천을 받으려 할 때
근거: 고치기 전 화면을 320, 390, 768, 1024, 1440px와 가로 방향 844×390에서 찍어 확인한 문제만 고쳤다.
핵심 시나리오: 소음 지도를 연다 → 예약 시작을 48시간보다 뒤로 고른다 → 고를 수 있는 범위를 안내받는다 → 시각을 고친다 → 이용 시간 내내 빈자리를 확인한다
만든 기능: 공용 전환 버튼 모양 `qd-segment` | 48시간 범위 안내 | 연령 버튼의 dBA 단위 | 세 가지 화면 크기의 자동 촬영 검사
제외: 새 화면과 새 기능 | 실제 음압 측정 | 원격 DB 변경과 배포
화면 흐름: 좌석 예약 → 내 좌석 → 소음 제어 체험 → 소음 지도 → 좌석 이동
기술 선택: 전환 버튼 모양을 `controls.css` 한곳에 두어 예약, 이용권, 체험, 소음 지도가 함께 쓴다.
고르지 않은 안: 예약 화면의 48시간 제한을 늘리는 대신 소음 지도의 입력 범위를 예약 화면에 맞췄다.
파일 설명: src/styles/controls.css = 공용 버튼과 전환 버튼의 모양을 정한다 | src/pages/noise-map/index.tsx = 소음 기록과 빈자리, 추천을 한 화면에 모은다 | src/pages/noise-map/VisitTime.tsx = 예약 시작과 이용 시간을 받고 범위를 검사한다 | src/pages/experience/WaveLab.tsx = 원본과 역위상, 합친 파형을 계산해 그린다 | e2e/quality.spec.ts = 세 가지 화면 크기로 주요 상태를 찍고 넘침과 이름 없는 버튼을 찾는다
한계: 명암비를 수치로 재지 않았다 | 실제 휴대전화와 스크린리더로 확인하지 않았다 | 1024px 전체 지도의 좌석 상태 글자는 자리가 좁아 여전히 작다
다음 할 일: 실제 기기와 스크린리더로 확인한다 | 쓰지 않는 파일 두 개의 삭제 여부를 정한다
변경 이유: 화면마다 다른 선택 표시와 소음 지도·체험 화면의 틀린 문구 때문에 사용자가 상태를 잘못 읽는 문제를 없애려고 바꿨다.
```

## 실제 변경 내역
- `[M]` `src/audio/mic/MicPanel.tsx`
- `[M]` `src/audio/sound/SoundPanel.tsx`
- `[M]` `src/pages/admin/index.tsx`
- `[M]` `src/pages/booking/Booking.tsx`
- `[M]` `src/pages/booking/SeatMap.tsx`
- `[M]` `src/pages/booking/SeatPicker.tsx`
- `[M]` `src/pages/booking/index.tsx`
- `[M]` `src/pages/experience/SpeakerStory.tsx`
- `[M]` `src/pages/experience/WaveLab.tsx`
- `[M]` `src/pages/experience/index.tsx`
- `[M]` `src/pages/extras/index.tsx`
- `[M]` `src/pages/history/index.tsx`
- `[M]` `src/pages/my-seat/index.tsx`
- `[M]` `src/pages/noise-map/SeatMap.tsx`
- `[M]` `src/pages/noise-map/Suggestions.tsx`
- `[M]` `src/pages/noise-map/VisitTime.tsx`
- `[M]` `src/pages/noise-map/index.tsx`
- `[M]` `src/pages/passes/index.tsx`
- `[M]` `src/pages/research/space/index.tsx`
- `[??]` `e2e/quality.spec.ts`
- `[M]` `src/pages/experience/experience.test.tsx`
- `[M]` `src/pages/noise-map/noise-map.test.tsx`
- `[M]` `src/pages/research/space/space.test.tsx`
- `[M]` `src/pages/experience/experience.css`
- `[M]` `src/pages/noise-map/noise-map.css`
- `[M]` `src/pages/research/space/space.css`
- `[M]` `src/styles/controls.css`

```text
src/audio/mic/MicPanel.tsx               | 12 ++++----
 src/audio/sound/SoundPanel.tsx           | 35 ++++++++++-------------
 src/pages/admin/index.tsx                |  2 +-
 src/pages/booking/Booking.tsx            |  2 +-
 src/pages/booking/SeatMap.tsx            |  2 +-
 src/pages/booking/SeatPicker.tsx         |  4 +--
 src/pages/booking/index.tsx              |  2 +-
 src/pages/experience/SpeakerStory.tsx    |  8 +++---
 src/pages/experience/WaveLab.tsx         |  6 ++--
 src/pages/experience/experience.css      | 48 ++++++++++++--------------------
 src/pages/experience/experience.test.tsx |  6 +++-
 src/pages/experience/index.tsx           |  4 +--
 src/pages/extras/index.tsx               |  2 +-
 src/pages/history/index.tsx              |  2 +-
 src/pages/my-seat/index.tsx              |  2 +-
 src/pages/noise-map/SeatMap.tsx          | 19 ++++++++-----
 src/pages/noise-map/Suggestions.tsx      |  2 +-
 src/pages/noise-map/VisitTime.tsx        | 16 +++++++----
 src/pages/noise-map/index.tsx            | 41 ++++++++++++++-------------
 src/pages/noise-map/noise-map.css        | 18 ++----------
 src/pages/noise-map/noise-map.test.tsx   | 28 ++++++++++++++++++-
 src/pages/passes/index.tsx               |  8 +++---
 src/pages/research/space/index.tsx       |  4 ++-
 src/pages/research/space/space.css       |  8 ++++--
 src/pages/research/space/space.test.tsx  |  4 +--
 src/styles/controls.css                  | 32 ++++++++++++++++++++-
 26 files changed, 181 insertions(+), 136 deletions(-)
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

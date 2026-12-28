# PROMPT8 - 디자인 시스템, 로고, 홈 — 프롬프트·실행 상세 로그 (2026-12-28 09:45:14)

## 원본 지시
```text
[대회 8/24] 디자인 시스템, 로고, 홈
- 색, 글자, 간격, 그림자, 포커스, 버튼, 입력, 선택과 불가 상태를 토큰과 컴포넌트로 만든다. 오프화이트, 차콜, 딥 그린, 원목 톤이다. 큰 글자와 넉넉한 여백으로 위계를 만들고 같은 모양의 카드 반복을 피한다. - AGENTS.md의 간결한 로고를 벡터로 다시 그린다. 선 하나와 점 하나를 넘기지 않는다. 전체 로고, 글자 없는 심볼, 가로형 헤더, 파비콘을 만든다. 작은 크기에서는 글자를 빼고 선과 점을 굵게 한다. 16px에서도 책 모양 선과 붉은 점이 구분되어야 한다. 헤더 로고를 누르면 상태를 유지한 채 홈으로 간다. - 홈의 첫 화면은 좌석 예약이 가장 큰 행동이다. 이용 중이면 내 좌석으로 바뀐다. 그 아래에 스피커 소개와 공간 둘러보기 자리를 만든다. 3D가 연결되기 전에는 정적 자리임을 표시하고 실제 3D라고 하지 않는다. 검증: 실제 브라우저 화면을 320, 390, 768, 1440px에서 찍어 겹침, 잘림, 명암, 포커스를 확인한다. [requires: docs/design/brand/logo.png]
```

## 라우팅 결정 및 사유
- 모드: `auto`
- 담당 워커: `astra`
- 모델: `gpt-6.3-astra`
- 추론 강도: `high`
- 작업 복잡도: `complex`
- 라우팅 사유: 배치에서 지정한 모델: astra

## 실제 워커 프롬프트
```text
디자인 시스템, 로고, 홈
- 색, 글자, 간격, 그림자, 포커스, 버튼, 입력, 선택과 불가 상태를 토큰과 컴포넌트로 만든다. 오프화이트, 차콜, 딥 그린, 원목 톤이다. 큰 글자와 넉넉한 여백으로 위계를 만들고 같은 모양의 카드 반복을 피한다. - AGENTS.md의 간결한 로고를 벡터로 다시 그린다. 선 하나와 점 하나를 넘기지 않는다. 전체 로고, 글자 없는 심볼, 가로형 헤더, 파비콘을 만든다. 작은 크기에서는 글자를 빼고 선과 점을 굵게 한다. 16px에서도 책 모양 선과 붉은 점이 구분되어야 한다. 헤더 로고를 누르면 상태를 유지한 채 홈으로 간다. - 홈의 첫 화면은 좌석 예약이 가장 큰 행동이다. 이용 중이면 내 좌석으로 바뀐다. 그 아래에 스피커 소개와 공간 둘러보기 자리를 만든다. 3D가 연결되기 전에는 정적 자리임을 표시하고 실제 3D라고 하지 않는다. 검증: 실제 브라우저 화면을 320, 390, 768, 1440px에서 찍어 겹침, 잘림, 명암, 포커스를 확인한다. [requires: docs/design/brand/logo.png]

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
- writing-for-agents: Authoring skills/AGENTS.md/CLAUDE.md
- ui-ux-pro-max: UI/UX intelligence: styles, palettes, typography, UX guidelines, accessibility, charts, stacks

[UI/UX Policy] Use ui-ux-pro-max local data only; GetDesign.md references require user approval; do not overwrite existing MASTER.md or use --force.

[Project Memory]
Unresolved:
- [unsafe] native/fft/fft.test.ts:1: child_process usage
Recent:
- [PASS] [대회 1/24] 프로젝트 골격과 공용 계약 React, TypeScript strict, Vite, Tailwind 앱을 만든다. 이후 작업이 서로 다른 폴더에서 동시에 진행되므로 이 작업이 공용 파일을 모두 확정 (opus/claude-opus-5-6/high)
- [PASS] [대회 3/24] 50석 공용 좌석 모델 2D, 3D, 1인칭, 예약, 소음 계산이 함께 쓰는 좌석과 공간 데이터를 만든다. 단위는 미터다. - 좌석마다 ID, 종류, x, z, 바라보는 방향, 책상 크기, 앉은 눈 (opus/claude-opus-5-6/high)
- [PASS] [대회 6/24] 음량 계산과 C++ FFT - 정규화된 입력의 RMS = sqrt(mean(x²)), dBFS = 20log10(RMS). 무음은 따로 표시한다. 10초와 60초 평균은 샘플 수를 반영한 제곱 평균 (opus/claude-opus-5-6/high)
- [PASS] [대회 9/24] 스피커 3D 초안 AGENTS.md의 스피커 설명과 `docs/design/speaker/`의 렌더를 보고 Three.js 기하로 직접 만든다. 외부 모델 파일을 쓰지 않는다. - 부품마다 ID, (astra/gpt-6.3-astra/high)
- [PASS] [대회 2/24] 요금과 이용권 규칙 AGENTS.md의 확정 요금만 쓰는 카탈로그와 순수 함수를 만든다. UI는 만들지 않는다. - 시간 요금, 스피커 요금, 이용권 구매, 잔액, 만료, 차감, 정산. 충전권은 외 (opus/claude-sonnet-5-6/xhigh)
- [PASS] [대회 4/24] 공용 DB, 인증, 실시간 동기화 버전이 있는 SQL 마이그레이션과 Supabase 저장소 구현을 만든다. 원격 DB에는 적용하지 않는다. 적용할 SQL과 순서를 문서로 남겨 사용자가 승인한 뒤 실 (opus/claude-opus-5-6/high)
- [PASS] [대회 5/24] 입실, 외출, 연장, 이동, 퇴실 상태 전이 입실 전, 이용 중, 외출 중, 퇴실, 만료 상태를 순수 함수로 관리한다. UI와 저장은 다루지 않는다. - 외출과 복귀 마감, 50분 알림, 종료 직전 (opus/claude-opus-5-6/high)
- [PASS] [대회 7/24] 역위상 상쇄와 여러 좌석의 음파 계산 선생님 피드백(소음의 파장이 움직이는 방향, 모든 자리에서 생기는 소음, 파장의 모습)에 답하는 핵심 계산 모듈이다. UI는 만들지 않는다. - 1차원: x = (astra/gpt-6.3-astra/high)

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
```

## 워커 응답
```text
**디자인 시스템·로고·홈 구현을 완료했습니다.**

- Chromium에서 320·390·768·1024·1440px 화면을 촬영하고 겹침, 잘림, 가로 스크롤이 없음을 확인했습니다.
- 예약 버튼 명암비 5.49:1, 포커스 명암비 7.33:1을 확인했습니다.
- 16px 파비콘에서 책 모양과 붉은 점이 구분됩니다.
- 관련 테스트 4건, ESLint, 변경 범위 타입 검사, 보안 점검을 통과했습니다.
- 새 의존성 설치와 커밋은 하지 않았습니다.

**통합 요청**  
예약·내 좌석·소음 제어 체험의 목적지 화면은 현재 준비 중입니다. 후속 단계에서 실제 기능과 3D를 연결해야 합니다.

한 줄 소개: JUNGSAN STUDY의 공통 디자인 시스템과 이용 상태에 따라 달라지는 홈을 만들었다.  
문제: 학생이 자습실 홈에서 예약과 현재 이용 중인 좌석을 쉽게 찾아야 한다.  
핵심 시나리오: 홈 방문 → 좌석 예약하기 → 입실 → 홈 복귀 → 내 좌석으로 이동한다.  
만든 기능: 반응형 홈, 로고 4종, 공용 버튼과 입력, 선택·불가 상태, 좌석 유형별 안내를 구현했다.  
근거: Chromium 5개 화면 폭과 입실·외출 상태 유지 테스트로 확인했다.  
기술 선택: SVG로 로고와 정적 그림을 직접 작성하고 CSS 토큰으로 색과 간격을 통일했다.  
파일 설명: src/ui는 공용 컴포넌트, src/styles는 디자인 토큰, public/brand는 로고, src/pages/home은 홈 화면과 테스트를 담당한다.  
한계: 스피커와 공간은 정적 이미지이며 3D 연결은 준비 중이다.  
변경 이유: 학생이 화면 크기와 이용 상태에 관계없이 필요한 좌석 기능을 바로 찾을 수 있도록 했다.
```

## 실제 변경 내역
- `[M]` `src/pages/home/index.tsx`
- `[M]` `src/ui/BrandLogo.tsx`
- `[??]` `src/ui/Controls.tsx`
- `[??]` `src/ui/index.ts`
- `[??]` `src/pages/home/home.test.tsx`
- `[??]` `src/ui/Controls.test.tsx`
- `[??]` `src/pages/home/home.css`
- `[??]` `src/styles/controls.css`
- `[M]` `src/styles/index.css`
- `[M]` `public/brand/favicon.svg`
- `[??]` `public/brand/logo.svg`
- `[??]` `public/brand/symbol.svg`
- `[??]` `src/pages/home/carrel.svg`
- `[??]` `src/pages/home/speaker.svg`
- `[??]` `src/pages/home/study.svg`

```text
public/brand/favicon.svg |   7 ++--
 src/pages/home/index.tsx | 102 ++++++++++++++++++++++++++++++++++++++++++++++-
 src/styles/index.css     |  34 +++++++++++++++-
 src/ui/BrandLogo.tsx     |  33 ++++++++-------
 4 files changed, 152 insertions(+), 24 deletions(-)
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

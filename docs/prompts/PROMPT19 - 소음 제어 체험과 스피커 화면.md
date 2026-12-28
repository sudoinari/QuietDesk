# PROMPT19 - 소음 제어 체험과 스피커 화면 — 프롬프트·실행 상세 로그 (2026-12-28 12:06:51)

## 원본 지시
```text
[대회 19/24] 소음 제어 체험과 스피커 화면
- 누구나 보는 영역: 제품 소개, 스피커 3D의 외형·단면·분해·부품 설명, 합성 파형으로 보는 원본·역위상·합성 그래프, 주파수·진폭·위상·지연 조절, 10초 미리듣기. 스크롤 분해 연출은 일반 스크롤을 막지 않는다. - 연령 버튼 5개를 둔다: 10세 이하 75, 11~19세 75, 20~40세 80, 41~60세 80, 61세 이상 75(dBA, 주 40시간 기준 설계 목표). 누르면 목표값을 보여 주고 미리듣기 음량의 최대치를 바꾼다. 80은 앱의 기본 최대치, 75는 그보다 5dB 낮은 값(진폭 0.56배)이다. 처음 선택은 75다. - 스피커 설명 바로 아래에 제품 설명처럼 작은 회색 글씨로 다음 문장을 적는다: "연령 버튼의 값은 WHO·ITU 안전 청취 기준(ITU-T H.870: 주 40시간에 성인 80dBA, 어린이 등 민감군 75dBA)을 바탕으로 정한 설계 목표입니다. 이 기준은 개인 음향기기용이라 책상 스피커에 그대로 적용되는 법정 기준은 아닙니다. 61세 이상의 75dBA는 법정 기준이 아니라 팀이 더 낮게 잡은 값입니다. 반대 위상 소리는 없애려는 소음과 비슷한 크기로 만들지만 위상이 어긋나면 오히려 커질 수 있어 출력 상한과 자동 차단이 필요합니다. 이 화면은 개념 시연이며 귀에 닿는 실제 음압을 측정하거나 제한하지 않습니다." 회색이어도 본문 배경과 명암비 4.5:1 이상을 지킨다. - 회색 설명 아래에 출처를 작은 링크로 적는다. `docs/research/safety-sources.md`에 있는 출처만 쓴다. WHO·ITU(H.870), 국내 기관(환경부, 질병관리청, 한국소비자원), 기업(삼성전자, 애플, 보스, 소니, 퀄컴) 순으로 기관 이름과 대표 링크 하나씩이다. '자동 확인 막힘' 표시가 있는 링크는 쓰지 않는다. 파일에 없는 출처나 수치를 만들지 않는다. 기업의 제품 사진은 화면에 넣지 않는다. [requires: docs/research/safety-sources.md] - 권한이 있는 회원 영역: 마이크 분석, 저장 동의, 연속 재생. 권한이 없으면 이유와 예약 또는 추가 신청 버튼을 보여준다. 주소를 직접 입력해도 우회할 수 없다. - 그래프마다 합성 예시, 실제 입력, 이론 계산을 표시한다. 배경음 재생과 역위상 시뮬레이션이 다른 기능임을 설명한다. 불편하면 재측정과 좌석 추천으로 이어준다. 검증: 비로그인, 미대여, 입실 중, 외출 중, 만료 상태에서 각각 열리는 기능. 화면을 떠나면 소리와 마이크가 멈춘다.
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
소음 제어 체험과 스피커 화면
- 누구나 보는 영역: 제품 소개, 스피커 3D의 외형·단면·분해·부품 설명, 합성 파형으로 보는 원본·역위상·합성 그래프, 주파수·진폭·위상·지연 조절, 10초 미리듣기. 스크롤 분해 연출은 일반 스크롤을 막지 않는다. - 연령 버튼 5개를 둔다: 10세 이하 75, 11~19세 75, 20~40세 80, 41~60세 80, 61세 이상 75(dBA, 주 40시간 기준 설계 목표). 누르면 목표값을 보여 주고 미리듣기 음량의 최대치를 바꾼다. 80은 앱의 기본 최대치, 75는 그보다 5dB 낮은 값(진폭 0.56배)이다. 처음 선택은 75다. - 스피커 설명 바로 아래에 제품 설명처럼 작은 회색 글씨로 다음 문장을 적는다: "연령 버튼의 값은 WHO·ITU 안전 청취 기준(ITU-T H.870: 주 40시간에 성인 80dBA, 어린이 등 민감군 75dBA)을 바탕으로 정한 설계 목표입니다. 이 기준은 개인 음향기기용이라 책상 스피커에 그대로 적용되는 법정 기준은 아닙니다. 61세 이상의 75dBA는 법정 기준이 아니라 팀이 더 낮게 잡은 값입니다. 반대 위상 소리는 없애려는 소음과 비슷한 크기로 만들지만 위상이 어긋나면 오히려 커질 수 있어 출력 상한과 자동 차단이 필요합니다. 이 화면은 개념 시연이며 귀에 닿는 실제 음압을 측정하거나 제한하지 않습니다." 회색이어도 본문 배경과 명암비 4.5:1 이상을 지킨다. - 회색 설명 아래에 출처를 작은 링크로 적는다. `docs/research/safety-sources.md`에 있는 출처만 쓴다. WHO·ITU(H.870), 국내 기관(환경부, 질병관리청, 한국소비자원), 기업(삼성전자, 애플, 보스, 소니, 퀄컴) 순으로 기관 이름과 대표 링크 하나씩이다. '자동 확인 막힘' 표시가 있는 링크는 쓰지 않는다. 파일에 없는 출처나 수치를 만들지 않는다. 기업의 제품 사진은 화면에 넣지 않는다. [requires: docs/research/safety-sources.md] - 권한이 있는 회원 영역: 마이크 분석, 저장 동의, 연속 재생. 권한이 없으면 이유와 예약 또는 추가 신청 버튼을 보여준다. 주소를 직접 입력해도 우회할 수 없다. - 그래프마다 합성 예시, 실제 입력, 이론 계산을 표시한다. 배경음 재생과 역위상 시뮬레이션이 다른 기능임을 설명한다. 불편하면 재측정과 좌석 추천으로 이어준다. 검증: 비로그인, 미대여, 입실 중, 외출 중, 만료 상태에서 각각 열리는 기능. 화면을 떠나면 소리와 마이크가 멈춘다.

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
- domain-modeling: Glossary and ADR upkeep
- ui-ux-pro-max: UI/UX intelligence: styles, palettes, typography, UX guidelines, accessibility, charts, stacks
- writing-for-agents: Authoring skills/AGENTS.md/CLAUDE.md

[UI/UX Policy] Use ui-ux-pro-max local data only; GetDesign.md references require user approval; do not overwrite existing MASTER.md or use --force.

[Project Memory]
Unresolved:
- [unsafe] native/fft/fft.test.ts:1: child_process usage
Recent:
- [PASS] [대회 14/24] 마이크 측정 - 사용자가 "마이크 연결"을 눌렀을 때만 시작한다. 자동 이득, 반향 제거, 소음 억제를 끄도록 요청하고 실제 적용값과 샘플링 주파수를 확인해 남긴다. - 파형, 현재 음량, 구간 (opus/claude-sonnet-5-6/xhigh)
- [FAIL] [대회 16/24] 내 좌석과 이용 내역 - 내 좌석: 좌석 번호, 남은 시간, 이용권, 스피커 상태와 외출, 복귀, 연장, 이동, 퇴실. 외출을 누르면 "자리는 유지되고 이용 시간은 계속 차감돼요"와 복귀 마감을 (opus/claude-sonnet-5-6/xhigh)
- [PASS] [대회 16/24] 내 좌석과 이용 내역 - 내 좌석: 좌석 번호, 남은 시간, 이용권, 스피커 상태와 외출, 복귀, 연장, 이동, 퇴실. 외출을 누르면 "자리는 유지되고 이용 시간은 계속 차감돼요"와 복귀 마감을 (opus/claude-sonnet-5-6/xhigh)
- [PASS] [대회 17/24] QR 출입증, 고정석, 사물함, 관리 화면 - 세 기능을 각각 끌 수 있고, 꺼도 핵심 흐름이 동작한다. - QR에는 짧게 유효한 일회용 무작위 식별자만 넣는다. 개인정보, 로그인 토큰, 고정 암 (opus/claude-sonnet-5-6/xhigh)
- [FAIL] [대회 15/24] 예약, 이용권, 모의 결제, 로그인 화면 - 예약은 한 화면이다. PC는 왼쪽에 2D와 3D 지도, 오른쪽에 착석 시점과 시간, 금액, 스피커 옵션을 둔다. 모바일은 2D에서 고르면 착석 시점이 (helium/gemini-helium/high)
- [FAIL] [대회 15/24] 예약, 이용권, 모의 결제, 로그인 화면 - 예약은 한 화면이다. PC는 왼쪽에 2D와 3D 지도, 오른쪽에 착석 시점과 시간, 금액, 스피커 옵션을 둔다. 모바일은 2D에서 고르면 착석 시점이 (helium/gemini-helium/high)
- [FAIL] [대회 15/24] 예약, 이용권, 모의 결제, 로그인 화면 - 예약은 한 화면이다. PC는 왼쪽에 2D와 3D 지도, 오른쪽에 착석 시점과 시간, 금액, 스피커 옵션을 둔다. 모바일은 2D에서 고르면 착석 시점이 (helium/gemini-helium/high)
- [PASS] [대회 15/24] 예약, 이용권, 모의 결제, 로그인 화면 - 예약은 한 화면이다. PC는 왼쪽에 2D와 3D 지도, 오른쪽에 착석 시점과 시간, 금액, 스피커 옵션을 둔다. 모바일은 2D에서 고르면 착석 시점이 (helium/gemini-helium/high)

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
코드베이스의 `src/` 구조와 기존 모듈(스피커 3D, 파형·음향, 권한·예약 도메인, `src/pages/experience/`)을 확인하고 있습니다. `docs/research/safety-sources.md`와 설정 파일(`package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `index.html`) 읽기를 마쳤습니다.
```

## 실제 변경 내역
- `[??]` `src/pages/experience/MemberArea.tsx`
- `[??]` `src/pages/experience/Preview.tsx`
- `[??]` `src/pages/experience/SpeakerStory.tsx`
- `[??]` `src/pages/experience/WaveLab.tsx`
- `[??]` `src/pages/experience/content.ts`
- `[M]` `src/pages/experience/index.tsx`
- `[??]` `src/pages/experience/experience.test.tsx`
- `[??]` `src/pages/experience/experience.css`

```text
src/pages/experience/index.tsx | 95 ++++++++++++++++++++++++++++++++++++++++--
 1 file changed, 92 insertions(+), 3 deletions(-)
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

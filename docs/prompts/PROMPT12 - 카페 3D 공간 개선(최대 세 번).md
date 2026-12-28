# PROMPT12 - 카페 3D 공간 개선(최대 세 번) — 프롬프트·실행 상세 로그 (2026-12-28 10:37:46)

## 원본 지시
```text
[대회 12/24] 카페 3D 공간 개선(최대 세 번)
초안의 화면과 부족 목록을 보고 시작한다. 한 번 고칠 때마다 화면으로 확인하고, 기준을 만족하면 일찍 끝낸다. - 첫째, 구조와 치수: 가구 비례, 겹침, 벽 뚫림, 통로 폭, 카메라가 가구 안에 들어가는 문제. - 둘째, 재질과 빛: 원목 결, 천, 금속, 유리의 거칠기 차이, 자연광과 천장 조명, 접촉 그림자, 시각적 깊이. - 셋째, 조작과 성능: 터치, 키보드, 화면 회전, 모바일 품질, 그리기 호출 수, 자원 해제. 좌석 책상 위에는 완성된 스피커 모델을 실제 비율로 놓는다. 합격 기준: 앉은 화면에서 책상과 칸막이가 자연스럽고 어떤 좌석도 벽이나 가구에 시야가 막히지 않는다. 개선 전후의 그리기 호출 수와 프레임 시간을 기록한다.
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
카페 3D 공간 개선(최대 세 번)
초안의 화면과 부족 목록을 보고 시작한다. 한 번 고칠 때마다 화면으로 확인하고, 기준을 만족하면 일찍 끝낸다. - 첫째, 구조와 치수: 가구 비례, 겹침, 벽 뚫림, 통로 폭, 카메라가 가구 안에 들어가는 문제. - 둘째, 재질과 빛: 원목 결, 천, 금속, 유리의 거칠기 차이, 자연광과 천장 조명, 접촉 그림자, 시각적 깊이. - 셋째, 조작과 성능: 터치, 키보드, 화면 회전, 모바일 품질, 그리기 호출 수, 자원 해제. 좌석 책상 위에는 완성된 스피커 모델을 실제 비율로 놓는다. 합격 기준: 앉은 화면에서 책상과 칸막이가 자연스럽고 어떤 좌석도 벽이나 가구에 시야가 막히지 않는다. 개선 전후의 그리기 호출 수와 프레임 시간을 기록한다.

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
- [PASS] [대회 8/24] 디자인 시스템, 로고, 홈 - 색, 글자, 간격, 그림자, 포커스, 버튼, 입력, 선택과 불가 상태를 토큰과 컴포넌트로 만든다. 오프화이트, 차콜, 딥 그린, 원목 톤이다. 큰 글자와 넉넉한 여백으 (astra/gpt-6.3-astra/high)
- [PASS] [대회 10/24] 스피커 3D 개선(최대 세 번) 앞선 초안의 화면과 부족 목록을 보고 시작한다. 한 번 고칠 때마다 화면을 다시 찍어 확인하고, 기준을 만족하면 일찍 끝낸다. - 첫째, 구조와 치수: 부품끼리 겹 (opus/claude-opus-5-6/high)
- [PASS] [대회 11/24] 카페 3D 공간 초안 공용 좌석 모델을 읽어 50석 공간을 만든다. 좌표를 따로 적지 않는다. - 일반석은 둥근 칸막이의 원목 책상, 집중석은 높은 칸막이와 개별 조명의 부스, 오픈 라이브러리는 (astra/gpt-6.3-astra/high)
- [PASS] [대회 13/24] 집중 사운드 - 백색, 핑크, 브라운 소음과 빗소리를 Web Audio API로 합성한다. 시드로 재현되고 DC를 없애며 이음매가 들리지 않게 반복한다. 빗소리는 합성음이라고 표시한다. - 재생, (opus/claude-sonnet-5-6/xhigh)
- [FAIL] [대회 18/24] 심사용 공간 음파 실험 선생님 피드백에 직접 답하는 화면이다. 질문은 "여러 자리의 소음이 만든 파동이 한 좌석에서 어떻게 합쳐지고, 어떤 조건에서 제어 스피커가 그 자리의 상대 음압을 낮추는가" (astra/gpt-6.3-astra/high)
- [FAIL] [대회 18/24] 심사용 공간 음파 실험 선생님 피드백에 직접 답하는 화면이다. 질문은 "여러 자리의 소음이 만든 파동이 한 좌석에서 어떻게 합쳐지고, 어떤 조건에서 제어 스피커가 그 자리의 상대 음압을 낮추는가" (astra/gpt-6.3-astra/high)
- [FAIL] [대회 18/24] 심사용 공간 음파 실험 선생님 피드백에 직접 답하는 화면이다. 질문은 "여러 자리의 소음이 만든 파동이 한 좌석에서 어떻게 합쳐지고, 어떤 조건에서 제어 스피커가 그 자리의 상대 음압을 낮추는가" (astra/gpt-6.3-astra/high)
- [PASS] [대회 18/24] 심사용 공간 음파 실험 선생님 피드백에 직접 답하는 화면이다. 질문은 "여러 자리의 소음이 만든 파동이 한 좌석에서 어떻게 합쳐지고, 어떤 조건에서 제어 스피커가 그 자리의 상대 음압을 낮추는가" (astra/gpt-6.3-astra/high)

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
## 12단계 보고: 카페 3D 공간 개선

합격 기준을 만족해 세 번째 개선에서 끝냈습니다. 다만 전체 테스트는 415개 중 1개가 실패한 상태입니다. 제 수정 범위 밖인 `src/pages/home/home.test.tsx`입니다.

**바꾼 것과 이유** (모두 `src/three/room`)
1. **구조와 치수:** 가구를 배치 치수에 맞춰 다시 만들었습니다. 겹침, 벽 뚫림, 통로 침범, 시야 막힘, 카메라가 가구 안에 드는 문제는 자동 검사로 확인합니다.
2. **재질과 빛:** 원목 결, 천, 금속, 유리를 구분하고 햇빛, 천장 조명, 접촉 그늘을 넣었습니다. 천의 물결무늬와 집중석의 둥근 밝은 점은 없앴습니다.
3. **조작과 성능:** 터치, 키보드, 버튼으로 둘러보고 확대합니다. 완성된 스피커를 실제 비율로 놓았고, 화면을 닫으면 그래픽 자원을 해제합니다.

**개선 전후** (1200×840, 7회 중 가장 짧은 시간)

| 화면 | 그리기 호출 | 프레임 시간 |
| --- | --- | --- |
| 전체 보기 | 20 → 12 | 879 → 381ms |
| 입구 | 26 → 12 | 586 → 382ms |
| 라운지 | 29 → 12 | 548 → 303ms |
| A02 | 32 → 15 | 557 → 378ms |
| F06 | 27 → 15 | 413 → 320ms |
| L08 | 34 → 15 | 579 → 355ms |
| W03 | 27 → 15 | 268 → 220ms |

그래픽 카드 없이 CPU로 그린 값이라 실제 기기의 프레임 시간이 아닙니다. 실행할 때마다 달라지며, 컴퓨터가 바쁠 때는 전체 보기가 1,436ms까지 늘었습니다. 호출 수는 매번 같았습니다.

**실행한 검사**

| 검사 | 기댓값 | 결과 |
| --- | --- | --- |
| typecheck, lint | 오류 없음 | 통과 |
| build | 성공 | 통과. 뷰어가 아직 어느 화면에도 연결되지 않아 이 코드는 번들에 들어 있지 않음 |
| 방 테스트 16개 | 모두 통과 | 통과. 50석 시야, 320~1440px와 가로 화면, 터치, 키보드, 자원 해제 포함 |
| 전체 test | 415개 통과 | 414개 통과, 1개 실패 |

**실패와 미확인**
- **`home.test.tsx` 실패:** 홈 화면이 제한 시간 안에 뜨지 않아 마지막 네 번을 포함해 다섯 번 연속 실패했습니다. 그 직전 실행에서는 415개가 모두 통과했습니다. `src/pages`와 `src/app`은 3D 코드를 불러오지 않습니다. 방 브라우저 검사를 8초 늦춰도 실패했습니다. 테스트가 한꺼번에 시작할 때 첫 화면을 늦게 불러오는 것으로 보이지만 확정하지는 못했습니다.
- **`shot`:** 뷰어가 연결된 경로가 없어 실행하지 않았습니다. 화면은 테스트에서 직접 찍었고, 좌석은 A02, F06, L08, L05, W03, W06을 눈으로 확인했습니다.
- **PENDING:** 실제 휴대전화와 태블릿의 조작감, 프레임 시간, 가독성.

**통합 요청**
- `home.test.tsx`의 첫 화면 대기 시간을 늘리거나, 브라우저 테스트를 다른 테스트와 따로 실행하도록 Vitest 설정을 나눠 주세요.
- 예약 화면에 `RoomViewer`를 연결해 주세요.

한 줄 소개: 50석 자습 공간을 전체 보기, 입구, 라운지, 각 좌석의 앉은 눈높이에서 둘러보는 3D 뷰어다.
문제: 초안은 가구가 단순한 상자 같았고 재질이 비슷해 보였으며 그리기 호출이 최대 34번이었다.
상황: 예약 전에 자리에서 보이는 모습을 알고 싶다 | 휴대전화로 좌석을 살펴본다
근거: 초안 기록 `captures/notes-01.md`의 부족 목록과 같은 조건에서 잰 개선 전후 값을 썼다.
핵심 시나리오: 전체 보기에서 A02를 누른다 → 앉은 눈높이로 바뀐다 → 밀거나 방향키로 둘러본다 → 확대해 책상 위 스피커를 본다 → 전체 보기로 돌아간다
만든 기능: 50석의 앉은 시점 | 원목, 천, 금속, 유리 재질과 햇빛 | 실제 비율의 스피커 | 터치, 키보드, 버튼으로 둘러보기와 확대 | 3D가 끊겼을 때 다시 열기 | WebGL이 없을 때 2D 지도 안내
제외: 예약 확정 | 예약 화면 연결 | 사진을 붙인 360도 화면
화면 흐름: 전체 보기, 입구, 라운지 버튼이나 좌석 목록으로 시점을 고르고 아래 버튼으로 방향과 크기를 바꾼다.
데이터 구조: 좌석, 벽, 가구 위치는 `src/domain/seats/`에서 읽고, 부품마다 모양, 재질, 색, 위치, 소속 가구를 적는다.
기술 선택: Three.js에서 모양이 같은 부품을 한 번에 그리고, 재질 차이는 부품별 값으로 전달한다.
고르지 않은 안: 환경 그림으로 반사를 만들고 그림자를 두 장 쓰는 방식은 느려서 뺐다.
파일 설명: room.ts = 장면, 조명, 시점 전환 | materials.ts = 무늬, 재질, 묶어 그리기 | furniture.ts = 의자, 책상, 칸막이, 소품 | facilities.ts = 책장, 키오스크, 라운지 설비 | architecture.ts = 벽, 창, 바닥, 창밖 | camera.ts = 시점과 확대 | speaker.ts = 책상 위 스피커 | stage.ts = 캔버스, 화질 조절, 자원 해제 | RoomViewer.tsx = 화면과 입력 | structure.test.ts = 겹침, 통로, 시야 검사 | viewer.test.ts = 브라우저 조작 검사와 측정 | captures/notes-02.md = 개선 전후 기록
한계: 프레임 시간은 실제 기기 값이 아니다 | 집중석 선반 그림자 끝이 조금 거칠다 | 390px 전체 보기에서는 좌석 번호가 작아 확대하거나 목록을 써야 한다
다음 할 일: 예약 화면에 연결한다 | 실제 휴대전화와 태블릿에서 조작감과 프레임 시간을 확인한다 | 홈 테스트의 시간 초과를 고친다
변경 이유: 앉은 자리의 모습이 어색하고 그리기 부담이 컸던 3D 초안을, 좌석을 고를 때 참고할 수 있을 만큼 자연스럽고 가볍게 만들려고 바꿨다.
```

## 실제 변경 내역
- `[M]` `src/three/room/RoomViewer.tsx`
- `[M]` `src/three/room/architecture.ts`
- `[??]` `src/three/room/browser.ts`
- `[M]` `src/three/room/camera.ts`
- `[M]` `src/three/room/facilities.ts`
- `[M]` `src/three/room/furniture.ts`
- `[??]` `src/three/room/materials.ts`
- `[M]` `src/three/room/parts.ts`
- `[M]` `src/three/room/room.ts`
- `[??]` `src/three/room/speaker.ts`
- `[??]` `src/three/room/stage.ts`
- `[M]` `src/three/room/room.test.ts`
- `[??]` `src/three/room/structure.test.ts`
- `[??]` `src/three/room/viewer.test.ts`
- `[??]` `src/three/room/captures/notes-02.md`
- `[M]` `src/three/room/room.css`
- `[??]` `src/three/room/captures/02-A02.jpg`
- `[??]` `src/three/room/captures/02-F06.jpg`
- `[??]` `src/three/room/captures/02-L08.jpg`
- `[??]` `src/three/room/captures/02-W03.jpg`
- `[??]` `src/three/room/captures/02-entrance.jpg`
- `[??]` `src/three/room/captures/02-lounge.jpg`
- `[??]` `src/three/room/captures/02-overview.jpg`

```text
src/three/room/RoomViewer.tsx  | 276 ++++++++++++++++++++++++++---------------
 src/three/room/architecture.ts | 214 +++++++++++++++++++-------------
 src/three/room/camera.ts       |  71 +++++++++--
 src/three/room/facilities.ts   | 156 +++++++++++------------
 src/three/room/furniture.ts    | 258 +++++++++++++++++++++++++-------------
 src/three/room/parts.ts        | 225 ++++++++++++---------------------
 src/three/room/room.css        |  28 +++--
 src/three/room/room.test.ts    |  45 ++++++-
 src/three/room/room.ts         | 158 +++++++++++++++--------
 9 files changed, 855 insertions(+), 576 deletions(-)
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

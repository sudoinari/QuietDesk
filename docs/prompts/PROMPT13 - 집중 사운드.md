# PROMPT13 - 집중 사운드 — 프롬프트·실행 상세 로그 (2026-12-28 09:54:08)

## 원본 지시
```text
[대회 13/24] 집중 사운드
- 백색, 핑크, 브라운 소음과 빗소리를 Web Audio API로 합성한다. 시드로 재현되고 DC를 없애며 이음매가 들리지 않게 반복한다. 빗소리는 합성음이라고 표시한다. - 재생, 일시정지, 정지, 종류 바꾸기, 음소거, 음량, 25·50·90분과 직접 입력 타이머. 처음 음량은 낮고 사용자가 누르기 전에는 소리가 나지 않는다. 바꾸거나 멈출 때 짧게 페이드한다. - 권한이 없으면 최대 10초 미리듣기만 허용한다. 마이크와 동시에 켜지지 않게 오디오 점유 계약을 따른다. 외출, 이동, 퇴실, 만료, 로그아웃, 탭 숨김, 이탈 때 멈추고 노드를 해제한다. 검증: 백색은 평평하고 핑크는 옥타브당 약 −3dB, 브라운은 약 −6dB의 추세를 보인다. 연속 전환 뒤에도 활성 그래프가 하나다. 실제로 듣지 않았으면 청취 확인은 PENDING이다.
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
집중 사운드
- 백색, 핑크, 브라운 소음과 빗소리를 Web Audio API로 합성한다. 시드로 재현되고 DC를 없애며 이음매가 들리지 않게 반복한다. 빗소리는 합성음이라고 표시한다. - 재생, 일시정지, 정지, 종류 바꾸기, 음소거, 음량, 25·50·90분과 직접 입력 타이머. 처음 음량은 낮고 사용자가 누르기 전에는 소리가 나지 않는다. 바꾸거나 멈출 때 짧게 페이드한다. - 권한이 없으면 최대 10초 미리듣기만 허용한다. 마이크와 동시에 켜지지 않게 오디오 점유 계약을 따른다. 외출, 이동, 퇴실, 만료, 로그아웃, 탭 숨김, 이탈 때 멈추고 노드를 해제한다. 검증: 백색은 평평하고 핑크는 옥타브당 약 −3dB, 브라운은 약 −6dB의 추세를 보인다. 연속 전환 뒤에도 활성 그래프가 하나다. 실제로 듣지 않았으면 청취 확인은 PENDING이다.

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
- [PASS] [대회 9/24] 스피커 3D 초안 AGENTS.md의 스피커 설명과 `docs/design/speaker/`의 렌더를 보고 Three.js 기하로 직접 만든다. 외부 모델 파일을 쓰지 않는다. - 부품마다 ID, (astra/gpt-6.3-astra/high)
- [PASS] [대회 2/24] 요금과 이용권 규칙 AGENTS.md의 확정 요금만 쓰는 카탈로그와 순수 함수를 만든다. UI는 만들지 않는다. - 시간 요금, 스피커 요금, 이용권 구매, 잔액, 만료, 차감, 정산. 충전권은 외 (opus/claude-sonnet-5-6/xhigh)
- [PASS] [대회 4/24] 공용 DB, 인증, 실시간 동기화 버전이 있는 SQL 마이그레이션과 Supabase 저장소 구현을 만든다. 원격 DB에는 적용하지 않는다. 적용할 SQL과 순서를 문서로 남겨 사용자가 승인한 뒤 실 (opus/claude-opus-5-6/high)
- [PASS] [대회 5/24] 입실, 외출, 연장, 이동, 퇴실 상태 전이 입실 전, 이용 중, 외출 중, 퇴실, 만료 상태를 순수 함수로 관리한다. UI와 저장은 다루지 않는다. - 외출과 복귀 마감, 50분 알림, 종료 직전 (opus/claude-opus-5-6/high)
- [PASS] [대회 7/24] 역위상 상쇄와 여러 좌석의 음파 계산 선생님 피드백(소음의 파장이 움직이는 방향, 모든 자리에서 생기는 소음, 파장의 모습)에 답하는 핵심 계산 모듈이다. UI는 만들지 않는다. - 1차원: x = (astra/gpt-6.3-astra/high)
- [PASS] [대회 8/24] 디자인 시스템, 로고, 홈 - 색, 글자, 간격, 그림자, 포커스, 버튼, 입력, 선택과 불가 상태를 토큰과 컴포넌트로 만든다. 오프화이트, 차콜, 딥 그린, 원목 톤이다. 큰 글자와 넉넉한 여백으 (astra/gpt-6.3-astra/high)
- [PASS] [대회 10/24] 스피커 3D 개선(최대 세 번) 앞선 초안의 화면과 부족 목록을 보고 시작한다. 한 번 고칠 때마다 화면을 다시 찍어 확인하고, 기준을 만족하면 일찍 끝낸다. - 첫째, 구조와 치수: 부품끼리 겹 (opus/claude-opus-5-6/high)
- [PASS] [대회 11/24] 카페 3D 공간 초안 공용 좌석 모델을 읽어 50석 공간을 만든다. 좌표를 따로 적지 않는다. - 일반석은 둥근 칸막이의 원목 책상, 집중석은 높은 칸막이와 개별 조명의 부스, 오픈 라이브러리는 (astra/gpt-6.3-astra/high)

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
집중 사운드를 `src/audio/sound/`에 만들었습니다. 아직 어느 화면에도 붙이지 않아 **실제 화면 확인과 청취 확인은 PENDING**입니다.

**검사**
- `typecheck`, `lint`: 오류 없이 통과했습니다.
- `test`: 전체 26개 파일, 385개가 통과했습니다. 이 가운데 새 테스트는 34개입니다.
- 기울기: 백색, 핑크, 브라운이 옥타브당 0, −3, −6dB에서 ±0.5dB 안이었습니다(기대값과 일치).
- 생성 시간: 48kHz 기준 백색 232, 핑크 301, 브라운 296, 빗소리 264ms였습니다. 이 PC의 Node 값이며 브라우저와 모바일은 미확인입니다.
- `build`, `e2e`, `shot`은 실행하지 않았습니다.
- 처음에 파일 목록 명령을 한 번 시도했으나 거절되어 실행되지 않았습니다.

**통합 요청** (새 의존성 없음)
- 19단계: `@/audio/sound`의 `<SoundPanel />`을 체험 화면에 하나만 넣어 주세요. 연령 상한 75는 기본값이고, 80은 `ceiling={1}`입니다.
- 14·19단계: 일시정지 중에도 오디오 점유가 유지됩니다. 마이크를 켜려 할 때 `playback`이 점유 중이면 "소리를 정지해 주세요"라고 안내해 주세요.

한 줄 소개: 백색·핑크·브라운 소음과 합성 빗소리를 브라우저에서 만들어 들려주는 집중 사운드를 만들었다.
문제: 자습 중 덮어 들을 소리를 쓰는 이용자가 외출하거나 퇴실한 뒤에도 소리가 계속 나면 안 된다.
상황: 입실하고 스피커를 빌린 회원이 타이머를 켜고 듣다가 외출한다 | 권한이 없는 사람이 소리를 잠깐 들어 본다
근거: 지시서 13단계 | 오디오 점유 계약 `src/contracts/audio.ts` | 주파수 기울기와 권한별 정지 테스트
핵심 시나리오: 입실한 스피커 회원이 `재생`을 누른다 → `재생 중이에요.`가 보이고 25분 타이머를 고를 수 있다 → 외출하면 소리가 바로 멈추고 복귀해도 다시 켜지지 않는다.
만든 기능: 소리 4종 합성 | 재생·일시정지·정지·음소거·음량 | 25·50·90분과 1~720분 직접 입력 타이머 | 10초 미리듣기 | 외출·퇴실·만료·로그아웃·좌석 이동·탭 숨김·화면 이탈 때 정지
제외: 체험 화면 연결 | 마이크 측정 | 연령 버튼
데이터 구조: SoundState: status, mode, kind, volume, muted, timerMinutes, stopReason, problem
기술 선택: 주파수별 세기와 시드 위상을 정해 역FFT로 10초 이상을 만든다. 끝과 처음이 그대로 이어지고 DC가 없다. 처음 음량은 20%이고 출력 상한은 최대보다 5dB 낮다.
고르지 않은 안: 난수를 필터에 통과시키는 방식은 반복 이음매를 따로 섞어야 해서 고르지 않았다. 녹음 파일은 합성 조건에 맞지 않아 쓰지 않았다.
파일 설명: `src/audio/sound/noise.ts` = 소리 합성 | `player.ts` = 재생, 타이머, 정지, 자원 해제 | `useFocusSound.ts` = 권한·이용 상태 연결 | `SoundPanel.tsx` = 조작 화면 | `index.ts` = 공개 목록 | `fakeAudio.ts`와 `*.test.*` = 테스트
한계: 실제로 듣지 않아 이음매와 빗소리의 자연스러움은 PENDING이다. 320~1440px 화면은 확인하지 않았다. 소리 종류를 처음 고를 때 화면이 잠깐 멈출 수 있다. 미리듣기는 다시 누르면 새로 10초를 듣는다. 일시정지한 시간은 타이머에서 빼지 않는다. 음량 %는 실제 음압이 아니다.
다음 할 일: 체험 화면에 붙이기 | 실제 기기에서 청취와 탭 숨김 확인 | 화면 크기별 확인

변경 이유: 권한이 있을 때만 이어 듣고 자리를 비우면 확실히 꺼지는 집중용 배경음이 필요했다.
```

## 실제 변경 내역
- `[??]` `src/audio/sound/SoundPanel.tsx`
- `[??]` `src/audio/sound/fakeAudio.ts`
- `[??]` `src/audio/sound/index.ts`
- `[??]` `src/audio/sound/noise.ts`
- `[??]` `src/audio/sound/player.ts`
- `[??]` `src/audio/sound/useFocusSound.ts`
- `[??]` `src/audio/sound/SoundPanel.test.tsx`
- `[??]` `src/audio/sound/noise.test.ts`
- `[??]` `src/audio/sound/player.test.ts`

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

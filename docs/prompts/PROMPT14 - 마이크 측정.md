# PROMPT14 - 마이크 측정 — 프롬프트·실행 상세 로그 (2026-12-28 10:39:21)

## 원본 지시
```text
[대회 14/24] 마이크 측정
- 사용자가 "마이크 연결"을 눌렀을 때만 시작한다. 자동 이득, 반향 제거, 소음 억제를 끄도록 요청하고 실제 적용값과 샘플링 주파수를 확인해 남긴다. - 파형, 현재 음량, 구간 평균, 최고와 최저, 포화 경고, 피크 3개, 소음 유형을 앞선 신호 모듈로 계산해 전달한다. 고정 크기 버퍼를 쓰고 화면 갱신과 수집을 분리한다. - 거부, 장치 없음, 미지원, 중간에 빠짐을 구분해 안내한다. 저장에 동의한 경우에만 좌석, 시각, 조건, 집계값을 넘긴다. 원본 음성은 넘기지 않는다. - 권한이 끝나는 모든 경우에 트랙과 오디오 자원을 해제한다. 검증: 가짜 장치로 시작, 정지, 거부, 권한 만료, 중복 시작을 확인한다. 실제 마이크 확인은 PENDING이다.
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
마이크 측정
- 사용자가 "마이크 연결"을 눌렀을 때만 시작한다. 자동 이득, 반향 제거, 소음 억제를 끄도록 요청하고 실제 적용값과 샘플링 주파수를 확인해 남긴다. - 파형, 현재 음량, 구간 평균, 최고와 최저, 포화 경고, 피크 3개, 소음 유형을 앞선 신호 모듈로 계산해 전달한다. 고정 크기 버퍼를 쓰고 화면 갱신과 수집을 분리한다. - 거부, 장치 없음, 미지원, 중간에 빠짐을 구분해 안내한다. 저장에 동의한 경우에만 좌석, 시각, 조건, 집계값을 넘긴다. 원본 음성은 넘기지 않는다. - 권한이 끝나는 모든 경우에 트랙과 오디오 자원을 해제한다. 검증: 가짜 장치로 시작, 정지, 거부, 권한 만료, 중복 시작을 확인한다. 실제 마이크 확인은 PENDING이다.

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

[UI/UX Policy] Use ui-ux-pro-max local data only; GetDesign.md references require user approval; do not overwrite existing MASTER.md or use --force.

[Project Memory]
Unresolved:
- [unsafe] native/fft/fft.test.ts:1: child_process usage
Recent:
- [PASS] [대회 10/24] 스피커 3D 개선(최대 세 번) 앞선 초안의 화면과 부족 목록을 보고 시작한다. 한 번 고칠 때마다 화면을 다시 찍어 확인하고, 기준을 만족하면 일찍 끝낸다. - 첫째, 구조와 치수: 부품끼리 겹 (opus/claude-opus-5-6/high)
- [PASS] [대회 11/24] 카페 3D 공간 초안 공용 좌석 모델을 읽어 50석 공간을 만든다. 좌표를 따로 적지 않는다. - 일반석은 둥근 칸막이의 원목 책상, 집중석은 높은 칸막이와 개별 조명의 부스, 오픈 라이브러리는 (astra/gpt-6.3-astra/high)
- [PASS] [대회 13/24] 집중 사운드 - 백색, 핑크, 브라운 소음과 빗소리를 Web Audio API로 합성한다. 시드로 재현되고 DC를 없애며 이음매가 들리지 않게 반복한다. 빗소리는 합성음이라고 표시한다. - 재생, (opus/claude-sonnet-5-6/xhigh)
- [FAIL] [대회 18/24] 심사용 공간 음파 실험 선생님 피드백에 직접 답하는 화면이다. 질문은 "여러 자리의 소음이 만든 파동이 한 좌석에서 어떻게 합쳐지고, 어떤 조건에서 제어 스피커가 그 자리의 상대 음압을 낮추는가" (astra/gpt-6.3-astra/high)
- [FAIL] [대회 18/24] 심사용 공간 음파 실험 선생님 피드백에 직접 답하는 화면이다. 질문은 "여러 자리의 소음이 만든 파동이 한 좌석에서 어떻게 합쳐지고, 어떤 조건에서 제어 스피커가 그 자리의 상대 음압을 낮추는가" (astra/gpt-6.3-astra/high)
- [FAIL] [대회 18/24] 심사용 공간 음파 실험 선생님 피드백에 직접 답하는 화면이다. 질문은 "여러 자리의 소음이 만든 파동이 한 좌석에서 어떻게 합쳐지고, 어떤 조건에서 제어 스피커가 그 자리의 상대 음압을 낮추는가" (astra/gpt-6.3-astra/high)
- [PASS] [대회 18/24] 심사용 공간 음파 실험 선생님 피드백에 직접 답하는 화면이다. 질문은 "여러 자리의 소음이 만든 파동이 한 좌석에서 어떻게 합쳐지고, 어떤 조건에서 제어 스피커가 그 자리의 상대 음압을 낮추는가" (astra/gpt-6.3-astra/high)
- [PASS] [대회 12/24] 카페 3D 공간 개선(최대 세 번) 초안의 화면과 부족 목록을 보고 시작한다. 한 번 고칠 때마다 화면으로 확인하고, 기준을 만족하면 일찍 끝낸다. - 첫째, 구조와 치수: 가구 비례, 겹침, 벽 (opus/claude-opus-5-6/high)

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
마이크 측정 모듈을 `src/audio/mic/`에 새 파일 9개로 만들었습니다. 다른 경로는 수정하지 않았습니다. 아직 이 패널을 띄우는 화면이 없어, 실제 화면에서 보려면 19단계에서 연결해야 합니다.

**검사 결과**

| 검사 | 기댓값 | 결과 |
|---|---|---|
| typecheck (build에 포함) | 오류 없음 | 통과 |
| lint | 오류 없음 | 통과 |
| test | 전부 통과 | 마지막 실행 433/433 통과 (이 중 마이크 31개) |
| build | 성공 | 통과 |

- **확인한 상황:** 가짜 장치로 시작, 정지, 거부, 권한 만료, 중복 시작을 확인했습니다. 외출, 좌석 이동, 로그아웃, 화면 이탈도 확인했습니다.
- **테스트로 잡은 결함:** 좌석 정보를 처음 읽는 순간을 좌석 이동으로 보아, 막 켠 마이크가 꺼질 수 있었습니다. 고쳤습니다.
- **간헐 실패:** 수정하지 않은 `home.test.tsx`가 세 번 중 한 번 실패했습니다. "좌석 예약하기" 링크를 제때 찾지 못한 것으로, 다시 실행하니 통과했습니다.
- **PENDING:** 실제 마이크 확인. 권한 창과 AudioWorklet 수집도 실제 브라우저에서는 돌려 보지 않았습니다.
- **미확인:** 화면 배치(320~1440px). 패널이 있는 주소가 없어 `shot`을 실행하지 않았습니다.

**제가 정한 동작**
- 직접 중지, 탭 숨김, 연결 끊김은 결과를 남깁니다. 권한이 끝나면 결과까지 버립니다.
- 저장은 측정을 멈춘 뒤, 1초 이상 쟀을 때만 됩니다.
- 마이크 종류와 측정 상황은 개인정보가 섞이지 않게 선택지로만 받습니다.

**통합 요청**
- 19단계 `src/pages/experience/`에서 `import { MicPanel } from '@/audio/mic'`로 넣어 주세요. 예약·추가 신청 버튼은 그 화면에서 붙여야 합니다.
- 전체 검증 단계에서 `home.test.tsx`의 대기 시간을 확인해 주세요.

한 줄 소개: 입실하고 스피커를 빌린 회원이 자리의 소음을 마이크로 재고 집계값만 저장하는 '소음 측정' 패널을 만들었다.
문제: 자습실 이용자는 자기 자리가 얼마나 시끄러운지 말로만 설명할 수 있고 비교할 기록이 없다.
상황: 입실한 뒤 자리 소음이 신경 쓰인다 | 측정 중에 외출하거나 좌석을 옮긴다 | 마이크를 거부했거나 장치가 없다
근거: 배치 지시서 14단계, `src/domain/signal/`의 계산 모듈, `MeasurementSummary` 계약, 가짜 장치 테스트 31개
핵심 시나리오: '마이크 연결'을 누른다 → 파형, 음량(dBFS), 주요 주파수, 소음 유형이 0.2초마다 바뀐다 → '측정 중지' 뒤 마이크 종류를 고르고 동의해 '요약 저장'을 누르면 집계값만 저장된다
만든 기능: 누를 때만 마이크 연결 | 자동 이득·반향 제거·소음 억제 끄기 요청과 실제 적용값 표시 | 파형, 현재 음량, 10초·60초·전체 평균, 최고·최저 | 포화 경고, 피크 3개, 소음 유형 | 거부·장치 없음·미지원·연결 끊김 안내 | 동의한 경우에만 요약 저장 | 권한이 끝나면 트랙과 오디오 자원 해제
제외: 원본 음성 녹음·저장·전송 | 마이크 소리 재생 | dB SPL 보정 | 체험 화면 연결
화면 흐름: 소음 측정 패널 → 마이크 연결 → 측정 중 → 측정 중지 → 측정 요약 저장
데이터 구조: MeasurementDraft: seatId, source, startedAt, durationMs, deviceGroup, sampleRateHz, sampleCount, processing, averageDbfs, maxDbfs, minDbfs, levelStdDevDb, clippedSampleRatio, suddenEventCount, peaks, noiseKind, conditionNote
기술 선택: 수집은 AudioWorklet이 2048개짜리 고정 버퍼로 하고 화면은 0.2초마다(움직임 줄이기 설정은 1초) 갱신해 화면이 느려져도 수집이 이어지게 했다. 수집 노드에는 출력이 없어 마이크 소리가 스피커로 나가지 않는다.
고르지 않은 안: AnalyserNode를 주기적으로 읽는 방법은 샘플이 빠지거나 겹쳐 고르지 않았다. ScriptProcessorNode는 폐기 예정이라 고르지 않았다.
파일 설명: src/audio/mic/meter.ts = 시작, 정지, 오류 구분, 자원 해제 | src/audio/mic/environment.ts = 브라우저 마이크 기능과 수집 코드 | src/audio/mic/draft.ts = 저장할 집계값 만들기 | src/audio/mic/useMicMeter.ts = 권한, 좌석, 저장소 연결 | src/audio/mic/MicPanel.tsx = 측정 화면 | src/audio/mic/fakeMic.ts = 테스트용 가짜 마이크
한계: 실제 마이크와 브라우저에서는 확인하지 않았다 | 값은 기기마다 다른 상대값(dBFS)이라 실제 음압이 아니다 | 소음 유형 기준은 시제품에서 정한 예시 값이다
다음 할 일: 체험 화면에 패널 연결 | 노트북과 스마트폰 실제 마이크 확인 | 화면 폭별 배치 확인

변경 이유: 자리 소음을 원본 음성을 남기지 않고 재서, 권한이 있는 동안에만 마이크가 켜지도록 하기 위해서다.
```

## 실제 변경 내역
- `[??]` `src/audio/mic/MicPanel.tsx`
- `[??]` `src/audio/mic/draft.ts`
- `[??]` `src/audio/mic/environment.ts`
- `[??]` `src/audio/mic/fakeMic.ts`
- `[??]` `src/audio/mic/index.ts`
- `[??]` `src/audio/mic/meter.ts`
- `[??]` `src/audio/mic/useMicMeter.ts`
- `[??]` `src/audio/mic/MicPanel.test.tsx`
- `[??]` `src/audio/mic/meter.test.ts`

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

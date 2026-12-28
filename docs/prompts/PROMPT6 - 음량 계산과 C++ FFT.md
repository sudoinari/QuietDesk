# PROMPT6 - 음량 계산과 C++ FFT — 프롬프트·실행 상세 로그 (2026-12-28 09:16:16)

## 원본 지시
```text
[대회 6/24] 음량 계산과 C++ FFT
- 정규화된 입력의 RMS = sqrt(mean(x²)), dBFS = 20log10(RMS). 무음은 따로 표시한다. 10초와 60초 평균은 샘플 수를 반영한 제곱 평균을 먼저 구한 뒤 로그로 바꾼다. 보정하지 않았으므로 dB SPL이라고 쓰지 않는다. - FFT는 C++로 작성하고 g++로 단위 검증한다. emcc가 있으면 WebAssembly로 빌드해 연결한다. 없으면 같은 규격의 TypeScript 구현을 쓰고 실제 사용 경로를 반환값에 담는다. 빌드하지 않은 C++을 웹에서 실행 중이라고 표시하지 않는다. - DC 제거, Hann 창, 단측 스펙트럼 정규화, 상위 피크 3개(이웃한 구간의 중복 제외), 대역별 에너지. 지속 저주파, 혼합, 충격성, 불규칙, 판별 부족으로 나누고 기준을 공개한다. 대화나 특정 기기를 식별했다고 하지 않는다. 검증: 진폭 1 사인파의 정수 주기 RMS는 −3.01dBFS. 진폭 0.25에서 0.5로 바꾸면 +6.02dB. 100, 200, 300, 500, 1000Hz 단일음의 피크 오차가 FFT 한 구간 이내다. N = 2048, 4096, 8192의 해상도 fs/N을 비교한다. 무음, 포화, 백색 잡음, 짧은 충격을 확인하고 C++과 TypeScript 결과의 최대 차이를 기록한다.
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
음량 계산과 C++ FFT
- 정규화된 입력의 RMS = sqrt(mean(x²)), dBFS = 20log10(RMS). 무음은 따로 표시한다. 10초와 60초 평균은 샘플 수를 반영한 제곱 평균을 먼저 구한 뒤 로그로 바꾼다. 보정하지 않았으므로 dB SPL이라고 쓰지 않는다. - FFT는 C++로 작성하고 g++로 단위 검증한다. emcc가 있으면 WebAssembly로 빌드해 연결한다. 없으면 같은 규격의 TypeScript 구현을 쓰고 실제 사용 경로를 반환값에 담는다. 빌드하지 않은 C++을 웹에서 실행 중이라고 표시하지 않는다. - DC 제거, Hann 창, 단측 스펙트럼 정규화, 상위 피크 3개(이웃한 구간의 중복 제외), 대역별 에너지. 지속 저주파, 혼합, 충격성, 불규칙, 판별 부족으로 나누고 기준을 공개한다. 대화나 특정 기기를 식별했다고 하지 않는다. 검증: 진폭 1 사인파의 정수 주기 RMS는 −3.01dBFS. 진폭 0.25에서 0.5로 바꾸면 +6.02dB. 100, 200, 300, 500, 1000Hz 단일음의 피크 오차가 FFT 한 구간 이내다. N = 2048, 4096, 8192의 해상도 fs/N을 비교한다. 무음, 포화, 백색 잡음, 짧은 충격을 확인하고 C++과 TypeScript 결과의 최대 차이를 기록한다.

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
Recent:
- [FAIL] [대회 1/24] 프로젝트 골격과 공용 계약 React, TypeScript strict, Vite, Tailwind 앱을 만든다. 이후 작업이 서로 다른 폴더에서 동시에 진행되므로 이 작업이 공용 파일을 모두 확정 (opus/claude-opus-5-6/high)
- [PASS] [대회 1/24] 프로젝트 골격과 공용 계약 React, TypeScript strict, Vite, Tailwind 앱을 만든다. 이후 작업이 서로 다른 폴더에서 동시에 진행되므로 이 작업이 공용 파일을 모두 확정 (opus/claude-opus-5-6/high)
- [PASS] [대회 3/24] 50석 공용 좌석 모델 2D, 3D, 1인칭, 예약, 소음 계산이 함께 쓰는 좌석과 공간 데이터를 만든다. 단위는 미터다. - 좌석마다 ID, 종류, x, z, 바라보는 방향, 책상 크기, 앉은 눈 (opus/claude-opus-5-6/high)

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
음량 계산과 C++ FFT를 만들었고 타입 검사, 린트, 테스트를 모두 통과했습니다. 다만 emcc가 없어 WebAssembly는 빌드하지 않았고, **웹에서는 TypeScript FFT가 실행됩니다.** 실제 경로는 반환값 `computePath`에 담깁니다.

**바꾼 파일**: `native/fft/`와 `src/domain/signal/`에 새 파일만 추가했습니다.

**검사 결과**: typecheck와 lint는 오류가 없고, test는 128개가 모두 통과했습니다. 이 중 이번에 추가한 것은 57개입니다.

| 항목 | 기댓값 | 결과 |
| --- | --- | --- |
| 진폭 1 사인파 | −3.01dBFS | 통과 (−3.0103) |
| 진폭 0.25 → 0.5 | +6.02dB | 통과 |
| 100·200·300·500·1000Hz 피크 (fs 2종 × N 3종) | 오차 한 칸 이내 | 통과 |
| 해상도 fs/N (48kHz) | 23.44 / 11.72 / 5.86Hz | 통과. 200Hz와 230Hz는 N=8192에서 나뉘고 2048에서는 뭉침 |
| 무음, 포화, 백색 잡음, 짧은 충격 | 판별 부족, 판별 부족, 혼합, 충격성 | 통과 |
| C++ 단위 검증 (g++) | 모두 통과 | 통과 |
| C++과 TypeScript의 최대 차이 | 1e-14 미만 | **5.551e-17** |

**소음 유형 기준**: 위에서부터 확인해 처음 맞는 유형으로 정합니다. 화면에는 `NOISE_KIND_CRITERIA`를 그대로 보여 주면 됩니다. 기준값은 이 시제품에서 정한 값이며 실측으로 검증하지 않았습니다.
1. **판별 부족**: 1초 미만, 무음, 또는 포화 샘플 1% 이상
2. **충격성**: 직전 1초보다 10dB 이상 커진 구간이 시간의 20% 이하이면서 에너지의 50% 이상
3. **불규칙**: 0.1초마다 잰 음량의 표준편차가 5dB 이상
4. **지속 저주파**: 20~250Hz가 에너지의 70% 이상
5. **혼합**: 나머지. 1000Hz 같은 단일음도 여기에 들어갑니다.

**미확인**: WebAssembly 빌드와 실행, 실제 마이크 입력(PENDING). build와 E2E는 전체 검증 단계의 일이라 실행하지 않았습니다.

**통합 요청**
- 마이크 단계는 `new SignalAnalyzer({ sampleRateHz })`에 `push()`로 샘플을 넣고 `snapshot()`으로 결과를 받으면 됩니다. 필드 이름은 `MeasurementDraft`와 같습니다.
- 숫자가 아닌 샘플이 들어오면 `RangeError`가 나므로 마이크 쪽에서 처리해야 합니다.
- WebAssembly를 쓰려면 emcc 설치와 `createSpectrumKernel` 연결이 필요합니다.

한 줄 소개: 소리 샘플을 음량(dBFS), 주파수 피크, 대역별 에너지, 소음 유형으로 바꾸는 계산 모듈을 만들었다.
문제: 자습실 이용자는 주변이 시끄럽다고 느껴도 소리가 얼마나 크고 어떤 높이인지 숫자로 알기 어렵다.
상황: 낮은 소리가 계속 이어지는 자리 | 조용하다가 가끔 짧고 큰 소리가 나는 자리
근거: `QuietDesk-Batch-Final.md` 6단계 지시 | 측정 요약 계약 `src/contracts/measurement.ts` | 테스트 128개 통과와 C++·TypeScript 최대 차이 5.551e-17
핵심 시나리오: 마이크 모듈이 샘플을 `push()`로 넣는다 → `snapshot()`이 현재·10초·60초 음량, 피크 최대 3개, 소음 유형을 돌려준다 → 이후 단계의 화면이 이 값과 판별 기준을 보여 준다
만든 기능: RMS와 dBFS 계산, 무음 따로 표시 | 샘플 수를 반영한 10초·60초 평균 | C++ FFT와 같은 규격의 TypeScript FFT | 피크 최대 3개와 저·중·고 대역 에너지 | 다섯 가지 소음 유형과 공개 기준 | 포화 비율과 갑자기 커진 소리 횟수
제외: WebAssembly 빌드와 연결 | 마이크 연결 | 화면 | 실제 음압(dB SPL) 보정
데이터 구조: SignalSnapshot: computePath, fftSize, current, last10s, last60s, overall, peaks, bands, noiseKind | LevelReading: state, dbfs, sampleCount | BandEnergy: id, meanSquare, dbfs, share
기술 선택: FFT는 C++과 TypeScript를 같은 순서와 식으로 써서 결과를 직접 비교할 수 있게 했다. 샘플은 FFT 한 조각만 잠깐 두고 덮어써 원본 음성이 쌓이지 않게 했다.
고르지 않은 안: dB 값끼리 평균 내는 방법은 큰 소리가 실제보다 작게 반영되어 쓰지 않았다 | 빌드하지 않은 WebAssembly를 쓰는 것처럼 표시하는 방법은 사실과 달라 쓰지 않았다
파일 설명: `native/fft/fft.cpp` = C++ FFT | `native/fft/fft_test.cpp` = C++ 단위 검증 | `native/fft/fft.test.ts` = g++ 빌드와 TypeScript 비교 | `native/fft/README.md` = 규격과 검증 기록 | `src/domain/signal/level.ts` = 음량 계산 | `src/domain/signal/fft.ts` = TypeScript FFT | `src/domain/signal/spectrum.ts` = 피크와 대역 에너지 | `src/domain/signal/suddenEvents.ts` = 갑자기 커진 소리 세기 | `src/domain/signal/classify.ts` = 소음 유형 기준 | `src/domain/signal/analyzer.ts` = 샘플을 이어 받아 전체 결과 계산
한계: 웹에서는 C++이 아니라 TypeScript로 계산한다 | 유형 기준값은 실측으로 검증하지 않았다 | 보정하지 않은 상대값이라 기기끼리 비교할 수 없다 | 실제 마이크 입력은 PENDING이다
다음 할 일: 마이크 모듈에서 `SignalAnalyzer`를 연결한다 | emcc를 쓸 수 있으면 WebAssembly로 빌드해 연결한다 | 실제 자습실 소리로 유형 기준을 확인한다

변경 이유: 자습실 소음을 느낌이 아니라 검증된 음량, 주파수, 유형 값으로 보여 주려면 근거를 확인할 수 있는 신호 계산이 먼저 필요했다.
```

## 실제 변경 내역
- `[??]` `native/fft/compare_cli.cpp`
- `[??]` `native/fft/fft.cpp`
- `[??]` `native/fft/fft_test.cpp`
- `[??]` `src/domain/signal/analyzer.ts`
- `[??]` `src/domain/signal/classify.ts`
- `[??]` `src/domain/signal/fft.ts`
- `[??]` `src/domain/signal/index.ts`
- `[??]` `src/domain/signal/level.ts`
- `[??]` `src/domain/signal/spectrum.ts`
- `[??]` `src/domain/signal/suddenEvents.ts`
- `[??]` `src/domain/signal/testSignals.ts`
- `[??]` `native/fft/fft.test.ts`
- `[??]` `src/domain/signal/analyzer.test.ts`
- `[??]` `src/domain/signal/level.test.ts`
- `[??]` `src/domain/signal/spectrum.test.ts`
- `[??]` `native/fft/README.md`
- `[??]` `native/fft/fft.hpp`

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

# PROMPT7 - 역위상 상쇄와 여러 좌석의 음파 계산 — 프롬프트·실행 상세 로그 (2026-12-28 09:39:58)

## 원본 지시
```text
[대회 7/24] 역위상 상쇄와 여러 좌석의 음파 계산
선생님 피드백(소음의 파장이 움직이는 방향, 모든 자리에서 생기는 소음, 파장의 모습)에 답하는 핵심 계산 모듈이다. UI는 만들지 않는다. - 1차원: x = A sin(2πft + φ), y = B sin(2πf(t − τ) + φ + π + ε), z = x + y. 감소량은 20log10(RMS(x)/RMS(z))이며 양수가 감소다. - 2차원: 음속 c = 343m/s, λ = c/f, k = 2πf/c, 시간 규약 e^(iωt). 점음원의 전달 함수는 H(x, s, f) = (r0 / max(r, rmin)) e^(−ikr)이다. 거리 지연은 이 위상에만 넣고 두 번 반영하지 않는다. 구면파의 수평 단면이며 직접파만 다룬다. - 음원 배치: 대표 음원 1~3개, 사용 중인 좌석 전체, 50석 전체의 세 방식을 지원한다. 좌석마다 상대 세기, 주파수, 초기 위상을 가진다. 기본값은 시드로 재현되는 합성 예시이며 실제 소음의 측정값이라고 쓰지 않는다. - 합성: 주파수가 같고 위상을 아는 음원은 복소 압력 P = Σ A e^(iφ) H로 더한다. 주파수가 다른 음원은 에너지로 더한다. 화면에 어느 방식인지 전달한다. - 이동 방향: 단일 음원은 음원에서 바깥쪽이다. 여러 음원이 겹친 곳은 v = −∇P/(iωρ), I = ½Re(P v*)로 구한 시간 평균 에너지 흐름의 방향을 화살표로 준다. 주파수가 다르면 주파수별 I를 더한다. - 파장의 모습: 순간 압력 Re(P e^(iωt))와 파면 반지름을 준다. 격자 간격이 λ/6보다 크면 파형이 왜곡되므로 계산 영역을 목표 좌석 주변으로 줄이거나 해상도 부족을 알린다. - 제어: 목표점 x0와 제어 스피커 q에 대해 C = −P(x0)/H(x0, q)를 구하고 최대 진폭으로 제한한다. 전후 변화량은 20log10(RMS 전 / RMS 후)이다. 무음, 작은 기준값, 0으로 나누기는 계산 불가로 표시한다. 3dB 이상 감소한 격자와 3dB 이상 증가한 격자의 비율을 함께 구한다. 검증: 100Hz의 λ는 3.43m, 1000Hz는 0.343m, 3.43m의 지연은 10ms. 같은 진폭의 역위상은 0, 절반 진폭의 역위상은 +6.02dB, 같은 위상은 −6.02dB. 200Hz에서 2.5ms를 더 늦추면 보강으로 바뀐다. 단일 음원의 화살표가 모든 격자에서 바깥을 향한다. 제한이 없으면 목표점의 잔여 압력이 허용 오차 안에서 0이고, 제한하면 0이 아닐 수 있다. 목표점 밖에서 증가하는 격자가 실제로 있는 조건을 하나 이상 확인한다. 50석 전체와 격자 약 9,000점의 계산 시간을 잰다.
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
역위상 상쇄와 여러 좌석의 음파 계산
선생님 피드백(소음의 파장이 움직이는 방향, 모든 자리에서 생기는 소음, 파장의 모습)에 답하는 핵심 계산 모듈이다. UI는 만들지 않는다. - 1차원: x = A sin(2πft + φ), y = B sin(2πf(t − τ) + φ + π + ε), z = x + y. 감소량은 20log10(RMS(x)/RMS(z))이며 양수가 감소다. - 2차원: 음속 c = 343m/s, λ = c/f, k = 2πf/c, 시간 규약 e^(iωt). 점음원의 전달 함수는 H(x, s, f) = (r0 / max(r, rmin)) e^(−ikr)이다. 거리 지연은 이 위상에만 넣고 두 번 반영하지 않는다. 구면파의 수평 단면이며 직접파만 다룬다. - 음원 배치: 대표 음원 1~3개, 사용 중인 좌석 전체, 50석 전체의 세 방식을 지원한다. 좌석마다 상대 세기, 주파수, 초기 위상을 가진다. 기본값은 시드로 재현되는 합성 예시이며 실제 소음의 측정값이라고 쓰지 않는다. - 합성: 주파수가 같고 위상을 아는 음원은 복소 압력 P = Σ A e^(iφ) H로 더한다. 주파수가 다른 음원은 에너지로 더한다. 화면에 어느 방식인지 전달한다. - 이동 방향: 단일 음원은 음원에서 바깥쪽이다. 여러 음원이 겹친 곳은 v = −∇P/(iωρ), I = ½Re(P v*)로 구한 시간 평균 에너지 흐름의 방향을 화살표로 준다. 주파수가 다르면 주파수별 I를 더한다. - 파장의 모습: 순간 압력 Re(P e^(iωt))와 파면 반지름을 준다. 격자 간격이 λ/6보다 크면 파형이 왜곡되므로 계산 영역을 목표 좌석 주변으로 줄이거나 해상도 부족을 알린다. - 제어: 목표점 x0와 제어 스피커 q에 대해 C = −P(x0)/H(x0, q)를 구하고 최대 진폭으로 제한한다. 전후 변화량은 20log10(RMS 전 / RMS 후)이다. 무음, 작은 기준값, 0으로 나누기는 계산 불가로 표시한다. 3dB 이상 감소한 격자와 3dB 이상 증가한 격자의 비율을 함께 구한다. 검증: 100Hz의 λ는 3.43m, 1000Hz는 0.343m, 3.43m의 지연은 10ms. 같은 진폭의 역위상은 0, 절반 진폭의 역위상은 +6.02dB, 같은 위상은 −6.02dB. 200Hz에서 2.5ms를 더 늦추면 보강으로 바뀐다. 단일 음원의 화살표가 모든 격자에서 바깥을 향한다. 제한이 없으면 목표점의 잔여 압력이 허용 오차 안에서 0이고, 제한하면 0이 아닐 수 있다. 목표점 밖에서 증가하는 격자가 실제로 있는 조건을 하나 이상 확인한다. 50석 전체와 격자 약 9,000점의 계산 시간을 잰다.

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
- [PASS] [대회 5/24] 입실, 외출, 연장, 이동, 퇴실 상태 전이 입실 전, 이용 중, 외출 중, 퇴실, 만료 상태를 순수 함수로 관리한다. UI와 저장은 다루지 않는다. - 외출과 복귀 마감, 50분 알림, 종료 직전 (opus/claude-opus-5-6/high)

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
`src/domain/acoustics`에 계산 모듈과 테스트 8개 파일을 추가했습니다. UI 변경과 커밋은 하지 않았습니다.

**검증 결과**

| 항목 | 결과 |
|---|---|
| 100Hz·1000Hz 파장 | 3.43m·0.343m |
| 3.43m 전달 지연 | 10ms |
| 동일 진폭 역위상 | 잔여 RMS 0 |
| 절반 진폭 역위상 | +6.02dB |
| 동일 위상·200Hz에서 2.5ms 지연 | −6.02dB |
| 단일 음원 방향 | 모든 비중심 격자에서 바깥 방향 |
| 무제한 제어 목표점 | 잔여 RMS 7.85×10⁻¹⁷ |
| 50석·9,000점 계산 | 53.0~97.7ms |

100Hz 합성 예시의 1,271개 격자에서 3dB 이상 감소한 비율은 **9.68%**, 증가한 비율은 **41.70%**였습니다. 계산 불가는 31점입니다.

- Vitest 19개, strict TypeScript, ESLint, 비밀정보·위험 코드 패턴 검사 통과.
- 새 의존성 및 통합 요청 없음. 브라우저 성능은 미확인.
- 여러 주파수의 제어 진폭 합에 상한을 적용했습니다.

한 줄 소개: 여러 좌석의 음파와 역위상 제어 효과를 계산하는 시뮬레이션 모듈을 만들었다.  
문제: 한 좌석에서 소리가 상쇄되어도 다른 좌석에서 커지는 현상을 설명할 계산이 필요했다.  
근거: QuietDesk-Batch-Final.md 7단계의 계산식과 음향 테스트 19개로 검증했다.  
만든 기능: 1차원 간섭 | 좌석별 합성 예시 | 복소 압력 합성 | 에너지 흐름 | 파면 반지름 | 제어 전후 격자 분석을 구현했다.  
기술 선택: 같은 주파수는 복소 압력으로 합성하고 다른 주파수는 에너지를 더해 간섭과 평균 세기를 구분했다.  
파일 설명: waves.ts는 1차원 계산, sources.ts는 음원 배치, propagation.ts는 전달과 파면, field.ts는 합성과 제어, grid.ts는 격자 분석, index.ts는 공개 함수, 두 테스트 파일은 검증을 담당한다.  
한계: 직접파만 계산하며 반사·흡음·회절을 생략했다. 기준 거리 1m, 최소 거리 0.1m, 공기 밀도 1.2kg/m³는 예시 값이다.  
다음 할 일: 심사용 공간 음파 실험 화면에서 계산 결과와 해상도 부족 경고를 연결한다.

변경 이유: 여러 좌석에서 발생한 음파의 모양과 이동 방향을 설명하고 목표점의 상쇄가 주변 좌석에 미치는 영향을 검증하기 위해 만들었다.
```

## 실제 변경 내역
- `[??]` `src/domain/acoustics/field.ts`
- `[??]` `src/domain/acoustics/grid.ts`
- `[??]` `src/domain/acoustics/index.ts`
- `[??]` `src/domain/acoustics/propagation.ts`
- `[??]` `src/domain/acoustics/sources.ts`
- `[??]` `src/domain/acoustics/waves.ts`
- `[??]` `src/domain/acoustics/field.test.ts`
- `[??]` `src/domain/acoustics/waves.test.ts`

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

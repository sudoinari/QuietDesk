# 6. 음량 계산과 C++ FFT

> 한 줄 소개: 소리 샘플을 음량(dBFS), 주파수 피크, 대역별 에너지, 소음 유형으로 바꾸는 계산 모듈을 만들었다.

## 1. 문제

**문제 한 문장:** 자습실 이용자는 주변이 시끄럽다고 느껴도 소리가 얼마나 크고 어떤 높이인지 숫자로 알기 어렵다.

**변경 이유:** 자습실 소음을 느낌이 아니라 검증된 음량, 주파수, 유형 값으로 보여 주려면 근거를 확인할 수 있는 신호 계산이 먼저 필요했다.

**상황:**
- 낮은 소리가 계속 이어지는 자리
- 조용하다가 가끔 짧고 큰 소리가 나는 자리

**근거:**
- `QuietDesk-Batch-Final.md` 6단계 지시
- 측정 요약 계약 `src/contracts/measurement.ts`
- 테스트 128개 통과와 C++·TypeScript 최대 차이 5.551e-17

## 2. 해결

**핵심 시나리오:** 마이크 모듈이 샘플을 `push()`로 넣는다 → `snapshot()`이 현재·10초·60초 음량, 피크 최대 3개, 소음 유형을 돌려준다 → 이후 단계의 화면이 이 값과 판별 기준을 보여 준다

| 구분 | 기능 |
| --- | --- |
| 필수 | ① RMS와 dBFS 계산, 무음 따로 표시 ② 샘플 수를 반영한 10초·60초 평균 ③ C++ FFT와 같은 규격의 TypeScript FFT ④ 피크 최대 3개와 저·중·고 대역 에너지 ⑤ 다섯 가지 소음 유형과 공개 기준 ⑥ 포화 비율과 갑자기 커진 소리 횟수 |
| 제외 | WebAssembly 빌드와 연결 · 마이크 연결 · 화면 · 실제 음압(dB SPL) 보정 |

**완성 여부**
- [x] 실행 검증: PASS (워커 종료 코드 0 확인; 관련 로컬 테스트 4건 통과 (npm run typecheck, npm run lint, npm run test, npm run build); origin 연결됨 (커밋·리뷰 후속 진행, 푸시는 별도 승인))
- [ ] 사람 직접 확인: PENDING (확인 전까지 미확정)

## 3. 설계

**데이터 구조:**

```
SignalSnapshot: computePath, fftSize, current, last10s, last60s, overall, peaks, bands, noiseKind
LevelReading: state, dbfs, sampleCount
BandEnergy: id, meanSquare, dbfs, share
```

**기술 선택:**
- 선택과 이유: FFT는 C++과 TypeScript를 같은 순서와 식으로 써서 결과를 직접 비교할 수 있게 했다. 샘플은 FFT 한 조각만 잠깐 두고 덮어써 원본 음성이 쌓이지 않게 했다.
- 고르지 않은 안과 이유: dB 값끼리 평균 내는 방법은 큰 소리가 실제보다 작게 반영되어 쓰지 않았다 | 빌드하지 않은 WebAssembly를 쓰는 것처럼 표시하는 방법은 사실과 달라 쓰지 않았다

**파일 구조 (이번에 바뀐 파일):**

- `native/fft/compare_cli.cpp` (추가)
- `native/fft/fft.cpp` (추가) C++ FFT
- `native/fft/fft_test.cpp` (추가) C++ 단위 검증
- `src/domain/signal/analyzer.ts` (추가) 샘플을 이어 받아 전체 결과 계산
- `src/domain/signal/classify.ts` (추가) 소음 유형 기준
- `src/domain/signal/fft.ts` (추가) TypeScript FFT
- `src/domain/signal/index.ts` (추가)
- `src/domain/signal/level.ts` (추가) 음량 계산
- `src/domain/signal/spectrum.ts` (추가) 피크와 대역 에너지
- `src/domain/signal/suddenEvents.ts` (추가) 갑자기 커진 소리 세기
- `src/domain/signal/testSignals.ts` (추가)
- `native/fft/fft.test.ts` (추가) g++ 빌드와 TypeScript 비교
- `src/domain/signal/analyzer.test.ts` (추가)
- `src/domain/signal/level.test.ts` (추가)
- `src/domain/signal/spectrum.test.ts` (추가)
- `native/fft/README.md` (추가) 규격과 검증 기록
- `native/fft/fft.hpp` (추가)

## 4. 실행 링크·실행 방법

실행 방법은 [프로젝트 README](../../README.md)에 있다.

## 5. 실행 화면

이 단계에서 찍은 화면은 없다.

## 6. AI 활용

| 단계 | 도구 | 어떻게 썼나 |
| --- | --- | --- |
| 코드 작성 | `claude-opus-5-6` (추론 `high`) | 배치에서 지정한 모델: opus |

**요청:**

```text
음량 계산과 C++ FFT
- 정규화된 입력의 RMS = sqrt(mean(x²)), dBFS = 20log10(RMS). 무음은 따로 표시한다. 10초와 60초 평균은 샘플 수를 반영한 제곱 평균을 먼저 구한 뒤 로그로 바꾼다. 보정하지 않았으므로 dB SPL이라고 쓰지 않는다. - FFT는 C++로 작성하고 g++로 단위 검증한다. emcc가 있으면 WebAssembly로 빌드해 연결한다. 없으면 같은 규격의 TypeScript 구현을 쓰고 실제 사용 경로를 반환값에 담는다. 빌드하지 않은 C++을 웹에서 실행 중이라고 표시하지 않는다. - DC 제거, Hann 창, 단측 스펙트럼 정규화, 상위 피크 3개(이웃한 구간의 중복 제외), 대역별 에너지. 지속 저주파, 혼합, 충격성, 불규칙, 판별 부족으로 나누고 기준을 공개한다. 대화나 특정 기기를 식별했다고 하지 않는다. 검증: 진폭 1 사인파의 정수 주기 RMS는 −3.01dBFS. 진폭 0.25에서 0.5로 바꾸면 +6.02d …
```

전체 요청과 AI 답변은 [PROMPT6](../prompts/PROMPT6%20-%20%EC%9D%8C%EB%9F%89%20%EA%B3%84%EC%82%B0%EA%B3%BC%20C%2B%2B%20FFT.md)에 있다.

## 7. 역할

| 맡은 쪽 | 맡은 일 |
| --- | --- |
| jaehyun5471-del | 지시와 승인 |
| `claude-opus-5-6` | 코드와 테스트 작성 |

## 8. 한계와 다음 계획

**한계:**
- 웹에서는 C++이 아니라 TypeScript로 계산한다
- 유형 기준값은 실측으로 검증하지 않았다
- 보정하지 않은 상대값이라 기기끼리 비교할 수 없다
- 실제 마이크 입력은 PENDING이다

**다음 계획:**
1. 마이크 모듈에서 `SignalAnalyzer`를 연결한다
2. emcc를 쓸 수 있으면 WebAssembly로 빌드해 연결한다
3. 실제 자습실 소리로 유형 기준을 확인한다

작성: 2026-12-28 09:16:16

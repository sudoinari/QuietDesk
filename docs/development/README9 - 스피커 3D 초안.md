# 9. 스피커 3D 초안

> 한 줄 소개: Three.js로 QuietDesk 스피커의 외형과 내부 부품 25개를 직접 만들었다.

## 1. 문제

**문제 한 문장:** 사용자가 스피커 외형만 보고 내부 부품의 위치와 역할을 이해하기 어렵다.

**변경 이유:** 스피커의 외형과 내부 구조를 회전하고 분해하며 부품별 역할을 확인할 수 있도록 만들었다.

**상황:**
- 제품 외형을 회전해 본다.
- 단면과 분해 화면에서 내부 구조를 살펴본다.

**근거:**
- AGENTS.md와 docs/design/speaker/의 렌더 5장을 참고했다.

## 2. 해결

**핵심 시나리오:** 단면을 연다 → 드라이버를 선택한다 → 선택한 부품이 강조된다.

| 구분 | 기능 |
| --- | --- |
| 필수 | ① 직물과 곡면 로고를 구현했다. ② 부품 선택과 분해, 정적 화면 전환을 구현했다. |
| 제외 | 실물 제작과 실제 소음 상쇄 실험은 진행하지 않았다. |

**완성 여부**
- [x] 실행 검증: PASS (워커 종료 코드 0 확인; 관련 로컬 테스트 4건 통과 (npm run typecheck, npm run lint, npm run test, npm run build); origin 연결됨 (커밋·리뷰 후속 진행, 푸시는 별도 승인))
- [ ] 사람 직접 확인: PENDING (확인 전까지 미확정)

## 3. 설계

**화면 흐름:** 외형 → 단면 → 분해 → 부품 선택 순으로 살펴본다.

**데이터 구조:**

```
speakerParts에 ID, 이름, 역할, 예시 치수, 조립 위치, 분해 위치를 담았다.
```

**기술 선택:**
- 선택과 이유: Three.js 기하와 절차적 질감으로 부품별 형태와 재질을 표현했다.
- 고르지 않은 안과 이유: 외부 모델 파일은 대회 구현 조건에 따라 사용하지 않았다.

**파일 구조 (이번에 바뀐 파일):**

- `src/three/speaker/acoustics.ts` (추가)
- `src/three/speaker/electronics.ts` (추가)
- `src/three/speaker/geometry.ts` (추가)
- `src/three/speaker/index.ts` (추가)
- `src/three/speaker/model.ts` (추가)
- `src/three/speaker/parts.ts` (추가)
- `src/three/speaker/shell.ts` (추가)
- `src/three/speaker/viewer.ts` (추가)
- `src/three/speaker/model.test.ts` (추가)
- `src/three/speaker/review-v1.md` (추가)
- `src/three/speaker/renders/exploded.jpg` (추가)
- `src/three/speaker/renders/front.jpg` (추가)
- `src/three/speaker/renders/section.jpg` (추가)
- `src/three/speaker/renders/side.jpg` (추가)

## 4. 실행 링크·실행 방법

실행 방법은 [프로젝트 README](../../README.md)에 있다.

## 5. 실행 화면

이 단계에서 찍은 화면은 없다.

## 6. AI 활용

| 단계 | 도구 | 어떻게 썼나 |
| --- | --- | --- |
| 코드 작성 | `gpt-6.3-astra` (추론 `high`) | 배치에서 지정한 모델: astra |

**요청:**

```text
스피커 3D 초안
AGENTS.md의 스피커 설명과 `docs/design/speaker/`의 렌더를 보고 Three.js 기하로 직접 만든다. 외부 모델 파일을 쓰지 않는다. - 부품마다 ID, 이름, 역할, 치수, 조립 위치, 분해 위치를 가진 표를 두고 모형이 이 표를 따른다. 외형, 단면, 분해, 부품 선택과 강조 API를 제공한다. - 단순한 도형을 이어 붙인 느낌을 피한다. 고무 캡은 천에서 매끈하게 이어지고, 로고는 몸체 곡면을 따라 도톰하게 붙고, LED 띠는 천 뒤에 숨어 빛점만 비치고, 천은 엇갈린 굵은 짜임과 요철을 가진다. - 내부 부품도 상자로 대신하지 않는다. 드라이버는 물결을 새긴 금속 콘과 구리색 테, 바스켓, 자석을, 기판은 배선 무늬, 다리가 있는 칩, 방열판, 콘덴서를, 배터리는 인쇄 필름과 니켈판을 갖춘다. 배선은 꼬인 두 가닥이고 커넥터에서 끝난다. 칩 이름은 가상 이름만 쓴다. - 자원 해제, 화면 밖 렌더 중지, 터치와 키보드 회전, WebG …
```

전체 요청과 AI 답변은 [PROMPT9](../prompts/PROMPT9%20-%20%EC%8A%A4%ED%94%BC%EC%BB%A4%203D%20%EC%B4%88%EC%95%88.md)에 있다.

## 7. 역할

| 맡은 쪽 | 맡은 일 |
| --- | --- |
| jaehyun5471-del | 지시와 승인 |
| `gpt-6.3-astra` | 코드와 테스트 작성 |

## 8. 한계와 다음 계획

**한계:**
- 기판 지지점이 부족하고 일부 부품이 겹쳐 보인다.

**다음 계획:**
1. review-v1.md를 기준으로 조립 간섭과 재질, 모바일 성능을 개선한다.

작성: 2026-12-28 09:18:54

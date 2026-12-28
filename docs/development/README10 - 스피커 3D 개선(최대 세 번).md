# 10. 스피커 3D 개선(최대 세 번)

> 한 줄 소개: 스피커 개념 모델을 돌리고, 자르고, 분해하고, 부품별로 확대해 보는 3D 뷰어다.

## 1. 문제

**문제 한 문장:** 9단계 초안은 부품이 겹치고 기판과 배선이 떠 있었으며 어두운 면이 뭉개져 내부 구조를 알아보기 어려웠다.

**변경 이유:** 초안에서 겹치고 떠 있던 부품과 뭉개진 어두운 면을 바로잡아 스피커 내부 구조를 휴대전화와 PC에서 돌리고 확대하며 알아볼 수 있게 하려고 바꿨다.

**상황:**
- 기판과 마이크가 받침 없이 떠 있었다
- 끈이 빛 고리를 가렸다
- 뒷면 천에 USB-C 구멍이 없었다

**근거:**
- `review-v1.md`의 부족한 점 목록과 `docs/design/speaker/` 참고 렌더를 기준으로 고쳤다.

## 2. 해결

**핵심 시나리오:** 분해 화면에서 기판을 고르면 분해 상태를 지킨 채 카메라가 기판 앞으로 다가간다.

| 구분 | 기능 |
| --- | --- |
| 필수 | ① 외형·단면·분해 보기 ② 정면·측면·위 구도 ③ 두 손가락, Ctrl+휠, 버튼, 키보드 확대 ④ 부품 선택과 카메라 이동 ⑤ 동작 줄이기 설정에서 즉시 이동 ⑥ WebGL이 없을 때 정적 그림 |
| 제외 | 소리 재생과 소음 상쇄 계산은 넣지 않았다 · USB-C에서 기판과 보호 회로로 가는 충전 배선은 그리지 않았다 |

**완성 여부**
- [x] 실행 검증: PASS (워커 종료 코드 0 확인; 관련 로컬 테스트 4건 통과 (npm run typecheck, npm run lint, npm run test, npm run build); origin 연결됨 (커밋·리뷰 후속 진행, 푸시는 별도 승인))
- [ ] 사람 직접 확인: PENDING (확인 전까지 미확정)

## 3. 설계

**화면 흐름:** 외형을 본다 → 단면이나 분해를 연다 → 부품을 골라 확대한다 → 초기화로 돌아간다

**데이터 구조:**

```
부품마다 ID, 크기(예시 값), 조립 위치, 분해 위치를 `parts.ts`에 둔다.
```

**기술 선택:**
- 선택과 이유: Three.js로 모형을 코드로 만들고, 화면이 바뀔 때만 그린다.
- 고르지 않은 안과 이유: 보통 휠로 확대하는 방식은 페이지 스크롤을 막아서 쓰지 않았다.

**파일 구조 (이번에 바뀐 파일):**

- `src/three/speaker/acoustics.ts` (수정) 드라이버, 울림통, 흡음재, 마이크를 만든다
- `src/three/speaker/browser.ts` (추가) 테스트용 브라우저를 연다
- `src/three/speaker/camera.ts` (추가) 구도와 카메라 이동을 계산한다
- `src/three/speaker/electronics.ts` (수정) 기판, 전지, 보호 회로, 단자, 배선을 만든다
- `src/three/speaker/geometry.ts` (수정) 면을 만들고 재질별로 합친다
- `src/three/speaker/model.ts` (수정) 부품을 조립하고 분해한다
- `src/three/speaker/parts.ts` (수정) 부품 크기와 위치를 정한다
- `src/three/speaker/shell.ts` (수정) 천, 캡, 로고, 버튼, 끈을 만든다
- `src/three/speaker/studio.ts` (추가) 조명과 그림자를 만든다
- `src/three/speaker/viewer.ts` (수정) 화면과 조작을 맡는다
- `src/three/speaker/lifecycle.test.ts` (추가) 자원 해제와 확대를 검사한다
- `src/three/speaker/model.test.ts` (수정) 치수, 교차, 받침을 검사한다
- `src/three/speaker/viewer.test.ts` (추가) 터치와 부품 선택을 검사한다
- `src/three/speaker/visual.test.ts` (추가) 확인용 화면을 찍는다
- `src/three/speaker/review-v2.md` (추가) 개선 기록과 붙이는 방법이다
- `src/three/speaker/renders/exploded.jpg` (수정)
- `src/three/speaker/renders/front.jpg` (수정)
- `src/three/speaker/renders/section.jpg` (수정)
- `src/three/speaker/renders/side.jpg` (수정)

```text
src/three/speaker/acoustics.ts         | 134 ++++++----
 src/three/speaker/electronics.ts       | 275 ++++++++++++++-------
 src/three/speaker/geometry.ts          | 111 ++++++++-
 src/three/speaker/model.test.ts        | 203 +++++++++++++--
 src/three/speaker/model.ts             |  89 +++++--
 src/three/speaker/parts.ts             |  64 ++---
 src/three/speaker/renders/exploded.jpg | Bin 210216 -> 49463 bytes
 src/three/speaker/renders/front.jpg    | Bin 223934 -> 105341 bytes
 src/three/speaker/renders/section.jpg  | Bin 159885 -> 72399 bytes
 src/three/speaker/renders/side.jpg     | Bin 141728 -> 56204 bytes
 src/three/speaker/shell.ts             | 192 +++++++++------
 src/three/speaker/viewer.ts            | 434 ++++++++++++++++++++++++---------
 12 files changed, 1105 insertions(+), 397 deletions(-)
```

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
스피커 3D 개선(최대 세 번)
앞선 초안의 화면과 부족 목록을 보고 시작한다. 한 번 고칠 때마다 화면을 다시 찍어 확인하고, 기준을 만족하면 일찍 끝낸다. - 첫째, 구조와 치수: 부품끼리 겹치지 않고 배선과 기판이 떠 있지 않으며 분해와 재조립이 정확하다. - 둘째, 재질과 빛: 천, 고무, 금속이 구분된다. 환경 조명, 톤 매핑, 부드러운 그림자, 윤곽을 살리는 뒤쪽 조명을 쓴다. 글자와 아이콘은 실제 화면 크기에서 읽힌다. Three.js에서 `scene.environment`를 쓰면 재질의 `envMapIntensity`는 적용되지 않으므로 유리 반사는 `specularIntensity`로 줄인다. - 셋째, 조작과 성능: 드래그, 초기화, 모바일 품질 조정. 확대는 두 손가락, Ctrl+휠, 버튼, 키보드로 하고 페이지 스크롤을 막지 않는다. 부품을 고르거나 누르면 좌석 시점처럼 카메라가 그 부품 앞으로 부드럽게 다가가고, 분해한 상태는 유지한다. 동작 줄이기 설정이면 …
```

전체 요청과 AI 답변은 [PROMPT10](../prompts/PROMPT10%20-%20%EC%8A%A4%ED%94%BC%EC%BB%A4%203D%20%EA%B0%9C%EC%84%A0%28%EC%B5%9C%EB%8C%80%20%EC%84%B8%20%EB%B2%88%29.md)에 있다.

## 7. 역할

| 맡은 쪽 | 맡은 일 |
| --- | --- |
| jaehyun5471-del | 지시와 승인 |
| `claude-opus-5-6` | 코드와 테스트 작성 |

## 8. 한계와 다음 계획

**한계:**
- 치수는 예시 값이고 실물 측정이 아니다
- 기본 구도의 오른쪽 캡에 옅은 점이 하나 남아 있다
- 실제 기기 성능은 재지 않았다

**다음 계획:**
1. 체험 화면에 뷰어를 붙인다
2. 실제 휴대전화에서 프레임 시간과 캡의 점을 확인한다
3. 사람이 외관을 최종 판정한다

작성: 2026-12-28 09:51:51

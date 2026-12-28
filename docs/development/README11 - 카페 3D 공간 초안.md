# 11. 카페 3D 공간 초안

> 한 줄 소개: JUNGSAN STUDY의 50석을 한 공간에서 둘러보는 Three.js 시제품을 만들었다.

## 1. 문제

**문제 한 문장:** 학생이 예약 전에 좌석별 칸막이와 주변 환경을 평면도만으로 파악하기 어렵다.

**변경 이유:** 학생이 예약 전에 실제로 앉을 위치의 시야와 주변 시설을 가상 공간에서 확인할 수 있도록 했다.

**근거:**
- 공용 좌석 모델의 50석과 눈높이 1.18m를 적용했다.

## 2. 해결

**핵심 시나리오:** 전체 보기에서 좌석을 선택하면 해당 자리로 이동하고 방향키나 드래그로 둘러볼 수 있다.

| 구분 | 기능 |
| --- | --- |
| 필수 | ① 네 종류의 좌석과 입구·라운지 시점, 예약 상태 표시, 스피커 배치 API를 구현했다. |
| 제외 | 실제 예약 확정과 완성 스피커 모델 연결은 제외했다. |

**완성 여부**
- [x] 실행 검증: PASS (워커 종료 코드 0 확인; 관련 로컬 테스트 4건 통과 (npm run typecheck, npm run lint, npm run test, npm run build); origin 연결됨 (커밋·리뷰 후속 진행, 푸시는 별도 승인))
- [ ] 사람 직접 확인: PENDING (확인 전까지 미확정)

## 3. 설계

**화면 흐름:** 전체 보기 → 좌석에서 보기 → 입구 또는 라운지 → 전체 보기로 이동한다.

**데이터 구조:**

```
SeatLayout의 id, desk, camera, speaker를 읽고 SeatOccupancy의 seatId와 state를 표시한다.
```

**기술 선택:**
- 선택과 이유: 반복 가구는 InstancedMesh로 묶어 그리기 호출을 줄였다.
- 고르지 않은 안과 이유: 사진 기반 360도 화면은 좌석마다 정확한 시점을 제공하기 어려워 사용하지 않았다.

**파일 구조 (이번에 바뀐 파일):**

- `src/three/room/RoomViewer.tsx` (추가)
- `src/three/room/architecture.ts` (추가)
- `src/three/room/camera.ts` (추가)
- `src/three/room/facilities.ts` (추가)
- `src/three/room/furniture.ts` (추가)
- `src/three/room/index.ts` (추가)
- `src/three/room/parts.ts` (추가)
- `src/three/room/room.ts` (추가)
- `src/three/room/room.test.ts` (추가)
- `src/three/room/captures/notes-01.md` (추가)
- `src/three/room/room.css` (추가)
- `src/three/room/captures/A02.jpg` (추가)
- `src/three/room/captures/F06.jpg` (추가)
- `src/three/room/captures/L08.jpg` (추가)
- `src/three/room/captures/W03.jpg` (추가)
- `src/three/room/captures/entrance.jpg` (추가)
- `src/three/room/captures/lounge.jpg` (추가)
- `src/three/room/captures/overview.jpg` (추가)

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
카페 3D 공간 초안
공용 좌석 모델을 읽어 50석 공간을 만든다. 좌표를 따로 적지 않는다. - 일반석은 둥근 칸막이의 원목 책상, 집중석은 높은 칸막이와 개별 조명의 부스, 오픈 라이브러리는 긴 공용 책상, 창가석은 창을 향한 긴 상판이다. 네 종류가 같은 상자로 보이지 않게 한다. - 곡면 의자와 다리, 콘센트, 책, 선반, 식물, 천장 조명, 유리문, 블라인드, 간판, 키오스크, 사물함 번호, 라운지 설비를 넣는다. `docs/design/references/`는 분위기만 참고한다. - 전체 보기, 좌석 1인칭, 입구와 라운지에서 서서 보기를 한 공간에서 카메라만 옮겨 제공한다. 사진을 붙인 가짜 360도를 쓰지 않는다. 좌석을 고르면 바로 그 자리의 눈높이로 이동하고 상하좌우로 둘러본다. - 예약 상태, 선택, 스피커 놓기를 바깥에서 바꿀 수 있는 API를 제공한다. 반복 가구는 인스턴스로 그린다. 검증: 좌석 ID와 카메라가 50석 모두 맞는다. 네 좌석 종류와 전체 화면 …
```

전체 요청과 AI 답변은 [PROMPT11](../prompts/PROMPT11%20-%20%EC%B9%B4%ED%8E%98%203D%20%EA%B3%B5%EA%B0%84%20%EC%B4%88%EC%95%88.md)에 있다.

## 7. 역할

| 맡은 쪽 | 맡은 일 |
| --- | --- |
| jaehyun5471-del | 지시와 승인 |
| `gpt-6.3-astra` | 코드와 테스트 작성 |

## 8. 한계와 다음 계획

**한계:**
- 작은 상태 글자와 유리 반사, 창밖 나무 표현에 개선이 필요하다.

**다음 계획:**
1. 완성 스피커 모델을 연결하고 재질과 모바일 성능을 검증한다.

작성: 2026-12-28 09:52:56

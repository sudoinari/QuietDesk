# 12. 카페 3D 공간 개선(최대 세 번)

> 한 줄 소개: 50석 자습 공간을 전체 보기, 입구, 라운지, 각 좌석의 앉은 눈높이에서 둘러보는 3D 뷰어다.

## 1. 문제

**문제 한 문장:** 초안은 가구가 단순한 상자 같았고 재질이 비슷해 보였으며 그리기 호출이 최대 34번이었다.

**변경 이유:** 앉은 자리의 모습이 어색하고 그리기 부담이 컸던 3D 초안을, 좌석을 고를 때 참고할 수 있을 만큼 자연스럽고 가볍게 만들려고 바꿨다.

**상황:**
- 예약 전에 자리에서 보이는 모습을 알고 싶다
- 휴대전화로 좌석을 살펴본다

**근거:**
- 초안 기록 `captures/notes-01.md`의 부족 목록과 같은 조건에서 잰 개선 전후 값을 썼다.

## 2. 해결

**핵심 시나리오:** 전체 보기에서 A02를 누른다 → 앉은 눈높이로 바뀐다 → 밀거나 방향키로 둘러본다 → 확대해 책상 위 스피커를 본다 → 전체 보기로 돌아간다

| 구분 | 기능 |
| --- | --- |
| 필수 | ① 50석의 앉은 시점 ② 원목, 천, 금속, 유리 재질과 햇빛 ③ 실제 비율의 스피커 ④ 터치, 키보드, 버튼으로 둘러보기와 확대 ⑤ 3D가 끊겼을 때 다시 열기 ⑥ WebGL이 없을 때 2D 지도 안내 |
| 제외 | 예약 확정 · 예약 화면 연결 · 사진을 붙인 360도 화면 |

**완성 여부**
- [x] 실행 검증: PASS (워커 종료 코드 0 확인; 관련 로컬 테스트 4건 통과 (npm run typecheck, npm run lint, npm run test, npm run build); origin 연결됨 (커밋·리뷰 후속 진행, 푸시는 별도 승인))
- [ ] 사람 직접 확인: PENDING (확인 전까지 미확정)

## 3. 설계

**화면 흐름:** 전체 보기, 입구, 라운지 버튼이나 좌석 목록으로 시점을 고르고 아래 버튼으로 방향과 크기를 바꾼다.

**데이터 구조:**

```
좌석, 벽, 가구 위치는 `src/domain/seats/`에서 읽고, 부품마다 모양, 재질, 색, 위치, 소속 가구를 적는다.
```

**기술 선택:**
- 선택과 이유: Three.js에서 모양이 같은 부품을 한 번에 그리고, 재질 차이는 부품별 값으로 전달한다.
- 고르지 않은 안과 이유: 환경 그림으로 반사를 만들고 그림자를 두 장 쓰는 방식은 느려서 뺐다.

**파일 구조 (이번에 바뀐 파일):**

- `src/three/room/RoomViewer.tsx` (수정)
- `src/three/room/architecture.ts` (수정)
- `src/three/room/browser.ts` (추가)
- `src/three/room/camera.ts` (수정)
- `src/three/room/facilities.ts` (수정)
- `src/three/room/furniture.ts` (수정)
- `src/three/room/materials.ts` (추가)
- `src/three/room/parts.ts` (수정)
- `src/three/room/room.ts` (수정)
- `src/three/room/speaker.ts` (추가)
- `src/three/room/stage.ts` (추가)
- `src/three/room/room.test.ts` (수정)
- `src/three/room/structure.test.ts` (추가)
- `src/three/room/viewer.test.ts` (추가)
- `src/three/room/captures/notes-02.md` (추가)
- `src/three/room/room.css` (수정)
- `src/three/room/captures/02-A02.jpg` (추가)
- `src/three/room/captures/02-F06.jpg` (추가)
- `src/three/room/captures/02-L08.jpg` (추가)
- `src/three/room/captures/02-W03.jpg` (추가)
- `src/three/room/captures/02-entrance.jpg` (추가)
- `src/three/room/captures/02-lounge.jpg` (추가)
- `src/three/room/captures/02-overview.jpg` (추가)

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
카페 3D 공간 개선(최대 세 번)
초안의 화면과 부족 목록을 보고 시작한다. 한 번 고칠 때마다 화면으로 확인하고, 기준을 만족하면 일찍 끝낸다. - 첫째, 구조와 치수: 가구 비례, 겹침, 벽 뚫림, 통로 폭, 카메라가 가구 안에 들어가는 문제. - 둘째, 재질과 빛: 원목 결, 천, 금속, 유리의 거칠기 차이, 자연광과 천장 조명, 접촉 그림자, 시각적 깊이. - 셋째, 조작과 성능: 터치, 키보드, 화면 회전, 모바일 품질, 그리기 호출 수, 자원 해제. 좌석 책상 위에는 완성된 스피커 모델을 실제 비율로 놓는다. 합격 기준: 앉은 화면에서 책상과 칸막이가 자연스럽고 어떤 좌석도 벽이나 가구에 시야가 막히지 않는다. 개선 전후의 그리기 호출 수와 프레임 시간을 기록한다.
```

전체 요청과 AI 답변은 [PROMPT12](../prompts/PROMPT12%20-%20%EC%B9%B4%ED%8E%98%203D%20%EA%B3%B5%EA%B0%84%20%EA%B0%9C%EC%84%A0%28%EC%B5%9C%EB%8C%80%20%EC%84%B8%20%EB%B2%88%29.md)에 있다.

## 7. 역할

| 맡은 쪽 | 맡은 일 |
| --- | --- |
| jaehyun5471-del | 지시와 승인 |
| `claude-opus-5-6` | 코드와 테스트 작성 |

## 8. 한계와 다음 계획

**한계:**
- 프레임 시간은 실제 기기 값이 아니다
- 집중석 선반 그림자 끝이 조금 거칠다
- 390px 전체 보기에서는 좌석 번호가 작아 확대하거나 목록을 써야 한다

**다음 계획:**
1. 예약 화면에 연결한다
2. 실제 휴대전화와 태블릿에서 조작감과 프레임 시간을 확인한다
3. 홈 테스트의 시간 초과를 고친다

작성: 2026-12-28 10:37:46

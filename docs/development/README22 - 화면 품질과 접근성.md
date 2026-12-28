# 22. 화면 품질과 접근성

> 한 줄 소개: 모든 화면의 선택 버튼과 제목을 통일하고, 소음 지도와 체험 화면의 틀린 표시를 바로잡았다.

## 1. 문제

**문제 한 문장:** 화면마다 선택 버튼 모양과 제목 크기가 달랐고, 소음 지도는 합성 예시 한 건을 '평균'으로, 내 고정석을 '시간 겹침'으로 잘못 보여 줬다.

**변경 이유:** 화면마다 다른 선택 표시와 소음 지도·체험 화면의 틀린 문구 때문에 사용자가 상태를 잘못 읽는 문제를 없애려고 바꿨다.

**상황:**
- 320px 휴대전화에서 좌석 상태 글자를 읽을 때
- 고정석 회원이 소음 지도에서 자기 자리를 볼 때
- 사흘 뒤 시각으로 좌석 추천을 받으려 할 때

**근거:**
- 고치기 전 화면을 320, 390, 768, 1024, 1440px와 가로 방향 844×390에서 찍어 확인한 문제만 고쳤다.

## 2. 해결

**핵심 시나리오:** 소음 지도를 연다 → 예약 시작을 48시간보다 뒤로 고른다 → 고를 수 있는 범위를 안내받는다 → 시각을 고친다 → 이용 시간 내내 빈자리를 확인한다

| 구분 | 기능 |
| --- | --- |
| 필수 | ① 공용 전환 버튼 모양 `qd-segment` ② 48시간 범위 안내 ③ 연령 버튼의 dBA 단위 ④ 세 가지 화면 크기의 자동 촬영 검사 |
| 제외 | 새 화면과 새 기능 · 실제 음압 측정 · 원격 DB 변경과 배포 |

**완성 여부**
- [x] 실행 검증: PASS (워커 종료 코드 0 확인; 관련 로컬 테스트 4건 통과 (npm run typecheck, npm run lint, npm run test, npm run build); origin 연결됨 (커밋·리뷰 후속 진행, 푸시는 별도 승인))
- [ ] 사람 직접 확인: PENDING (확인 전까지 미확정)

## 3. 설계

**화면 흐름:** 좌석 예약 → 내 좌석 → 소음 제어 체험 → 소음 지도 → 좌석 이동

**기술 선택:**
- 선택과 이유: 전환 버튼 모양을 `controls.css` 한곳에 두어 예약, 이용권, 체험, 소음 지도가 함께 쓴다.
- 고르지 않은 안과 이유: 예약 화면의 48시간 제한을 늘리는 대신 소음 지도의 입력 범위를 예약 화면에 맞췄다.

**파일 구조 (이번에 바뀐 파일):**

- `src/audio/mic/MicPanel.tsx` (수정)
- `src/audio/sound/SoundPanel.tsx` (수정)
- `src/pages/admin/index.tsx` (수정)
- `src/pages/booking/Booking.tsx` (수정)
- `src/pages/booking/SeatMap.tsx` (수정)
- `src/pages/booking/SeatPicker.tsx` (수정)
- `src/pages/booking/index.tsx` (수정)
- `src/pages/experience/SpeakerStory.tsx` (수정)
- `src/pages/experience/WaveLab.tsx` (수정) 원본과 역위상, 합친 파형을 계산해 그린다
- `src/pages/experience/index.tsx` (수정)
- `src/pages/extras/index.tsx` (수정)
- `src/pages/history/index.tsx` (수정)
- `src/pages/my-seat/index.tsx` (수정)
- `src/pages/noise-map/SeatMap.tsx` (수정)
- `src/pages/noise-map/Suggestions.tsx` (수정)
- `src/pages/noise-map/VisitTime.tsx` (수정) 예약 시작과 이용 시간을 받고 범위를 검사한다
- `src/pages/noise-map/index.tsx` (수정) 소음 기록과 빈자리, 추천을 한 화면에 모은다
- `src/pages/passes/index.tsx` (수정)
- `src/pages/research/space/index.tsx` (수정)
- `e2e/quality.spec.ts` (추가) 세 가지 화면 크기로 주요 상태를 찍고 넘침과 이름 없는 버튼을 찾는다
- `src/pages/experience/experience.test.tsx` (수정)
- `src/pages/noise-map/noise-map.test.tsx` (수정)
- `src/pages/research/space/space.test.tsx` (수정)
- `src/pages/experience/experience.css` (수정)
- `src/pages/noise-map/noise-map.css` (수정)
- `src/pages/research/space/space.css` (수정)
- `src/styles/controls.css` (수정) 공용 버튼과 전환 버튼의 모양을 정한다

```text
src/audio/mic/MicPanel.tsx               | 12 ++++----
 src/audio/sound/SoundPanel.tsx           | 35 ++++++++++-------------
 src/pages/admin/index.tsx                |  2 +-
 src/pages/booking/Booking.tsx            |  2 +-
 src/pages/booking/SeatMap.tsx            |  2 +-
 src/pages/booking/SeatPicker.tsx         |  4 +--
 src/pages/booking/index.tsx              |  2 +-
 src/pages/experience/SpeakerStory.tsx    |  8 +++---
 src/pages/experience/WaveLab.tsx         |  6 ++--
 src/pages/experience/experience.css      | 48 ++++++++++++--------------------
 src/pages/experience/experience.test.tsx |  6 +++-
 src/pages/experience/index.tsx           |  4 +--
 src/pages/extras/index.tsx               |  2 +-
 src/pages/history/index.tsx              |  2 +-
 src/pages/my-seat/index.tsx              |  2 +-
 src/pages/noise-map/SeatMap.tsx          | 19 ++++++++-----
 src/pages/noise-map/Suggestions.tsx      |  2 +-
 src/pages/noise-map/VisitTime.tsx        | 16 +++++++----
 src/pages/noise-map/index.tsx            | 41 ++++++++++++++-------------
 src/pages/noise-map/noise-map.css        | 18 ++----------
 src/pages/noise-map/noise-map.test.tsx   | 28 ++++++++++++++++++-
 src/pages/passes/index.tsx               |  8 +++---
 src/pages/research/space/index.tsx       |  4 ++-
 src/pages/research/space/space.css       |  8 ++++--
 src/pages/research/space/space.test.tsx  |  4 +--
 src/styles/controls.css                  | 32 ++++++++++++++++++++-
 26 files changed, 181 insertions(+), 136 deletions(-)
```

## 4. 실행 링크·실행 방법

실행 방법은 [프로젝트 README](../../README.md)에 있다.

## 5. 실행 화면

이 단계에서 찍은 화면은 없다.

## 6. AI 활용

| 단계 | 도구 | 어떻게 썼나 |
| --- | --- | --- |
| 코드 작성 | `claude-opus-5-6` (추론 `medium`) | 마감 때문에 추론 강도를 낮춤 |

**요청:**

```text
화면 품질과 접근성
실제 브라우저 화면을 보고 확인된 문제만 고친다. 새 기능을 넣지 않는다. - 다섯 메뉴와 내 좌석, 연구 화면을 320, 390, 768, 1024, 1440px와 가로 방향에서 찍는다. 겹침, 잘림, 여백, 글자 위계, 버튼 크기, 명암, 포커스 순서, 스크린리더 라벨, 움직임 줄이기, 로딩·빈·실패 상태를 확인한다. - 로고, 색, 버튼, 선택 상태를 모든 화면에서 통일한다. 카드와 설명 문구가 많은 곳을 줄인다. - 고친 화면은 전후를 같은 크기로 비교한다.
   - 15, 19, 20단계(예약·결제, 소음 제어 체험, 소음 지도)는 가벼운 모델이 만들었다. 이 화면들의 동작, 계산, 문구, 접근성을 특히 꼼꼼히 확인하고 틀린 곳을 고친다. 재지 않은 값은 '예시 값'으로 표시한다.
```

전체 요청과 AI 답변은 [PROMPT22](../prompts/PROMPT22%20-%20%ED%99%94%EB%A9%B4%20%ED%92%88%EC%A7%88%EA%B3%BC%20%EC%A0%91%EA%B7%BC%EC%84%B1.md)에 있다.

## 7. 역할

| 맡은 쪽 | 맡은 일 |
| --- | --- |
| jaehyun5471-del | 지시와 승인 |
| `claude-opus-5-6` | 코드와 테스트 작성 |

## 8. 한계와 다음 계획

**한계:**
- 명암비를 수치로 재지 않았다
- 실제 휴대전화와 스크린리더로 확인하지 않았다
- 1024px 전체 지도의 좌석 상태 글자는 자리가 좁아 여전히 작다

**다음 계획:**
1. 실제 기기와 스크린리더로 확인한다
2. 쓰지 않는 파일 두 개의 삭제 여부를 정한다

작성: 2026-12-28 12:57:12

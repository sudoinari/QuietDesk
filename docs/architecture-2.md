# 화면 흐름과 모듈 관계 2판 (21단계 통합 뒤)

`architecture.md`는 뼈대를 만들 때의 기록이다. 지금 동작은 이 문서를 따른다. "다른 단계가 지킬 약속"과 예시 규칙은 1판과 같다.

```mermaid
flowchart TB
  HOME["홈 /<br/>스피커 3D, 공간 3D"] -->|고른 자리| BOOK["좌석 예약 /booking"]
  HOME --> EXP["소음 제어 체험 /experience"]
  PASS["이용권 /passes"] -->|이 이용권으로 예약| BOOK
  BOOK --> SEAT["내 좌석 /my-seat"]
  SEAT -->|좌석 이동| MOVE["/booking?mode=move"] --> SEAT
  SEAT --> EXP
  EXP -->|스피커 추가 신청| ADD["/my-seat?panel=speaker&next=/experience"] -->|모의 결제 뒤| EXP
  SEAT --> NOISE["소음 지도 /noise-map"]
  NOISE -->|추천 자리와 시간| BOOK
  SEAT --> EXTRA["출입증과 사물함 /extras"]
  AUTH["계정 /auth?next=원래 화면"] -->|로그인 뒤| BACK["원래 화면"]
```

## 같은 상태를 쓰는 방법

- 모든 화면은 `useCurrentUse()`의 이용 상태와 `usePermission()`의 권한을 읽는다. 화면마다 따로 저장하지 않는다.
- 외출, 정산, 연장 한도, 이용권 계산은 `src/domain`에만 있다. 데모 저장소는 자료를 골라 넘기고 결과를 저장한다. 서버 SQL이 같은 결과를 내는지는 `supabase/tests/parity.test.ts`가 비교한다.

## 마이크와 소리를 함께 멈추는 방법

| 모드 | 멈춤을 전하는 길 |
| --- | --- |
| 데모 | localStorage에 멈춘 횟수와 이유를 저장한다. 다른 탭은 `storage` 이벤트나 다음 조회에서 횟수가 늘어난 것을 보고 멈춘다. 같은 브라우저 안에서만 된다. |
| 서버 | `member_signals`의 멈춤 번호를 올린다. 다른 기기는 Realtime이나 다시 읽기로 번호를 받는다. |

- 외출, 이동, 퇴실, 만료, 로그아웃이 모두 이 길을 쓴다. 복귀해도 저절로 다시 켜지 않는다.
- 데모 상태는 만든 지 하루가 지나면 버리고 새로 시작한다(예시 값).

## 연결이 끊겼을 때

- 맨 위에 "연결이 끊겨 예약을 확정할 수 없어요"를 보여 주고 예약 확인 버튼을 막는다.
- 확인 창을 연 뒤에 끊기면 예약, 이용권 구매, 이동을 보내지 않고 알린다.
- 보낸 뒤 응답만 잃었으면 같은 요청 번호로 다시 보내 한 번만 처리한다.

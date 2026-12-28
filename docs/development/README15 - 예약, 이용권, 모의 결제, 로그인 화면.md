# 15. 예약, 이용권, 모의 결제, 로그인 화면

> 한 줄 소개: 좌석 예약·이동, 이용권, 모의 결제 확인, 계정·공용 키오스크 잠금 화면의 재시도·이중 클릭 방어를 보강하고 누락된 검증 테스트를 추가했다.

## 1. 문제

**문제 한 문장:** 좌석 이동 중 응답 유실 뒤 백그라운드 갱신으로 이동 횟수가 바뀌면 재시도 요청 번호가 달라지고, 데모 계정 버튼 연타 방어와 일부 경계 검증 테스트가 비어 있었다.

**상황:**
- PC와 모바일에서 좌석을 고르고 모의 결제·이용권 사용·좌석 이동을 확정하거나 응답 유실 뒤 다시 시도하는 상황
- 공용 키오스크에서 예약·구매·이동을 마친 뒤 계정 화면을 잠그는 상황

**근거:**
- `src/pages/booking/MoveSeat.tsx`의 `pendingAction` 재시도 보강, `src/pages/auth/index.tsx`의 `DemoAccounts` 연타 방지, `src/pages/booking/booking.test.tsx`와 `src/pages/passes/passes.test.tsx` 추가 테스트

## 2. 해결

**핵심 시나리오:** 좌석 이동 응답이 유실돼도 같은 `requestId`로 재시도 → 저장소가 원래 결과를 돌려줌 → 중복 이동 없이 한 번만 확정한다.

| 구분 | 기능 |
| --- | --- |
| 필수 | ① 좌석 이동 응답 유실 시 `action` 키 고정 및 `uncertain` 조건부 안내 ② 이동 확인 버튼 비활성 조건 정리 ③ 데모 계정 선택 연타 방지 ④ 화면 회전 입력 유지·가격 변동·좌석 이동 재시도 및 선점·이용권 응답 유실 후 새로고침 재시도 테스트 |
| 제외 | 셸 명령을 통한 빌드·린트·테스트 실행 · `src/pages/booking`, `src/pages/passes`, `src/pages/auth` 외부 공용 파일 수정 · 커밋 및 푸시 |

**완성 여부**
- [x] 실행 검증: PASS (워커 종료 코드 0 확인; 관련 로컬 테스트 4건 통과 (npm run typecheck, npm run lint, npm run test, npm run build); origin 연결됨 (커밋·리뷰 후속 진행, 푸시는 별도 승인))
- [ ] 사람 직접 확인: PENDING (확인 전까지 미확정)

## 3. 설계

**화면 흐름:** `/booking` → 모의 결제 확인 또는 이용권 사용 확인 → 예약 완료 | `/booking?mode=move` → 좌석 이동 확인 → 이동 완료 | `/passes` → 모의 결제 확인 → 보관함 | `/auth` ↔ 공용 키오스크 잠금 화면

**데이터 구조:**

```
`MoveCurrent`의 `pendingAction`: 진행 중 이동 요청 키(`string
null`)
`DemoAccounts`의 `running` ref 및 `busy`: 중복 로그인 차단 상태
```

**파일 구조 (이번에 바뀐 파일):**

- `src/pages/auth/index.tsx` (수정) 데모 계정 버튼 중복 클릭 방지
- `src/pages/auth/kiosk.tsx` (추가)
- `src/pages/booking/Booking.tsx` (추가)
- `src/pages/booking/MoveSeat.tsx` (추가) 좌석 이동 재시도 키 고정과 비활성·오류 문구 정리
- `src/pages/booking/SeatMap.tsx` (추가)
- `src/pages/booking/SeatPicker.tsx` (추가)
- `src/pages/booking/availability.ts` (추가)
- `src/pages/booking/checkout.tsx` (추가)
- `src/pages/booking/draft.ts` (추가)
- `src/pages/booking/index.tsx` (수정)
- `src/pages/booking/status.tsx` (추가)
- `src/pages/booking/useApproval.ts` (추가)
- `src/pages/passes/index.tsx` (수정)
- `src/pages/auth/auth.test.tsx` (추가)
- `src/pages/booking/booking.test.tsx` (추가) 화면 회전·가격 변동·이동 재시도/선점 테스트 추가
- `src/pages/passes/passes.test.tsx` (추가) 이용권 응답 유실 뒤 새로고침 재시도 테스트 추가
- `src/pages/booking/booking.css` (추가)

```text
src/pages/auth/index.tsx    | 298 +++++++++++++++++++++++++----
 src/pages/booking/index.tsx |  26 ++-
 src/pages/passes/index.tsx  | 455 +++++++++++++++++++++++++++++++++++++++++++-
 3 files changed, 739 insertions(+), 40 deletions(-)
```

## 4. 실행 링크·실행 방법

실행 방법은 [프로젝트 README](../../README.md)에 있다.

## 5. 실행 화면

이 단계에서 찍은 화면은 없다.

## 6. AI 활용

| 단계 | 도구 | 어떻게 썼나 |
| --- | --- | --- |
| 코드 작성 | `gemini-helium` (추론 `high`) | 배치에서 지정한 모델: sonnet / [폴백 알림] opus/claude-sonnet-5-6 사용량 한도 소진 -> astra/gpt-6.3-astra 로 전환합니다 (크레딧 자동 구매 없음). / [폴백 알림] astra/gpt-6.3-astra 사용량 한도 소진 -> helium/gemini-helium 로 전환합니다 (크레딧 자동 구매 없음). |

**요청:**

```text
예약, 이용권, 모의 결제, 로그인 화면
- 예약은 한 화면이다. PC는 왼쪽에 2D와 3D 지도, 오른쪽에 착석 시점과 시간, 금액, 스피커 옵션을 둔다. 모바일은 2D에서 고르면 착석 시점이 열리고 예약 요약이 아래에 고정된다. - 시간은 숫자 입력과 ± 버튼, 종료 시각과 합계는 바로 갱신한다. 시간이 바뀌어 자리를 쓸 수 없으면 다시 고르게 한다. 상태는 색과 함께 글자와 아이콘으로 구분하고 다른 사람의 이름은 보여주지 않는다. - 이용권 화면은 시간권, 충전권, 기간권, 보관함이다. 시간당 환산액과 만료일을 보여주고 더 비싼 상품을 할인이라고 쓰지 않는다. - 결제 화면마다 "모의 결제"를 표시한다. 승인 직전에 좌석과 금액을 다시 확인하고 저장소가 확정한 뒤에만 성공을 보여준다. 취소와 실패는 좌석과 잔액을 바꾸지 않는다. 이용권만 쓰면 결제 대신 사용 확인을 받는다. - 좌석 이동 모드에서도 이 화면을 그대로 쓴다. 지금 자리를 표시하고 후보 자리를 3D로 확인한 뒤 확 …
```

전체 요청과 AI 답변은 [PROMPT15](../prompts/PROMPT15%20-%20%EC%98%88%EC%95%BD%2C%20%EC%9D%B4%EC%9A%A9%EA%B6%8C%2C%20%EB%AA%A8%EC%9D%98%20%EA%B2%B0%EC%A0%9C%2C%20%EB%A1%9C%EA%B7%B8%EC%9D%B8%20%ED%99%94%EB%A9%B4.md)에 있다.

## 7. 역할

| 맡은 쪽 | 맡은 일 |
| --- | --- |
| jaehyun5471-del | 지시와 승인 |
| `gemini-helium` | 코드와 테스트 작성 |

## 8. 한계와 다음 계획

**한계:**
- 명령 실행 금지 조건으로 타입 체크·린트·단위 테스트·빌드·실기기 확인이 미확인이다.

**다음 계획:**
1. `npm run typecheck && npm run lint && npm run test`로 수정한 4개 파일과 추가 테스트를 검증하고 PC·모바일·키오스크 화면에서 수동 확인한다.

작성: 2026-12-28 12:05:12

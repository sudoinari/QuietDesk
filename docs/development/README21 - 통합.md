# 21. 통합

> 한 줄 소개: 홈, 예약, 내 좌석, 소음 제어 체험, 소음 지도가 하나의 좌석과 권한 상태로 이어지는 통합 단계다.

## 1. 문제

**문제 한 문장:** 화면마다 기능은 있었지만 홈의 3D가 비어 있었고, 한 탭에서 외출해도 다른 탭의 마이크와 소리가 멈춘다는 보장이 없었다.

**변경 이유:** 화면마다 따로 움직이던 예약, 스피커, 마이크 상태를 하나로 이어, 한 탭에서 외출하거나 퇴실해도 다른 탭의 마이크와 소리가 켜진 채 남는 문제를 막으려고 바꿨다.

**상황:**
- 체험 화면을 보다가 로그인하면 보던 화면으로 돌아와야 한다
- 두 탭을 열어 둔 회원이 한쪽에서 외출하면 다른 쪽 마이크도 꺼져야 한다

## 2. 해결

**핵심 시나리오:** 소음 제어 체험에서 계정 열기 → 체험 화면으로 복귀 → A01과 스피커 예약, 모의 결제 → 입실 → 둘째 탭에서 마이크 연결 → 첫 탭에서 외출 → 둘째 탭의 측정이 멈춘다

| 구분 | 기능 |
| --- | --- |
| 필수 | ① 홈의 스피커 3D와 공간 3D 보기 ② 로그인과 스피커 결제 뒤 원래 화면 복귀 ③ 외출, 이동, 퇴실, 만료, 로그아웃 때 다른 탭과 기기의 마이크와 소리 정지 ④ 외출 50분 알림을 다른 화면에도 표시 ⑤ 연결이 끊기면 예약, 구매, 이동 막기 ⑥ 소음 지도 추천 자리로 바로 예약 |
| 제외 | 원격 DB 적용 · 배포 · 실제 결제와 출입 장치 연결 |

**완성 여부**
- [x] 실행 검증: PASS (워커 종료 코드 0 확인; 관련 로컬 테스트 4건 통과 (npm run typecheck, npm run lint, npm run test, npm run build); origin 연결됨 (커밋·리뷰 후속 진행, 푸시는 별도 승인))
- [ ] 사람 직접 확인: PENDING (확인 전까지 미확정)

## 3. 설계

**화면 흐름:** 홈 → 좌석 예약 → 내 좌석 → 소음 제어 체험 → 스피커 추가 신청 → 체험으로 복귀, 소음 지도 → 추천 자리 예약

**데이터 구조:**

```
데모 상태에 만든 시각 `createdAt`과 정지 횟수·이유 `stops`를 더했다. 서버는 `member_signals`의 정지 이유에 `signed-out`을 더했다.
```

**기술 선택:**
- 선택과 이유: 데모는 localStorage와 storage 이벤트로 탭끼리 상태를 맞추고, 정지 횟수를 저장해 놓친 정지도 다음 조회에서 알아낸다.
- 고르지 않은 안과 이유: 홈을 열 때 3D를 바로 불러오는 방법은 첫 화면이 무거워져 고르지 않았다.

**파일 구조 (이번에 바뀐 파일):**

- `src/app/Layout.tsx` (수정)
- `src/app/OutingNotice.tsx` (추가) 외출 50분 알림을 보여 준다
- `src/app/next.ts` (추가) 돌아갈 주소를 안전하게 읽고 만든다
- `src/data/createServices.ts` (수정)
- `src/data/memory/rules.ts` (수정)
- `src/data/memory/seed.ts` (수정)
- `src/data/memory/services.ts` (수정)
- `src/data/memory/state.ts` (수정)
- `src/data/memory/store.ts` (수정) 데모 상태를 저장하고 다른 탭과 맞춘다
- `src/data/supabase/auth.ts` (수정)
- `src/data/supabase/index.ts` (수정)
- `src/data/supabase/signals.ts` (수정)
- `src/domain/pricing/passes.ts` (수정)
- `src/pages/admin/Dashboard.tsx` (수정)
- `src/pages/auth/index.tsx` (수정)
- `src/pages/booking/Booking.tsx` (수정)
- `src/pages/booking/MoveSeat.tsx` (수정)
- `src/pages/booking/availability.ts` (수정)
- `src/pages/booking/useApproval.ts` (수정)
- `src/pages/experience/MemberArea.tsx` (수정)
- `src/pages/home/Viewers.tsx` (추가) 홈에서 스피커와 공간 3D를 연다
- `src/pages/home/index.tsx` (수정)
- `src/pages/my-seat/CurrentSeat.tsx` (수정)
- `src/pages/my-seat/SignedOut.tsx` (수정)
- `src/pages/my-seat/index.tsx` (수정)
- `src/pages/my-seat/panels.tsx` (수정)
- `src/pages/noise-map/index.tsx` (수정)
- `src/pages/passes/index.tsx` (수정)
- `src/test/setup.ts` (수정)
- `src/test/sharedStorage.ts` (추가)
- `src/three/speaker/browser.ts` (수정)
- `src/three/speaker/viewer.ts` (수정)
- `e2e/flow.spec.ts` (추가) 실제 브라우저 두 탭과 홈 3D를 검사한다
- `e2e/routes.spec.ts` (수정)
- `src/app/flow.test.tsx` (추가) 예약부터 퇴실, 재방문, 두 탭 정지를 검사한다
- `src/app/next.test.ts` (추가)
- `src/data/memory/tabs.test.ts` (추가)
- `src/data/supabase/auth.test.ts` (수정)
- `src/domain/extras/extras.test.ts` (수정)
- `src/pages/booking/booking.test.tsx` (수정)
- `src/pages/experience/experience.test.tsx` (수정)
- `src/pages/home/home.test.tsx` (수정)
- `src/pages/my-seat/my-seat.test.tsx` (수정)
- `supabase/tests/flow.test.ts` (추가) 서버 SQL로 같은 흐름을 검사한다
- `docs/architecture-2.md` (추가)
- `src/pages/home/home.css` (수정)
- `supabase/README-2.md` (추가)
- `supabase/migrations/20261228090400_sign_out.sql` (추가) 로그아웃을 다른 기기에 알린다

```text
e2e/routes.spec.ts                       |   3 +-
 src/app/Layout.tsx                       |   7 +-
 src/data/createServices.ts               |  20 ++-
 src/data/memory/rules.ts                 | 163 +++++++-----------------
 src/data/memory/seed.ts                  |   4 +-
 src/data/memory/services.ts              | 210 +++++++++++++------------------
 src/data/memory/state.ts                 |   7 +-
 src/data/memory/store.ts                 |  60 +++++++--
 src/data/supabase/auth.test.ts           |  32 ++++-
 src/data/supabase/auth.ts                |  11 +-
 src/data/supabase/index.ts               |   1 +
 src/data/supabase/signals.ts             |   2 +-
 src/domain/extras/extras.test.ts         |   2 -
 src/domain/pricing/passes.ts             |  19 +++
 src/pages/admin/Dashboard.tsx            |   4 +-
 src/pages/auth/index.tsx                 |  15 ++-
 src/pages/booking/Booking.tsx            |  23 ++--
 src/pages/booking/MoveSeat.tsx           |   8 +-
 src/pages/booking/availability.ts        |  42 ++++---
 src/pages/booking/booking.test.tsx       |  72 ++++++++++-
 src/pages/booking/useApproval.ts         |   6 +-
 src/pages/experience/MemberArea.tsx      |   9 +-
 src/pages/experience/experience.test.tsx |   5 +-
 src/pages/home/home.css                  |  20 ++-
 src/pages/home/home.test.tsx             |  34 ++++-
 src/pages/home/index.tsx                 |  28 ++++-
 src/pages/my-seat/CurrentSeat.tsx        |  34 +++--
 src/pages/my-seat/SignedOut.tsx          |  11 +-
 src/pages/my-seat/index.tsx              |  20 ++-
 src/pages/my-seat/my-seat.test.tsx       |  11 +-
 src/pages/my-seat/panels.tsx             | 136 ++------------------
 src/pages/noise-map/index.tsx            |   4 +-
 src/pages/passes/index.tsx               |   4 +-
 src/test/setup.ts                        |   1 +
 src/three/speaker/browser.ts             |   2 +-
 src/three/speaker/viewer.ts              |   5 +-
 36 files changed, 559 insertions(+), 476 deletions(-)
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
통합
지금까지의 통합 요청을 모아 처리한다. 이미 동작하는 부분을 다시 만들지 않는다. - 홈에 스피커와 공간 3D를 연결한다. 예약, 내 좌석, 체험, 소음 지도, 추천, 이동이 같은 좌석과 권한 상태를 쓰게 한다. 로그인이나 결제 뒤에는 원래 화면으로 돌아온다. - 외출, 이동, 퇴실, 만료, 로그아웃이 다른 탭과 기기의 마이크와 소리까지 멈추게 한다. - 서버 모드와 데모 모드에서 같은 흐름이 동작한다. 연결이 끊기면 표시하고 오프라인 예약을 성공으로 처리하지 않는다. - 중복 코드, 쓰지 않는 의존성, 남은 "준비 중" 화면을 정리한다. 검증: 예약, 모의 결제, 입실, 스피커 추가, 분석, 외출, 복귀, 이동, 연장, 퇴실과 이용권을 가진 재방문 흐름의 통합 테스트.
```

전체 요청과 AI 답변은 [PROMPT21](../prompts/PROMPT21%20-%20%ED%86%B5%ED%95%A9.md)에 있다.

## 7. 역할

| 맡은 쪽 | 맡은 일 |
| --- | --- |
| jaehyun5471-del | 지시와 승인 |
| `claude-opus-5-6` | 코드와 테스트 작성 |

## 8. 한계와 다음 계획

**한계:**
- 서버 모드에서 로그아웃하면 다른 기기는 마이크와 소리만 멈추고 로그인은 유지된다
- 연결이 끊겨 2초 안에 알리지 못하면 다른 기기는 멈추지 않는다
- 데모의 탭 공유는 같은 브라우저 안에서만 되고 하루가 지나면 새로 시작한다

**다음 계획:**
1. 사용자 승인 뒤 새 SQL 적용
2. 실제 기기 두 대와 실제 마이크로 정지 확인
3. 참조 없는 파일 두 개 삭제

작성: 2026-12-28 12:38:28

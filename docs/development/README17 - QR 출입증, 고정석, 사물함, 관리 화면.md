# 17. QR 출입증, 고정석, 사물함, 관리 화면

> 한 줄 소개: QR 출입증, 고정석, 사물함을 쓰는 화면과 익명 좌석 현황을 보는 관리 화면을 만들었다.

## 1. 문제

**문제 한 문장:** 자습실 이용자는 출입 확인, 자리 고정, 짐 보관을 할 화면이 없었고 관리자는 좌석 상황을 한곳에서 볼 수 없었다.

**변경 이유:** 이용자가 개인정보 없는 일회용 QR로 출입을 확인하고 고정석과 사물함을 중복 없이 빌리며, 관리자가 개인을 드러내지 않는 숫자로 좌석 상황을 파악할 수 있게 하려고 만들었다.

**상황:**
- 예약한 이용자가 출입 QR을 만든다
- 이용자가 고정석이나 사물함을 빌린다
- 관리자가 좌석 현황을 본다

**근거:**
- `QuietDesk-Batch-Final.md` 17단계, 새 테스트 22개

## 2. 해결

**핵심 시나리오:** '출입증과 사물함'에서 'QR 만들기'를 누르면 QR과 남은 초가 나오고, '가상 게이트에서 확인'을 누르면 한 번만 확인된다.

| 구분 | 기능 |
| --- | --- |
| 필수 | ① 일회용 QR 출입증 ② 30일 고정석권 모의 구매 ③ 사물함 12칸 대여·반납 ④ 관리자 좌석 현황과 익명 집계 ⑤ 세 부가 기능 개별 끄기 |
| 제외 | 실제 출입문 제어 · 실제 결제 · QR 카메라 스캔 · 고정석권으로 예약하는 화면 |

**완성 여부**
- [x] 실행 검증: PASS (워커 종료 코드 0 확인; 관련 로컬 테스트 4건 통과 (npm run typecheck, npm run lint, npm run test, npm run build); origin 연결됨 (커밋·리뷰 후속 진행, 푸시는 별도 승인))
- [ ] 사람 직접 확인: PENDING (확인 전까지 미확정)

## 3. 설계

**화면 흐름:** 출입증과 사물함 → QR 확인 / 모의 결제 확인 → 결과 안내 | 계정(관리자) → 관리

**데이터 구조:**

```
EntryCode: code, expiresAt
Pass(고정석): seatId, expiresAt
LockerRental: lockerNumber, range, status
ZoneStatus: zone, total, inUse, away, reserved, fixed, free
```

**기술 선택:**
- 선택과 이유: `qrcode`가 계산한 칸을 SVG로 직접 그려 QR에 일회용 코드만 담는다. 만료, 재사용, 중복 대여는 저장소가 판단한다. 구역별 좌석은 외출, 이용, 예약, 고정 순으로 한 번만 센다.
- 고르지 않은 안과 이유: QR을 캔버스 그림으로 만드는 방법은 테스트 환경에서 확인하기 어려워 쓰지 않았다.

**파일 구조 (이번에 바뀐 파일):**

- `src/domain/extras/adminStats.ts` (추가)
- `src/domain/extras/entryPass.ts` (추가) QR 대상 예약과 남은 시간, QR 모양 계산
- `src/domain/extras/index.ts` (추가)
- `src/domain/extras/rentals.ts` (추가)
- `src/pages/admin/Dashboard.tsx` (추가)
- `src/pages/admin/index.tsx` (수정)
- `src/pages/extras/EntryPassSection.tsx` (추가)
- `src/pages/extras/FixedSeatSection.tsx` (추가)
- `src/pages/extras/LockerSection.tsx` (추가)
- `src/pages/extras/index.tsx` (수정)
- `src/pages/extras/shared.tsx` (추가)
- `src/domain/extras/extras.test.ts` (추가)
- `src/pages/admin/admin.test.tsx` (추가)
- `src/pages/extras/extras.test.tsx` (추가)

```text
src/pages/admin/index.tsx  | 82 ++++++++++++++++++++++++++++++++++++++++++++--
 src/pages/extras/index.tsx | 44 +++++++++++++++++++++++--
 2 files changed, 122 insertions(+), 4 deletions(-)
```

## 4. 실행 링크·실행 방법

실행 방법은 [프로젝트 README](../../README.md)에 있다.

## 5. 실행 화면

이 단계에서 찍은 화면은 없다.

## 6. AI 활용

| 단계 | 도구 | 어떻게 썼나 |
| --- | --- | --- |
| 코드 작성 | `claude-sonnet-5-6` (추론 `xhigh`) | 배치에서 지정한 모델: sonnet |

**요청:**

```text
QR 출입증, 고정석, 사물함, 관리 화면
- 세 기능을 각각 끌 수 있고, 꺼도 핵심 흐름이 동작한다. - QR에는 짧게 유효한 일회용 무작위 식별자만 넣는다. 개인정보, 로그인 토큰, 고정 암호를 넣지 않는다. 실제 출입문은 제어하지 않는다. - 고정석은 기간 동안 소유자만 쓰고 퇴실해도 권리가 유지된다. 사물함은 번호, 기간, 만료, 반납을 관리하고 중복 대여를 막는다. - 관리 화면은 권한을 확인한 뒤 좌석 현황, 외출 수, 이용률, 스피커 대여율, 익명 집계를 보여준다. 데모에서는 합성 자료라고 표시한다. 검증: QR 재사용, 만료, 다른 계정, 고정석 기간 경계, 사물함 동시 신청.
```

전체 요청과 AI 답변은 [PROMPT17](../prompts/PROMPT17%20-%20QR%20%EC%B6%9C%EC%9E%85%EC%A6%9D%2C%20%EA%B3%A0%EC%A0%95%EC%84%9D%2C%20%EC%82%AC%EB%AC%BC%ED%95%A8%2C%20%EA%B4%80%EB%A6%AC%20%ED%99%94%EB%A9%B4.md)에 있다.

## 7. 역할

| 맡은 쪽 | 맡은 일 |
| --- | --- |
| jaehyun5471-del | 지시와 승인 |
| `claude-sonnet-5-6` | 코드와 테스트 작성 |

## 8. 한계와 다음 계획

**한계:**
- QR은 예약 시각 전에도 만들 수 있다
- 기능 끄기는 `src/data/createServices.ts`의 `FEATURES`로 하며 DB 함수는 막지 않는다
- 서버 모드는 확인하지 않았다

**다음 계획:**
1. 화면 진입 링크 추가
2. 예약 화면에서 고정석권 사용 연결
3. 서버 모드 확인

작성: 2026-12-28 11:19:40

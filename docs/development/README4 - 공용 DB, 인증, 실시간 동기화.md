# 4. 공용 DB, 인증, 실시간 동기화

> 한 줄 소개: 여러 기기가 같은 좌석 예약을 함께 쓰도록 Supabase용 DB, 로그인, 실시간 동기화를 만들었다.

## 1. 문제

**문제 한 문장:** 데모 저장소는 한 탭 안에서만 동작해서 두 사람이 다른 기기로 같은 자리를 예약해도 서로 알 수 없다.

**변경 이유:** 데모 저장소는 한 탭 안에서만 동작해 여러 기기의 겹치는 예약을 막을 수 없으므로, 서버가 시각, 금액, 권한을 다시 확인하고 DB가 겹침을 거절하게 하려고 바꿨다.

**상황:**
- 두 사람이 A01을 겹치는 시간에 예약한다
- 예약 응답을 못 받아 같은 요청을 다시 보낸다
- 휴대폰에서 외출을 눌렀는데 노트북의 마이크가 켜져 있다

**근거:**
- `QuietDesk-Batch-Final.md` 4단계 지시
- `src/contracts/repositories.ts`의 저장소 약속
- PGlite에서 실행한 `supabase/tests`

## 2. 해결

**핵심 시나리오:** 회원이 A01을 1시간 뒤부터 2시간 예약한다 → 서버가 시각과 3,500원을 다시 계산하고 겹침 제약을 통과하면 확정한다 → 다른 회원이 겹치는 시간을 요청하면 "방금 다른 이용이 잡힌 자리예요"로 거절하고 결제를 기록하지 않는다

| 구분 | 기능 |
| --- | --- |
| 필수 | ① 예약, 취소, 입실, 외출, 복귀, 연장, 좌석 이동, 퇴실, 만료 정산 ② 이용권, 스피커, 사물함, 측정 요약, 출입 코드 ③ 가입, 로그인, 로그아웃, 로그인 복원 ④ 재접속과 창 포커스 때 다시 읽기 ⑤ 서버에 맞춘 시계 |
| 제외 | 원격 DB 적용 · 로그인과 예약 화면 · 실제 결제 |

**완성 여부**
- [x] 실행 검증: PASS (워커 종료 코드 0 확인; 관련 로컬 테스트 4건 통과 (npm run typecheck, npm run lint, npm run test, npm run build); origin 연결됨 (커밋·리뷰 후속 진행, 푸시는 별도 승인))
- [ ] 사람 직접 확인: PENDING (확인 전까지 미확정)

## 3. 설계

**데이터 구조:**

```
reservations: seat_id, start_at, end_at, status, pass_id, seat_amount_won
usage_sessions: state, checked_in_at, ends_at, end_reason, net_seated_minutes, charged_minutes
seat_claims: seat_id, member_id, kind, period, state
seat_occupancy: seat_id, start_at, end_at, state
member_signals: revision, stop_revision, stop_reason
```

**기술 선택:**
- 선택과 이유: 예약과 고정석의 구간을 `private.seat_claims` 표 하나에 모아 배제 제약을 걸었다. 동시에 눌러도 DB가 한 명만 통과시키기 때문이다 | 실시간 알림은 내용 대신 변경 번호만 보낸다. 중복되거나 순서가 바뀐 알림을 번호로 가려낼 수 있기 때문이다
- 고르지 않은 안과 이유: 빈자리인지 먼저 조회한 뒤 저장하는 방법은 두 사람이 동시에 조회하면 둘 다 통과할 수 있어 쓰지 않았다 | 서버에 연결하지 못할 때 데모로 바꾸는 방법은 가짜 예약을 진짜로 믿게 만들어 쓰지 않았다

**파일 구조 (이번에 바뀐 파일):**

- `src/data/supabase/auth.ts` (추가) 로그인과 복원
- `src/data/supabase/client.ts` (추가)
- `src/data/supabase/index.ts` (수정)
- `src/data/supabase/repositories.ts` (추가) 앱의 저장소를 DB 함수에 연결
- `src/data/supabase/rpc.ts` (추가)
- `src/data/supabase/serverClock.ts` (추가)
- `src/data/supabase/signals.ts` (추가)
- `src/data/supabase/sync.ts` (추가) 실시간 알림과 재접속
- `supabase/tests/testDb.ts` (추가)
- `src/data/supabase/auth.test.ts` (추가)
- `src/data/supabase/connection.test.ts` (추가)
- `src/data/supabase/sync.test.ts` (추가)
- `supabase/tests/access.test.ts` (추가)
- `supabase/tests/commands.test.ts` (추가)
- `supabase/tests/parity.test.ts` (추가)
- `supabase/README.md` (추가) 적용 순서와 확인 방법
- `supabase/migrations/20261228090000_tables.sql` (추가) 표, 겹침 제약, 읽기 권한
- `supabase/migrations/20261228090100_rules.sql` (추가) 요금, 만료 정산, 중복 요청 확인
- `supabase/migrations/20261228090200_commands.sql` (추가) 자료를 바꾸는 함수
- `supabase/migrations/20261228090300_reads.sql` (추가) 조회, 관리자 집계, 실시간 설정

```text
src/data/supabase/index.ts | 63 ++++++++++++++++++++++++++++++++++++++++------
 1 file changed, 56 insertions(+), 7 deletions(-)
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
공용 DB, 인증, 실시간 동기화
버전이 있는 SQL 마이그레이션과 Supabase 저장소 구현을 만든다. 원격 DB에는 적용하지 않는다. 적용할 SQL과 순서를 문서로 남겨 사용자가 승인한 뒤 실행하게 한다. - 회원, 좌석, 이용권, 예약, 세션, 외출, 모의 결제, 스피커 대여, 사물함, 측정 요약 테이블. 예약은 시작 포함, 끝 제외 구간이고 같은 좌석의 겹침을 배제 제약으로 막는다. 고정석도 같은 제약을 따른다. - 예약 확정, 취소, 입실, 외출, 복귀, 연장, 좌석 이동, 퇴실, 만료 정산, 사물함 대여를 각각 트랜잭션 함수로 만들고 요청 ID로 중복 실행을 막는다. 서버 시각을 쓴다. 가격과 권한은 클라이언트가 보낸 값을 믿지 않고 서버에서 다시 확인한다. - RLS로 본인 자료만 읽게 한다. 공개 좌석 상태는 좌석 ID, 구간, 상태만 담은 별도 자료로 제공한다. 관리자 집계는 권한을 확인한 함수로만 제공한다. - Supabase Auth로 가입, 로그인, 로그아웃, …
```

전체 요청과 AI 답변은 [PROMPT4](../prompts/PROMPT4%20-%20%EA%B3%B5%EC%9A%A9%20DB%2C%20%EC%9D%B8%EC%A6%9D%2C%20%EC%8B%A4%EC%8B%9C%EA%B0%84%20%EB%8F%99%EA%B8%B0%ED%99%94.md)에 있다.

## 7. 역할

| 맡은 쪽 | 맡은 일 |
| --- | --- |
| jaehyun5471-del | 지시와 승인 |
| `claude-opus-5-6` | 코드와 테스트 작성 |

## 8. 한계와 다음 계획

**한계:**
- 실제 동시 접속과 Realtime은 미확인이다
- 만료 정산은 누군가 조회하거나 변경할 때 실행된다. 늦게 실행돼도 종료 시각과 차감 시간은 같다
- 요금이 앱과 DB 두 곳에 있어 함께 바꿔야 하며, 다르면 테스트가 실패한다

**다음 계획:**
1. 사용자 승인 뒤 SQL 4개를 순서대로 적용한다
2. 기기 두 대로 같은 자리를 동시에 예약해 본다
3. 실제 가입 메일과 로그인을 확인한다

작성: 2026-12-28 09:38:31

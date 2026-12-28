# 공용 DB 적용 안내

**아직 원격 DB에 적용하지 않았다.** 아래 순서는 사용자가 승인한 뒤 사용자가 직접 실행한다.

## 적용할 SQL과 순서

`migrations/`의 파일을 이름순으로 하나씩 실행한다. 파일마다 `begin`과 `commit`으로 묶여 있어서 중간에 실패하면 그 파일의 내용은 하나도 남지 않는다. 

| 순서 | 파일 | 하는 일 |
| --- | --- | --- |
| 1 | `20261228090000_tables.sql` | 표, 좌석 50개, 요금표, 겹침 방지 제약, 읽기 권한(RLS), 가입하면 회원 줄 만들기 |
| 2 | `20261228090100_rules.sql` | 서버 시각, 요금 계산, 만료 정산, 요청 중복 확인 |
| 3 | `20261228090200_commands.sql` | 예약, 입실, 외출, 연장, 이동, 퇴실처럼 자료를 바꾸는 함수 |
| 4 | `20261228090300_reads.sql` | 조회 함수, 관리자 집계, 실시간 알림 |

1. 이 서비스만 쓰는 새 Supabase 프로젝트를 준비한다. 다른 자료가 있는 프로젝트라면 먼저 백업한다.
2. Supabase의 SQL Editor에서 1번부터 4번까지 차례로 실행한다. 오류가 나면 다음 파일로 넘어가지 않는다. 
3. 아래 확인용 SQL을 실행한다. 자료를 바꾸지 않는다.

   ```sql
   select
     (select count(*) from public.seats) as seats,                -- 50
     (select count(*) from public.products) as products,          -- 13
     (select count(*) from pg_class where relkind = 'r' and not relrowsecurity
        and relnamespace in ('public'::regnamespace, 'private'::regnamespace)) as tables_without_rls, -- 0
     (select count(*) from pg_publication_tables where pubname = 'supabase_realtime'
        and tablename in ('seat_occupancy', 'member_signals')) as realtime_tables;                    -- 2
   ```

4. `.env.example`을 `.env.local`로 복사하고 프로젝트 주소와 공개 키(anon)를 적는다. `service_role` 키와 DB 비밀번호는 적지 않는다.
5. 앱을 다시 켠다. 값이 둘 다 있으면 서버 모드, 하나라도 없으면 로컬 데모다. 서버에 연결하지 못하면 데모로 바꾸지 않고 오류 화면을 보여 준다.

모든 자료를 지우는 되돌리기 SQL은 실수로 실행할 수 있어 만들지 않았다. 

### 로그인 설정

- 이메일과 비밀번호만 쓴다. 가입할 때 별명(1~12자)만 더 받고, 실명, 학번, 전화번호를 담는 칸은 DB에 없다. 가입 화면은 15단계에서 만든다.
- Supabase에서 메일 확인을 켜 두면 가입 직후 로그인되지 않고 "확인 메일을 보냈어요" 안내가 나온다.
- 관리자는 앱에서 만들 수 없다. 프로젝트 소유자가 SQL Editor에서 `public.members`의 `role`을 `admin`으로 바꾼다.

## 어떻게 겹침을 막는가

예약과 고정석이 차지하는 구간을 `private.seat_claims` 표 하나에 모으고 제약 세 개를 건다. 구간은 시작 포함, 끝 제외다.

| 제약 | 막는 것 |
| --- | --- |
| `seat_kind_overlap` | 같은 좌석의 예약끼리, 고정석끼리 겹침 |
| `seat_owner_overlap` | 같은 좌석을 서로 다른 회원이 겹쳐 씀. 고정석 주인만 자기 자리를 예약할 수 있다 |
| `member_overlap` | 한 회원이 같은 시간에 두 자리를 예약 |

"빈자리인지 확인한 다음 넣기"는 두 사람이 동시에 확인하면 둘 다 통과한다. 그래서 확인하지 않고 바로 넣고, 겹치면 DB가 뒤의 요청을 거절하게 했다.

## 요청 하나가 처리되는 순서

1. 로그인 정보에서 회원 번호를 얻는다. 화면이 보낸 회원 번호는 받지 않는다.
2. 그 회원의 요청을 한 줄로 세운다.
3. 같은 요청 번호가 `private.command_log`에 있으면 실행하지 않고 처음 결과를 돌려준다.
4. 시간이 지난 이용을 원래 끝났어야 할 시각으로 정산한다.
5. 서버 시각과 요금표로 다시 계산하고, 화면이 보낸 금액과 다르면 거절한다.
6. 바꾸고, 회원의 변경 번호를 1 올리고, 결과를 기록한다. 중간에 실패하면 전부 되돌아간다.

만료 정산은 누군가 조회하거나 변경할 때 함께 실행된다. 아무도 접속하지 않으면 정산이 늦어지지만 종료 시각과 차감 시간은 같다.

## 실시간 알림

- `seat_occupancy`(좌석 번호, 구간, 상태)와 `member_signals`(내 변경 번호)만 내보낸다. 예약과 결제 내용은 보내지 않는다.
- 앱은 알림을 받으면 DB를 다시 읽는다. 변경 번호가 이미 본 것보다 크지 않으면 버리므로 중복되거나 순서가 바뀐 알림이 문제가 되지 않는다.
- 재접속, 창 포커스, 네트워크 복구 때도 다시 읽는다. 접속 기기 수는 제한하지 않는다. 실제 한도는 Supabase 요금제를 따른다.

## 확인한 것과 확인하지 못한 것

`tests/`는 메모리에서 도는 Postgres(PGlite)에 위 SQL을 그대로 실행한다. `npm test`에 포함된다.

- 확인: 겹치는 예약 거절, 같은 요청 재전송, 다른 회원 자료 조회 거부, 실패 시 롤백, 외출과 만료 경계, 요금이 앱의 요금표와 같은지, 데모 저장소와 결과가 같은지.
- 미확인: 실제 Supabase에서의 적용, 여러 기기의 동시 접속, Realtime 수신, 가입 메일과 로그인. PGlite는 연결이 하나뿐이라 진짜 동시 요청을 만들 수 없다.

요금은 `src/domain/pricing/catalog.ts`가 원본이다. 바꿀 때는 새 마이그레이션으로 `public.products`도 함께 바꾼다. 두 값이 다르면 `tests/access.test.ts`가 실패한다.

-- 1/4 표와 제약
-- 자료를 담는 표, 겹침을 막는 제약, 누가 읽을 수 있는지(RLS)를 만든다.
-- 시각은 모두 UTC(timestamptz), 금액은 원 단위 정수, 시간 길이는 분 단위 정수다.
begin;

create schema if not exists extensions;
-- 글자(좌석 번호)와 시간 구간을 한 제약에서 함께 비교하려면 필요하다.
create extension if not exists btree_gist with schema extensions;

-- private: 브라우저가 부를 수 없는 내부 표와 함수. Supabase API에는 public만 열려 있다.
create schema private;

-- ---------------------------------------------------------------- 기준 자료

create table public.seats (
  id text primary key,
  zone text not null check (zone in ('standard', 'focus', 'library', 'window'))
);

insert into public.seats (id, zone)
select prefix || lpad(n::text, 2, '0'), zone
from (values
  ('A', 6, 'standard'), ('B', 6, 'standard'), ('C', 6, 'standard'),
  ('F', 16, 'focus'), ('L', 10, 'library'), ('W', 6, 'window')
) as area (prefix, seat_count, zone)
cross join lateral generate_series(1, seat_count) as n;

-- 요금(예시 정책). 원본은 src/domain/pricing/catalog.ts이고, 두 값이 같은지 테스트로 확인한다.
create table public.products (
  id text primary key,
  kind text not null check (kind in ('time', 'charge', 'period', 'fixed-seat', 'locker')),
  name text not null,
  price_won integer not null check (price_won > 0),
  grant_minutes integer check (grant_minutes > 0),
  valid_days integer not null check (valid_days > 0)
);

insert into public.products (id, kind, name, price_won, grant_minutes, valid_days) values
  ('time-1', 'time', '1시간권', 2000, 60, 30),
  ('time-2', 'time', '2시간권', 3500, 120, 30),
  ('time-4', 'time', '4시간권', 6000, 240, 30),
  ('time-6', 'time', '6시간권', 8000, 360, 30),
  ('time-12', 'time', '12시간권', 12000, 720, 30),
  ('charge-50', 'charge', '50시간 충전권', 85000, 3000, 180),
  ('charge-100', 'charge', '100시간 충전권', 160000, 6000, 180),
  ('charge-200', 'charge', '200시간 충전권', 300000, 12000, 180),
  ('charge-300', 'charge', '300시간 충전권', 420000, 18000, 180),
  ('period-7', 'period', '7일 기간권', 50000, null, 7),
  ('period-30', 'period', '30일 기간권', 150000, null, 30),
  ('fixed-30', 'fixed-seat', '30일 고정석권', 200000, null, 30),
  ('locker-30', 'locker', '사물함 30일', 10000, null, 30);

-- ---------------------------------------------------------------- 회원 자료

-- 실명, 학번, 전화번호 칸을 만들지 않는다. 이메일은 Supabase Auth만 갖는다.
create table public.members (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 12),
  role text not null default 'member' check (role in ('member', 'admin')),
  created_at timestamptz not null
);

create table public.passes (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  product_id text not null,
  kind text not null check (kind in ('time', 'charge', 'period', 'fixed-seat')),
  name text not null,
  purchased_at timestamptz not null,
  expires_at timestamptz not null,
  granted_minutes integer check (granted_minutes > 0),
  remaining_minutes integer check (remaining_minutes between 0 and granted_minutes),
  seat_id text references public.seats (id),
  check (purchased_at < expires_at),
  check ((granted_minutes is null) = (remaining_minutes is null)),
  check ((kind = 'fixed-seat') = (seat_id is not null))
);
create index passes_member on public.passes (member_id);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  seat_id text not null references public.seats (id),
  start_at timestamptz not null,
  end_at timestamptz not null,
  -- 지금 좌석을 잡기 시작한 시각. 처음에는 start_at이고 자리를 옮기면 옮긴 시각이 된다.
  seat_from timestamptz not null,
  status text not null check (status in ('confirmed', 'in-use', 'completed', 'cancelled', 'no-show')),
  pass_id uuid references public.passes (id), -- 비어 있으면 모의 결제
  seat_amount_won integer not null check (seat_amount_won >= 0),
  created_at timestamptz not null,
  check (start_at <= seat_from and seat_from < end_at),
  check (end_at - start_at between interval '1 hour' and interval '12 hours')
);
create index reservations_member on public.reservations (member_id, start_at desc);
create index reservations_waiting on public.reservations (end_at) where status = 'confirmed';
create index reservations_pass on public.reservations (pass_id) where status in ('confirmed', 'in-use');

create table public.usage_sessions (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null unique references public.reservations (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  seat_id text not null references public.seats (id),
  state text not null check (state in ('in-use', 'away', 'checked-out', 'expired')),
  checked_in_at timestamptz not null,
  ends_at timestamptz not null,
  ended_at timestamptz,
  end_reason text check (end_reason in ('checkout', 'time-over', 'outing-overdue')),
  net_seated_minutes integer check (net_seated_minutes >= 0),
  charged_minutes integer check (charged_minutes >= 0),
  -- 끝난 이용은 종료 시각, 이유, 정산이 모두 있고 이용 중이면 모두 비어 있다.
  check ((state in ('in-use', 'away')) = (ended_at is null)),
  check (num_nulls(ended_at, end_reason, net_seated_minutes, charged_minutes) in (0, 4))
);
create unique index one_open_session_per_member on public.usage_sessions (member_id) where ended_at is null;
create index sessions_open on public.usage_sessions (ends_at) where ended_at is null;
create index sessions_member on public.usage_sessions (member_id, checked_in_at desc);

create table public.outings (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.usage_sessions (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  started_at timestamptz not null,
  return_due_at timestamptz not null,
  returned_at timestamptz,
  check (returned_at >= started_at)
);
create unique index one_open_outing_per_session on public.outings (session_id) where returned_at is null;
create index outings_session on public.outings (session_id, started_at);

create table public.seat_moves (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.usage_sessions (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  from_seat_id text not null references public.seats (id),
  to_seat_id text not null references public.seats (id),
  moved_at timestamptz not null,
  check (from_seat_id <> to_seat_id)
);
create index seat_moves_session on public.seat_moves (session_id, moved_at);

-- 모의 결제만 기록한다. 카드 정보를 담는 칸이 없다.
create table public.mock_payments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  request_id text not null,
  purpose text not null
    check (purpose in ('seat', 'speaker', 'seat-and-speaker', 'extension', 'pass', 'locker')),
  amount_won integer not null check (amount_won > 0),
  status text not null check (status in ('approved', 'cancelled')),
  reservation_id uuid references public.reservations (id) on delete cascade,
  created_at timestamptz not null,
  is_mock boolean not null default true check (is_mock)
);
create index mock_payments_member on public.mock_payments (member_id, created_at desc);
create index mock_payments_reservation on public.mock_payments (reservation_id);

create table public.speaker_rentals (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  reservation_id uuid not null references public.reservations (id) on delete cascade,
  start_at timestamptz not null,
  end_at timestamptz not null,
  amount_won integer not null check (amount_won >= 0),
  status text not null check (status in ('active', 'ended')),
  check (start_at < end_at)
);
create unique index one_active_speaker_per_reservation
  on public.speaker_rentals (reservation_id) where status = 'active';
create index speaker_rentals_member on public.speaker_rentals (member_id);
create index speaker_rentals_active on public.speaker_rentals (end_at) where status = 'active';

-- 사물함 12개는 예시 값이다.
create table public.locker_rentals (
  id uuid primary key default gen_random_uuid(),
  locker_number integer not null check (locker_number between 1 and 12),
  member_id uuid not null references public.members (id) on delete cascade,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null check (status in ('active', 'returned', 'expired')),
  check (start_at < end_at)
);
-- 같은 사물함을 두 사람이 동시에 신청해도 한 사람만 성공한다.
create unique index one_active_rental_per_locker
  on public.locker_rentals (locker_number) where status = 'active';
create index locker_rentals_member on public.locker_rentals (member_id);

-- 측정 요약. 원본 음성을 담는 칸을 만들지 않는다. 값은 보정하지 않은 dBFS다.
create table public.measurements (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  seat_id text not null references public.seats (id),
  source text not null default 'measured' check (source = 'measured'),
  started_at timestamptz not null,
  duration_ms integer not null check (duration_ms between 1 and 43200000),
  device_group text not null check (char_length(device_group) between 1 and 40),
  sample_rate_hz integer not null check (sample_rate_hz between 8000 and 384000),
  sample_count bigint not null check (sample_count > 0),
  auto_gain_control boolean,
  echo_cancellation boolean,
  noise_suppression boolean,
  average_dbfs double precision check (average_dbfs between -400 and 10),
  max_dbfs double precision check (max_dbfs between -400 and 10),
  min_dbfs double precision check (min_dbfs between -400 and 10),
  level_std_dev_db double precision check (level_std_dev_db between 0 and 400),
  clipped_sample_ratio double precision not null check (clipped_sample_ratio between 0 and 1),
  sudden_event_count integer not null check (sudden_event_count >= 0),
  peaks jsonb not null default '[]' check (jsonb_typeof(peaks) = 'array' and jsonb_array_length(peaks) <= 10),
  noise_kind text not null
    check (noise_kind in ('steady-low', 'mixed', 'impulsive', 'irregular', 'undetermined')),
  condition_note text not null check (char_length(condition_note) <= 100)
);
create index measurements_member on public.measurements (member_id, started_at desc);

-- ---------------------------------------------------------------- 좌석 겹침 방지

-- 좌석을 차지하는 모든 구간을 이 표 하나에 모은다. 예약(use)과 고정석(fixed)이 같은 제약을 받는다.
-- '[)' 구간이라서 12시에 끝나는 이용과 12시에 시작하는 이용은 겹치지 않는다.
create table private.seat_claims (
  source_id uuid primary key, -- 예약 번호 또는 고정석권 번호
  kind text not null check (kind in ('use', 'fixed')),
  seat_id text not null references public.seats (id),
  member_id uuid not null references public.members (id) on delete cascade,
  period tstzrange not null check (not isempty(period)),
  state text not null check (state in ('reserved', 'in-use', 'away', 'fixed')),
  -- 1) 같은 좌석에서 예약끼리, 고정석끼리 겹칠 수 없다.
  constraint seat_kind_overlap exclude using gist (seat_id with =, kind with =, period with &&),
  -- 2) 회원이 다르면 예약과 고정석도 겹칠 수 없다. 고정석 주인만 자기 자리를 예약할 수 있다.
  constraint seat_owner_overlap exclude using gist (seat_id with =, member_id with <>, period with &&),
  -- 3) 한 회원이 같은 시간에 두 자리를 쓸 수 없다.
  constraint member_overlap exclude using gist (member_id with =, period with &&) where (kind = 'use')
);

-- 누구나 보는 좌석 상태. 좌석 번호, 구간, 상태만 있고 회원이나 예약 번호가 없다.
create table public.seat_occupancy (
  seat_id text not null references public.seats (id),
  start_at timestamptz not null,
  end_at timestamptz not null,
  state text not null check (state in ('reserved', 'in-use', 'away', 'fixed')),
  primary key (seat_id, start_at, state)
);

-- 예약이 바뀌면 좌석 차지 기록도 같은 트랜잭션에서 바뀐다. 겹치면 여기서 오류가 나고 전부 취소된다.
create function private.sync_reservation_claim() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status in ('confirmed', 'in-use') then
    insert into private.seat_claims (source_id, kind, seat_id, member_id, period, state)
    values (
      new.id, 'use', new.seat_id, new.member_id, tstzrange(new.seat_from, new.end_at, '[)'),
      case new.status when 'confirmed' then 'reserved' else 'in-use' end
    )
    on conflict (source_id) do update
      set seat_id = excluded.seat_id, period = excluded.period, state = excluded.state;
  else
    delete from private.seat_claims where source_id = new.id;
  end if;
  return null;
end $$;

create trigger reservation_claim
after insert or update of status, seat_id, seat_from, end_at on public.reservations
for each row execute function private.sync_reservation_claim();

create function private.add_fixed_seat_claim() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.seat_claims (source_id, kind, seat_id, member_id, period, state)
  values (new.id, 'fixed', new.seat_id, new.member_id, tstzrange(new.purchased_at, new.expires_at, '[)'), 'fixed');
  return null;
end $$;

create trigger fixed_seat_claim
after insert on public.passes
for each row when (new.kind = 'fixed-seat') execute function private.add_fixed_seat_claim();

-- 차지 기록에서 공개해도 되는 칸만 seat_occupancy로 옮긴다.
create function private.publish_occupancy() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.seat_occupancy (seat_id, start_at, end_at, state)
    values (new.seat_id, lower(new.period), upper(new.period), new.state);
  elsif tg_op = 'UPDATE' then
    update public.seat_occupancy
    set seat_id = new.seat_id, start_at = lower(new.period), end_at = upper(new.period), state = new.state
    where seat_id = old.seat_id and start_at = lower(old.period) and state = old.state;
  else
    delete from public.seat_occupancy
    where seat_id = old.seat_id and start_at = lower(old.period) and state = old.state;
  end if;
  return null;
end $$;

create trigger claim_occupancy
after insert or update or delete on private.seat_claims
for each row execute function private.publish_occupancy();

-- ---------------------------------------------------------------- 요청 기록과 알림

-- 처리한 요청과 결과. 같은 요청이 다시 오면 실행하지 않고 이 결과를 돌려준다.
create table private.command_log (
  member_id uuid not null references public.members (id) on delete cascade,
  operation text not null,
  request_id text not null,
  result jsonb not null,
  created_at timestamptz not null,
  primary key (member_id, operation, request_id)
);

-- QR 출입 코드. 아무도 직접 읽을 수 없고 함수로만 쓴다.
create table private.entry_codes (
  reservation_id uuid primary key references public.reservations (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  code text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz
);

-- 회원마다 한 줄인 변경 번호. 바뀔 때마다 1씩 커져서 중복되거나 늦게 온 알림을 가려낼 수 있다.
create table public.member_signals (
  member_id uuid primary key references public.members (id) on delete cascade,
  revision bigint not null default 0,
  -- 마이크와 소리를 멈춰야 했던 마지막 변경 번호와 이유
  stop_revision bigint not null default 0,
  stop_reason text check (stop_reason in ('outing', 'checkout', 'expired', 'seat-moved'))
);

-- 가입하면 회원 한 줄을 만든다. 역할은 가입 정보에서 읽지 않으므로 스스로 관리자가 될 수 없다.
create function private.add_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.members (id, nickname, created_at)
  values (
    new.id,
    coalesce(nullif(left(btrim(new.raw_user_meta_data ->> 'nickname'), 12), ''), '회원'),
    date_trunc('milliseconds', clock_timestamp())
  );
  insert into public.member_signals (member_id) values (new.id);
  return null;
end $$;

create trigger add_member_after_sign_up
after insert on auth.users
for each row execute function private.add_member();

-- 이 SQL을 적용하기 전에 이미 가입한 계정이 있으면 회원 줄을 만들어 준다.
insert into public.members (id, nickname, created_at)
select id, coalesce(nullif(left(btrim(raw_user_meta_data ->> 'nickname'), 12), ''), '회원'),
  date_trunc('milliseconds', clock_timestamp())
from auth.users;
insert into public.member_signals (member_id) select id from public.members;

-- ---------------------------------------------------------------- 읽기 권한

-- 먼저 모든 권한을 거두고 필요한 읽기만 연다. 쓰기는 누구에게도 열지 않으며 3번 파일의 함수로만 한다.
revoke all on
  public.seats, public.products, public.members, public.passes, public.reservations, public.usage_sessions,
  public.outings, public.seat_moves, public.mock_payments, public.speaker_rentals, public.locker_rentals,
  public.measurements, public.seat_occupancy, public.member_signals
from public, anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;

alter table public.seats enable row level security;
alter table public.products enable row level security;
alter table public.seat_occupancy enable row level security;
grant select on public.seats, public.products, public.seat_occupancy to anon, authenticated;
create policy everyone_reads on public.seats for select to anon, authenticated using (true);
create policy everyone_reads on public.products for select to anon, authenticated using (true);
create policy everyone_reads on public.seat_occupancy for select to anon, authenticated using (true);

alter table public.members enable row level security;
grant select on public.members to authenticated;
create policy own_rows on public.members for select to authenticated using (id = (select auth.uid()));

-- member_id가 내 번호와 같은 줄만 보인다.
do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'passes', 'reservations', 'usage_sessions', 'outings', 'seat_moves', 'mock_payments',
    'speaker_rentals', 'locker_rentals', 'measurements', 'member_signals'
  ] loop
    execute format('alter table public.%I enable row level security', v_table);
    execute format('grant select on public.%I to authenticated', v_table);
    execute format(
      'create policy own_rows on public.%I for select to authenticated using (member_id = (select auth.uid()))',
      v_table
    );
  end loop;
end $$;

-- 내부 표는 정책을 만들지 않아 아무 줄도 보이지 않는다.
alter table private.seat_claims enable row level security;
alter table private.command_log enable row level security;
alter table private.entry_codes enable row level security;

commit;

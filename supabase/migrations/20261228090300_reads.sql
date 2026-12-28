-- 4/4 조회와 실시간 알림
-- 내 자료를 읽는 함수는 부른 사람의 권한(security invoker)으로 실행된다.
-- 그래서 함수 안에 회원 조건을 적지 않아도 RLS가 내 줄만 남긴다.
begin;

-- ---------------------------------------------------------------- 연결 확인

-- 시간이 지난 이용을 정리하고 서버 시각과 내 변경 번호를 돌려준다. 접속, 재접속, 창으로 돌아올 때 부른다.
create function public.get_live_state() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_now timestamptz := private.catch_up();
begin
  return jsonb_build_object(
    'serverNow', private.to_ms(v_now),
    'signal', (select to_jsonb(s) from public.member_signals s where s.member_id = (select auth.uid())));
end $$;

-- ---------------------------------------------------------------- 내 자료

create function public.get_my_profile() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.member_json(m) from public.members m
$$;

create function public.get_current_use() returns jsonb
language plpgsql security invoker set search_path = '' as $$
begin
  perform private.catch_up();
  return private.current_use_json((select auth.uid()));
end $$;

create function public.list_my_reservations() returns jsonb
language plpgsql security invoker set search_path = '' as $$
begin
  perform private.catch_up();
  return (
    select coalesce(jsonb_agg(private.reservation_json(r) order by r.start_at desc), '[]') from public.reservations r);
end $$;

create function public.list_my_sessions() returns jsonb
language plpgsql security invoker set search_path = '' as $$
begin
  perform private.catch_up();
  return (
    select coalesce(jsonb_agg(private.session_json(s) order by s.checked_in_at desc), '[]')
    from public.usage_sessions s);
end $$;

create function public.list_my_passes() returns jsonb
language plpgsql security invoker set search_path = '' as $$
begin
  perform private.catch_up();
  return (select coalesce(jsonb_agg(private.pass_json(p) order by p.expires_at), '[]') from public.passes p);
end $$;

create function public.list_my_payments() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(private.payment_json(p) order by p.created_at desc), '[]') from public.mock_payments p
$$;

create function public.list_my_speakers() returns jsonb
language plpgsql security invoker set search_path = '' as $$
begin
  perform private.catch_up();
  return (select coalesce(jsonb_agg(private.speaker_json(p) order by p.start_at), '[]') from public.speaker_rentals p);
end $$;

create function public.list_my_lockers() returns jsonb
language plpgsql security invoker set search_path = '' as $$
begin
  perform private.catch_up();
  return (select coalesce(jsonb_agg(private.locker_json(l) order by l.start_at), '[]') from public.locker_rentals l);
end $$;

create function public.list_my_measurements() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(private.measurement_json(m) order by m.started_at), '[]') from public.measurements m
$$;

-- ---------------------------------------------------------------- 미리 보는 금액

create function public.quote_reservation(
  p_start_at bigint, p_end_at bigint, p_uses_pass boolean, p_with_speaker boolean
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_minutes integer := private.check_duration(private.from_ms(p_start_at), private.from_ms(p_end_at));
  v_seat integer := case when p_uses_pass then 0 else private.seat_price(v_minutes) end;
  v_speaker integer := case when p_with_speaker then private.speaker_price(v_minutes / 30) else 0 end;
begin
  return jsonb_build_object(
    'minutes', v_minutes, 'seatAmountWon', v_seat, 'speakerAmountWon', v_speaker, 'totalWon', v_seat + v_speaker);
end $$;

create function public.quote_speaker_add(p_reservation_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := private.require_member();
  v_quote record;
begin
  v_quote := private.quote_speaker(v_member, p_reservation_id, private.catch_up());
  return jsonb_build_object(
    'minutes', v_quote.steps * 30, 'seatAmountWon', 0, 'speakerAmountWon', v_quote.won, 'totalWon', v_quote.won);
end $$;

create function public.get_extension_limit() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := private.require_member();
  v_session public.usage_sessions;
  v_reservation public.reservations;
  v_limit record;
begin
  perform private.catch_up();
  v_session := private.require_session(v_member);
  select * into v_reservation from public.reservations r where r.id = v_session.reservation_id;
  v_limit := private.extension_limit(v_reservation);
  return jsonb_build_object('maxAddMinutes', v_limit.max_add_minutes, 'limitedBy', v_limit.limited_by);
end $$;

create function public.quote_extension(p_add_minutes integer, p_extend_speaker boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := private.require_member();
  v_quote record;
begin
  perform private.catch_up();
  v_quote := private.quote_extension(v_member, p_add_minutes, p_extend_speaker);
  return jsonb_build_object(
    'newEndAt', private.to_ms(v_quote.new_end_at), 'seatAmountWon', v_quote.seat_won,
    'speakerAmountWon', v_quote.speaker_won, 'totalWon', v_quote.seat_won + v_quote.speaker_won);
end $$;

-- ---------------------------------------------------------------- 누구나 보는 자료

-- 구간과 겹치는 좌석 상태. seat_occupancy에는 회원 정보가 없다.
create function public.list_occupancy(p_start_at bigint, p_end_at bigint) returns jsonb
language plpgsql security invoker set search_path = '' as $$
begin
  perform private.catch_up();
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'seatId', o.seat_id, 'startAt', private.to_ms(o.start_at), 'endAt', private.to_ms(o.end_at), 'state', o.state)
      order by o.seat_id, o.start_at), '[]')
    from public.seat_occupancy o
    where private.to_ms(o.start_at) < p_end_at and p_start_at < private.to_ms(o.end_at));
end $$;

-- 소음 지도용 측정 요약. 누가 쟀는지 알 수 없게 회원 번호를 빼고 돌려준다.
create function public.list_shared_measurements() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.measurement_json(m) - 'memberId' order by m.started_at), '[]')
  from public.measurements m
$$;

-- 사물함 상태. 빌린 사람이 누구인지는 알려 주지 않는다.
create function public.list_lockers() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.catch_up();
  return (
    select jsonb_agg(jsonb_build_object('lockerNumber', n, 'state', case
      when l.id is null then 'free' when l.member_id = (select auth.uid()) then 'mine' else 'rented' end) order by n)
    from generate_series(1, 12) as n
    left join public.locker_rentals l on l.locker_number = n and l.status = 'active');
end $$;

-- ---------------------------------------------------------------- 관리자 집계

-- 관리자인지 DB에서 확인한 뒤 숫자만 돌려준다. 회원별 자료는 관리자에게도 보이지 않는다.
create function public.get_admin_summary() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := private.require_member();
  v_now timestamptz;
  v_total integer;
  v_active integer;
  v_away integer;
  v_with_speaker integer;
  v_reserved integer;
begin
  if not exists (select 1 from public.members m where m.id = v_member and m.role = 'admin') then
    perform private.reject('forbidden', '관리자만 볼 수 있어요.');
  end if;
  v_now := private.catch_up();
  select count(*) into v_total from public.seats;
  select count(*), count(*) filter (where s.state = 'away'), count(p.id)
  into v_active, v_away, v_with_speaker
  from public.usage_sessions s
  left join public.speaker_rentals p on p.reservation_id = s.reservation_id and p.status = 'active'
  where s.ended_at is null;
  select count(distinct r.seat_id) into v_reserved from public.reservations r where r.status = 'confirmed';
  return jsonb_build_object(
    'source', 'measured', 'at', private.to_ms(v_now), 'totalSeats', v_total,
    'inUseSeats', v_active - v_away, 'awaySeats', v_away, 'reservedSeats', v_reserved,
    'speakerRentalRate', case when v_active = 0 then 0 else v_with_speaker::double precision / v_active end,
    'utilizationRate', v_active::double precision / v_total);
end $$;

-- ---------------------------------------------------------------- 실행 권한

revoke all on function
  public.get_live_state, public.get_my_profile, public.get_current_use, public.list_my_reservations,
  public.list_my_sessions, public.list_my_passes, public.list_my_payments, public.list_my_speakers,
  public.list_my_lockers, public.list_my_measurements, public.quote_reservation, public.quote_speaker_add,
  public.get_extension_limit, public.quote_extension, public.list_occupancy, public.list_shared_measurements,
  public.list_lockers, public.get_admin_summary
from public, anon, authenticated;
-- 로그인하지 않아도 볼 수 있는 것
grant execute on function
  public.get_live_state, public.quote_reservation, public.list_occupancy, public.list_shared_measurements,
  public.list_lockers
to anon, authenticated;
-- 로그인한 회원만
grant execute on function
  public.get_my_profile, public.get_current_use, public.list_my_reservations, public.list_my_sessions,
  public.list_my_passes, public.list_my_payments, public.list_my_speakers, public.list_my_lockers,
  public.list_my_measurements, public.quote_speaker_add, public.get_extension_limit, public.quote_extension,
  public.get_admin_summary
to authenticated;

-- ---------------------------------------------------------------- 실시간 알림

-- 공개 좌석 상태와 내 변경 번호만 내보낸다. 예약이나 결제 내용은 실시간으로 보내지 않는다.
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;
alter publication supabase_realtime add table public.seat_occupancy, public.member_signals;

commit;

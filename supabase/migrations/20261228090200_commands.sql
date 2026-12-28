-- 3/4 자료를 바꾸는 함수
-- 앱이 자료를 바꾸는 유일한 길이다. 함수 하나가 트랜잭션 하나라서 중간에 실패하면 모두 되돌아간다.
-- 회원 번호는 로그인 정보에서, 시각은 서버에서, 금액은 요금표에서 얻는다. 화면이 보낸 금액은 비교만 한다.
-- 모두 {value: 결과, signal: 회원의 변경 번호}를 돌려준다.
begin;

-- ---------------------------------------------------------------- 예약

create function public.confirm_reservation(
  p_request_id text, p_seat_id text, p_start_at bigint, p_end_at bigint, p_pass_id uuid,
  p_with_speaker boolean, p_expected_total integer, p_payment text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c_operation constant text := 'reservation.confirm';
  ctx record;
  v_start timestamptz := private.from_ms(p_start_at);
  v_end timestamptz := private.from_ms(p_end_at);
  v_minutes integer;
  v_seat_won integer := 0;
  v_speaker_won integer := 0;
  v_reservation public.reservations;
  v_constraint text;
begin
  ctx := private.begin_command(c_operation, p_request_id);
  if ctx.replay is not null then return ctx.replay; end if;

  if not exists (select 1 from public.seats s where s.id = p_seat_id) then
    perform private.reject('invalid-input', '없는 좌석이에요.');
  end if;
  v_minutes := private.check_duration(v_start, v_end);
  -- 버튼을 누르는 동안 흐르는 시간을 생각해 5분까지 봐준다(예시 값).
  if v_start < ctx.now_at - interval '5 minutes' then
    perform private.reject('invalid-input', '지난 시각은 예약할 수 없어요.');
  end if;

  if p_pass_id is null then
    v_seat_won := private.seat_price(v_minutes);
  else
    perform private.check_pass(p_pass_id, ctx.member, p_seat_id, v_end, v_minutes);
  end if;
  if p_with_speaker then
    v_speaker_won := private.speaker_price(v_minutes / 30);
  end if;

  -- 빈자리인지 미리 묻지 않고 바로 넣는다. 동시에 눌러도 겹침 제약이 한 명만 통과시킨다.
  begin
    insert into public.reservations
      (member_id, seat_id, start_at, end_at, seat_from, status, pass_id, seat_amount_won, created_at)
    values (ctx.member, p_seat_id, v_start, v_end, v_start, 'confirmed', p_pass_id, v_seat_won, ctx.now_at)
    returning * into v_reservation;
  exception when exclusion_violation then
    get stacked diagnostics v_constraint = constraint_name;
    perform private.reject_overlap(v_constraint, '방금 다른 이용이 잡힌 자리예요. 다른 자리를 골라 주세요.');
  end;

  perform private.pay_mock(
    ctx.member, ctx.now_at, p_request_id, v_seat_won + v_speaker_won, p_expected_total, p_payment,
    case when v_seat_won = 0 then 'speaker' when p_with_speaker then 'seat-and-speaker' else 'seat' end,
    v_reservation.id);
  if p_with_speaker then
    insert into public.speaker_rentals (member_id, reservation_id, start_at, end_at, amount_won, status)
    values (ctx.member, v_reservation.id, v_start, v_end, v_speaker_won, 'active');
  end if;
  return private.finish_command(
    c_operation, p_request_id, ctx.member, ctx.now_at, private.reservation_json(v_reservation));
end $$;

create function public.cancel_reservation(p_request_id text, p_reservation_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c_operation constant text := 'reservation.cancel';
  ctx record;
  v_reservation public.reservations;
begin
  ctx := private.begin_command(c_operation, p_request_id);
  if ctx.replay is not null then return ctx.replay; end if;

  select * into v_reservation from public.reservations r where r.id = p_reservation_id and r.member_id = ctx.member;
  if not found then
    perform private.reject('not-found', '예약을 찾을 수 없어요.');
  end if;
  if v_reservation.status <> 'confirmed' then
    perform private.reject('invalid-state', '입실 전 예약만 취소할 수 있어요.');
  end if;
  update public.reservations set status = 'cancelled' where id = p_reservation_id returning * into v_reservation;
  update public.mock_payments set status = 'cancelled' where reservation_id = p_reservation_id;
  update public.speaker_rentals set status = 'ended' where reservation_id = p_reservation_id and status = 'active';
  return private.finish_command(
    c_operation, p_request_id, ctx.member, ctx.now_at, private.reservation_json(v_reservation));
end $$;

-- ---------------------------------------------------------------- 입실, 외출, 복귀

create function public.check_in(p_request_id text, p_reservation_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c_operation constant text := 'session.check-in';
  ctx record;
  v_reservation public.reservations;
begin
  ctx := private.begin_command(c_operation, p_request_id);
  if ctx.replay is not null then return ctx.replay; end if;

  select * into v_reservation from public.reservations r where r.id = p_reservation_id and r.member_id = ctx.member;
  if not found then
    perform private.reject('not-found', '예약을 찾을 수 없어요.');
  end if;
  if v_reservation.status <> 'confirmed'
    or exists (select 1 from public.usage_sessions s where s.member_id = ctx.member and s.ended_at is null) then
    perform private.reject('invalid-state', '이미 입실했거나 끝난 예약이에요.');
  end if;
  if ctx.now_at < v_reservation.start_at then
    perform private.reject('invalid-state', '예약 시작 시각부터 입실할 수 있어요.');
  end if;

  -- 늦게 입실해도 끝나는 시각은 예약한 그대로다.
  insert into public.usage_sessions (reservation_id, member_id, seat_id, state, checked_in_at, ends_at)
  values (v_reservation.id, ctx.member, v_reservation.seat_id, 'in-use', ctx.now_at, v_reservation.end_at);
  update public.reservations set status = 'in-use' where id = v_reservation.id;
  return private.finish_command(
    c_operation, p_request_id, ctx.member, ctx.now_at, private.current_use_json(ctx.member));
end $$;

-- 이용 중인 좌석에서 하는 동작의 공통 확인
create function private.require_session(p_member uuid) returns public.usage_sessions
language plpgsql set search_path = '' as $$
declare
  v_session public.usage_sessions;
begin
  select * into v_session from public.usage_sessions s where s.member_id = p_member and s.ended_at is null;
  if not found then
    perform private.reject('invalid-state', '지금 이용 중인 좌석이 없어요.');
  end if;
  return v_session;
end $$;

create function public.start_outing(p_request_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c_operation constant text := 'session.outing-start';
  ctx record;
  v_session public.usage_sessions;
begin
  ctx := private.begin_command(c_operation, p_request_id);
  if ctx.replay is not null then return ctx.replay; end if;

  v_session := private.require_session(ctx.member);
  if v_session.state <> 'in-use' then
    perform private.reject('invalid-state', '이미 외출 중이에요.');
  end if;
  -- 복귀 마감: 외출 시작 + 60분과 이용 종료 중 이른 시각
  insert into public.outings (session_id, member_id, started_at, return_due_at)
  values (v_session.id, ctx.member, ctx.now_at, least(ctx.now_at + interval '60 minutes', v_session.ends_at));
  update public.usage_sessions set state = 'away' where id = v_session.id;
  update private.seat_claims set state = 'away' where source_id = v_session.reservation_id;
  return private.finish_command(
    c_operation, p_request_id, ctx.member, ctx.now_at, private.current_use_json(ctx.member), 'outing');
end $$;

create function public.end_outing(p_request_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c_operation constant text := 'session.outing-end';
  ctx record;
  v_session public.usage_sessions;
begin
  ctx := private.begin_command(c_operation, p_request_id);
  if ctx.replay is not null then return ctx.replay; end if;

  v_session := private.require_session(ctx.member);
  if v_session.state <> 'away' then
    perform private.reject('invalid-state', '외출 중이 아니에요.');
  end if;
  update public.outings set returned_at = ctx.now_at where session_id = v_session.id and returned_at is null;
  update public.usage_sessions set state = 'in-use' where id = v_session.id;
  update private.seat_claims set state = 'in-use' where source_id = v_session.reservation_id;
  return private.finish_command(
    c_operation, p_request_id, ctx.member, ctx.now_at, private.current_use_json(ctx.member));
end $$;

-- ---------------------------------------------------------------- 연장

-- 연장할 수 있는 최대 시간. 여러 제한 가운데 가장 이른 것이 이유가 된다.
create function private.extension_limit(
  p_reservation public.reservations, out max_add_minutes integer, out limited_by text
)
language plpgsql set search_path = '' as $$
declare
  v_limit timestamptz;
begin
  select l.end_at, l.reason into v_limit, limited_by
  from (
    select p_reservation.start_at + interval '12 hours' as end_at, 'max-use' as reason, 1 as priority
    union all
    -- 이 자리의 다음 이용과 내 다음 예약을 넘을 수 없다. 내 고정석 기간은 막지 않는다.
    select greatest(lower(c.period), p_reservation.end_at), 'next-reservation', 2
    from private.seat_claims c
    where c.source_id <> p_reservation.id and upper(c.period) > p_reservation.end_at
      and (
        (c.seat_id = p_reservation.seat_id and (c.kind = 'use' or c.member_id <> p_reservation.member_id))
        or (c.kind = 'use' and c.member_id = p_reservation.member_id)
      )
    union all
    select p.expires_at, 'pass-expiry', 3 from public.passes p where p.id = p_reservation.pass_id
    union all
    select p_reservation.end_at
      + greatest(0, p.remaining_minutes - private.held_minutes(p.id)) * interval '1 minute', 'pass-balance', 4
    from public.passes p where p.id = p_reservation.pass_id and p.remaining_minutes is not null
  ) l
  order by l.end_at, l.priority
  limit 1;
  max_add_minutes := greatest(0, floor(private.minutes_between(p_reservation.end_at, v_limit) / 30)) * 30;
end $$;

-- 연장 금액. 늘어난 전체 시간의 요금에서 이미 낸 좌석 요금을 뺀다.
create function private.quote_extension(
  p_member uuid, p_add_minutes integer, p_extend_speaker boolean,
  out new_end_at timestamptz, out seat_won integer, out speaker_won integer
)
language plpgsql set search_path = '' as $$
declare
  v_session public.usage_sessions := private.require_session(p_member);
  v_reservation public.reservations;
  v_speaker_end timestamptz;
  v_limit record;
begin
  select * into v_reservation from public.reservations r where r.id = v_session.reservation_id;
  if v_session.state <> 'in-use' then
    perform private.reject('invalid-state', '외출에서 돌아온 뒤 연장할 수 있어요.');
  end if;
  if p_add_minutes is null or p_add_minutes <= 0 or p_add_minutes % 30 <> 0 then
    perform private.reject('invalid-input', '연장 시간은 30분 단위로 골라 주세요.');
  end if;

  v_limit := private.extension_limit(v_reservation);
  if p_add_minutes > v_limit.max_add_minutes then
    case v_limit.limited_by
      when 'max-use' then perform private.reject('limit-exceeded', '전체 이용은 12시간까지예요.');
      when 'next-reservation' then
        perform private.reject('seat-taken', '다음 예약이 있어 그만큼 연장할 수 없어요.');
      when 'pass-expiry' then perform private.reject('pass-not-usable', '이용권 만료 시각을 넘을 수 없어요.');
      else perform private.reject('insufficient-balance', '이용권에 남은 시간이 부족해요.');
    end case;
  end if;

  new_end_at := v_reservation.end_at + p_add_minutes * interval '1 minute';
  seat_won := 0;
  if v_reservation.pass_id is null then
    seat_won := private.seat_price(private.minutes_between(v_reservation.start_at, new_end_at)::integer)
      - v_reservation.seat_amount_won;
  end if;
  speaker_won := 0;
  if p_extend_speaker then
    select p.end_at into v_speaker_end
    from public.speaker_rentals p where p.reservation_id = v_reservation.id and p.status = 'active';
    if not found then
      perform private.reject('invalid-state', '빌린 스피커가 없어요.');
    end if;
    speaker_won := private.speaker_price(private.speaker_steps(v_speaker_end, new_end_at));
  end if;
end $$;

create function public.extend_session(
  p_request_id text, p_add_minutes integer, p_extend_speaker boolean, p_expected_total integer, p_payment text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c_operation constant text := 'session.extend';
  ctx record;
  v_session public.usage_sessions;
  v_quote record;
  v_constraint text;
begin
  ctx := private.begin_command(c_operation, p_request_id);
  if ctx.replay is not null then return ctx.replay; end if;

  v_quote := private.quote_extension(ctx.member, p_add_minutes, p_extend_speaker);
  v_session := private.require_session(ctx.member);
  begin
    update public.reservations
    set end_at = v_quote.new_end_at, seat_amount_won = seat_amount_won + v_quote.seat_won
    where id = v_session.reservation_id;
  exception when exclusion_violation then
    get stacked diagnostics v_constraint = constraint_name;
    perform private.reject_overlap(v_constraint, '다음 예약이 있어 그만큼 연장할 수 없어요.');
  end;
  update public.usage_sessions set ends_at = v_quote.new_end_at where id = v_session.id;
  if p_extend_speaker then
    update public.speaker_rentals
    set end_at = v_quote.new_end_at, amount_won = amount_won + v_quote.speaker_won
    where reservation_id = v_session.reservation_id and status = 'active';
  end if;
  perform private.pay_mock(
    ctx.member, ctx.now_at, p_request_id, v_quote.seat_won + v_quote.speaker_won, p_expected_total, p_payment,
    'extension', v_session.reservation_id);
  return private.finish_command(
    c_operation, p_request_id, ctx.member, ctx.now_at, private.current_use_json(ctx.member));
end $$;

-- ---------------------------------------------------------------- 좌석 이동과 퇴실

create function public.move_seat(p_request_id text, p_to_seat_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c_operation constant text := 'session.move';
  ctx record;
  v_session public.usage_sessions;
  v_constraint text;
begin
  ctx := private.begin_command(c_operation, p_request_id);
  if ctx.replay is not null then return ctx.replay; end if;

  v_session := private.require_session(ctx.member);
  if not exists (select 1 from public.seats s where s.id = p_to_seat_id) then
    perform private.reject('invalid-input', '없는 좌석이에요.');
  end if;
  if v_session.state <> 'in-use' then
    perform private.reject('invalid-state', '외출에서 돌아온 뒤 옮길 수 있어요.');
  end if;
  if p_to_seat_id = v_session.seat_id then
    perform private.reject('invalid-input', '지금 앉은 자리예요.');
  end if;
  if exists (
    select 1 from public.reservations r join public.passes p on p.id = r.pass_id
    where r.id = v_session.reservation_id and p.kind = 'fixed-seat'
  ) then
    perform private.reject('pass-not-usable', '고정석권은 지정한 자리에서만 쓸 수 있어요.');
  end if;

  -- 좌석 차지 기록 한 줄의 좌석만 바꾼다. 새 자리가 겹치면 오류가 나서 지금 자리가 그대로 남는다.
  begin
    update public.reservations set seat_id = p_to_seat_id, seat_from = ctx.now_at
    where id = v_session.reservation_id;
  exception when exclusion_violation then
    get stacked diagnostics v_constraint = constraint_name;
    perform private.reject_overlap(
      v_constraint, '남은 시간 동안 비어 있지 않은 자리예요. 지금 자리는 그대로예요.');
  end;
  update public.usage_sessions set seat_id = p_to_seat_id where id = v_session.id;
  insert into public.seat_moves (session_id, member_id, from_seat_id, to_seat_id, moved_at)
  values (v_session.id, ctx.member, v_session.seat_id, p_to_seat_id, ctx.now_at);
  return private.finish_command(
    c_operation, p_request_id, ctx.member, ctx.now_at, private.current_use_json(ctx.member), 'seat-moved');
end $$;

create function public.check_out(p_request_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c_operation constant text := 'session.check-out';
  ctx record;
  v_session public.usage_sessions;
begin
  ctx := private.begin_command(c_operation, p_request_id);
  if ctx.replay is not null then return ctx.replay; end if;

  v_session := private.require_session(ctx.member);
  perform private.end_session(v_session.id, ctx.now_at, 'checkout');
  select * into v_session from public.usage_sessions s where s.id = v_session.id;
  return private.finish_command(
    c_operation, p_request_id, ctx.member, ctx.now_at, private.session_json(v_session), 'checkout');
end $$;

-- ---------------------------------------------------------------- 이용권

-- 상품을 고르면 p_product_id를, 시간을 직접 입력하면 p_minutes를 보낸다.
create function public.purchase_pass(
  p_request_id text, p_product_id text, p_seat_id text, p_minutes integer, p_expected_total integer, p_payment text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c_operation constant text := 'pass.purchase';
  ctx record;
  v_product public.products;
  v_seat text;
  v_pass public.passes;
begin
  ctx := private.begin_command(c_operation, p_request_id);
  if ctx.replay is not null then return ctx.replay; end if;

  if p_product_id is null then
    v_product.price_won := private.seat_price(p_minutes);
    v_product.id := 'time-custom-' || p_minutes;
    v_product.kind := 'time';
    v_product.name := (p_minutes / 60) || case when p_minutes % 60 = 30 then '.5' else '' end || '시간권';
    v_product.grant_minutes := p_minutes;
    v_product.valid_days := 30;
  else
    select * into v_product from public.products p where p.id = p_product_id;
    if not found then
      perform private.reject('not-found', '없는 이용권이에요.');
    end if;
  end if;
  if v_product.kind = 'locker' then
    perform private.reject('invalid-input', '사물함은 사물함 화면에서 빌려 주세요.');
  end if;
  if v_product.kind = 'fixed-seat' then
    v_seat := p_seat_id;
    if not exists (select 1 from public.seats s where s.id = v_seat) then
      perform private.reject('invalid-input', '고정할 자리를 골라 주세요.');
    end if;
  end if;

  begin
    insert into public.passes (
      member_id, product_id, kind, name, purchased_at, expires_at, granted_minutes, remaining_minutes, seat_id)
    values (
      ctx.member, v_product.id, v_product.kind, v_product.name, ctx.now_at,
      ctx.now_at + v_product.valid_days * interval '24 hours', v_product.grant_minutes, v_product.grant_minutes, v_seat)
    returning * into v_pass;
  exception when exclusion_violation then
    perform private.reject('seat-taken', '이 기간에 이미 다른 이용이 있는 자리예요.');
  end;
  perform private.pay_mock(
    ctx.member, ctx.now_at, p_request_id, v_product.price_won, p_expected_total, p_payment, 'pass', null);
  return private.finish_command(c_operation, p_request_id, ctx.member, ctx.now_at, private.pass_json(v_pass));
end $$;

-- ---------------------------------------------------------------- 스피커

-- 이미 이용 중이면 남은 시간만 30분 단위로 올려 계산한다.
create function private.quote_speaker(
  p_member uuid, p_reservation_id uuid, p_now timestamptz,
  out start_at timestamptz, out end_at timestamptz, out steps integer, out won integer
)
language plpgsql set search_path = '' as $$
declare
  v_reservation public.reservations;
begin
  select * into v_reservation from public.reservations r where r.id = p_reservation_id and r.member_id = p_member;
  if not found then
    perform private.reject('not-found', '예약을 찾을 수 없어요.');
  end if;
  if v_reservation.status not in ('confirmed', 'in-use') then
    perform private.reject('invalid-state', '이미 끝난 예약이에요.');
  end if;
  if exists (
    select 1 from public.speaker_rentals p where p.reservation_id = p_reservation_id and p.status = 'active'
  ) then
    perform private.reject('invalid-state', '이미 스피커를 빌렸어요.');
  end if;
  start_at := greatest(p_now, v_reservation.start_at);
  end_at := v_reservation.end_at;
  steps := private.speaker_steps(start_at, end_at);
  won := private.speaker_price(steps);
end $$;

create function public.add_speaker(
  p_request_id text, p_reservation_id uuid, p_expected_total integer, p_payment text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c_operation constant text := 'speaker.add';
  ctx record;
  v_quote record;
  v_speaker public.speaker_rentals;
begin
  ctx := private.begin_command(c_operation, p_request_id);
  if ctx.replay is not null then return ctx.replay; end if;

  v_quote := private.quote_speaker(ctx.member, p_reservation_id, ctx.now_at);
  perform private.pay_mock(
    ctx.member, ctx.now_at, p_request_id, v_quote.won, p_expected_total, p_payment, 'speaker', p_reservation_id);
  insert into public.speaker_rentals (member_id, reservation_id, start_at, end_at, amount_won, status)
  values (ctx.member, p_reservation_id, v_quote.start_at, v_quote.end_at, v_quote.won, 'active')
  returning * into v_speaker;
  return private.finish_command(c_operation, p_request_id, ctx.member, ctx.now_at, private.speaker_json(v_speaker));
end $$;

-- ---------------------------------------------------------------- 사물함

create function public.rent_locker(
  p_request_id text, p_locker_number integer, p_expected_total integer, p_payment text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c_operation constant text := 'locker.rent';
  ctx record;
  v_product public.products;
  v_rental public.locker_rentals;
begin
  ctx := private.begin_command(c_operation, p_request_id);
  if ctx.replay is not null then return ctx.replay; end if;

  if p_locker_number is null or p_locker_number not between 1 and 12 then
    perform private.reject('invalid-input', '없는 사물함이에요.');
  end if;
  select * into strict v_product from public.products p where p.kind = 'locker';
  begin
    insert into public.locker_rentals (locker_number, member_id, start_at, end_at, status)
    values (
      p_locker_number, ctx.member, ctx.now_at, ctx.now_at + v_product.valid_days * interval '24 hours', 'active')
    returning * into v_rental;
  exception when unique_violation then
    perform private.reject('locker-taken', '이미 대여 중인 사물함이에요.');
  end;
  perform private.pay_mock(
    ctx.member, ctx.now_at, p_request_id, v_product.price_won, p_expected_total, p_payment, 'locker', null);
  return private.finish_command(c_operation, p_request_id, ctx.member, ctx.now_at, private.locker_json(v_rental));
end $$;

create function public.return_locker(p_request_id text, p_rental_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c_operation constant text := 'locker.give-back';
  ctx record;
  v_rental public.locker_rentals;
begin
  ctx := private.begin_command(c_operation, p_request_id);
  if ctx.replay is not null then return ctx.replay; end if;

  select * into v_rental from public.locker_rentals l where l.id = p_rental_id and l.member_id = ctx.member;
  if not found then
    perform private.reject('not-found', '대여 기록을 찾을 수 없어요.');
  end if;
  if v_rental.status <> 'active' then
    perform private.reject('invalid-state', '이미 끝난 대여예요.');
  end if;
  update public.locker_rentals set status = 'returned' where id = p_rental_id returning * into v_rental;
  return private.finish_command(c_operation, p_request_id, ctx.member, ctx.now_at, private.locker_json(v_rental));
end $$;

-- ---------------------------------------------------------------- 측정 요약

-- 정해진 칸만 골라 저장한다. 다른 이름으로 음성 자료를 넣어 보내도 버려진다.
create function public.save_measurement(p_request_id text, p_consent boolean, p_summary jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c_operation constant text := 'measurement.save';
  ctx record;
  v_session public.usage_sessions;
  v_started timestamptz;
  v_peaks jsonb;
  v_saved public.measurements;
begin
  ctx := private.begin_command(c_operation, p_request_id);
  if ctx.replay is not null then return ctx.replay; end if;

  if p_consent is distinct from true then
    perform private.reject('forbidden', '저장에 동의해야 저장할 수 있어요.');
  end if;
  -- 입실 중(외출 아님)이고 지금 유효한 스피커 대여가 있어야 한다.
  select s.* into v_session
  from public.usage_sessions s join public.speaker_rentals p on p.reservation_id = s.reservation_id
  where s.member_id = ctx.member and s.state = 'in-use' and p.status = 'active'
    and p.start_at <= ctx.now_at and ctx.now_at < p.end_at;
  if not found then
    perform private.reject('forbidden', '입실 중이고 스피커를 빌렸을 때만 저장할 수 있어요.');
  end if;
  if p_summary ->> 'seatId' is distinct from v_session.seat_id then
    perform private.reject('invalid-input', '지금 앉은 자리의 측정만 저장할 수 있어요.');
  end if;
  if p_summary ->> 'source' is distinct from 'measured' then
    perform private.reject('invalid-input', '실제로 잰 값만 저장할 수 있어요.');
  end if;

  begin
    v_started := private.from_ms(round((p_summary ->> 'startedAt')::numeric)::bigint);
    -- 기기와 서버의 시계 차이를 1분까지 봐준다(예시 값).
    if v_started is null or v_started < v_session.checked_in_at - interval '1 minute'
      or v_started > ctx.now_at + interval '1 minute' then
      perform private.reject('invalid-input', '이번 이용 중에 잰 값만 저장할 수 있어요.');
    end if;
    select coalesce(jsonb_agg(jsonb_build_object(
      'frequencyHz', (peak ->> 'frequencyHz')::double precision,
      'levelDbfs', (peak ->> 'levelDbfs')::double precision) order by position), '[]')
    into v_peaks
    from jsonb_array_elements(p_summary -> 'peaks') with ordinality as item (peak, position);

    insert into public.measurements (
      member_id, seat_id, started_at, duration_ms, device_group, sample_rate_hz, sample_count,
      auto_gain_control, echo_cancellation, noise_suppression,
      average_dbfs, max_dbfs, min_dbfs, level_std_dev_db,
      clipped_sample_ratio, sudden_event_count, peaks, noise_kind, condition_note)
    values (
      ctx.member, v_session.seat_id, v_started,
      round((p_summary ->> 'durationMs')::numeric), btrim(p_summary ->> 'deviceGroup'),
      round((p_summary ->> 'sampleRateHz')::numeric), round((p_summary ->> 'sampleCount')::numeric),
      (p_summary #>> '{processing,autoGainControl}')::boolean,
      (p_summary #>> '{processing,echoCancellation}')::boolean,
      (p_summary #>> '{processing,noiseSuppression}')::boolean,
      (p_summary ->> 'averageDbfs')::double precision, (p_summary ->> 'maxDbfs')::double precision,
      (p_summary ->> 'minDbfs')::double precision, (p_summary ->> 'levelStdDevDb')::double precision,
      (p_summary ->> 'clippedSampleRatio')::double precision, (p_summary ->> 'suddenEventCount')::integer,
      v_peaks, p_summary ->> 'noiseKind', btrim(p_summary ->> 'conditionNote'))
    returning * into v_saved;
  exception when data_exception or integrity_constraint_violation then
    perform private.reject('invalid-input', '측정 요약의 값이 올바르지 않아요.');
  end;
  return private.finish_command(
    c_operation, p_request_id, ctx.member, ctx.now_at, private.measurement_json(v_saved));
end $$;

-- ---------------------------------------------------------------- QR 출입 코드

create function public.issue_entry_code(p_request_id text, p_reservation_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c_operation constant text := 'entry-code.issue';
  ctx record;
  v_status text;
  -- 122비트 무작위 값. 회원 정보에서 만들지 않는다.
  v_code text := replace(gen_random_uuid()::text, '-', '');
  v_expires timestamptz;
begin
  ctx := private.begin_command(c_operation, p_request_id);
  if ctx.replay is not null then return ctx.replay; end if;

  select r.status into v_status from public.reservations r where r.id = p_reservation_id and r.member_id = ctx.member;
  if not found then
    perform private.reject('not-found', '예약을 찾을 수 없어요.');
  end if;
  if v_status not in ('confirmed', 'in-use') then
    perform private.reject('invalid-state', '이미 끝난 예약이에요.');
  end if;
  v_expires := ctx.now_at + interval '60 seconds'; -- 60초는 예시 값이다.
  -- 새 코드를 만들면 이 예약의 예전 코드는 쓸 수 없다.
  insert into private.entry_codes (reservation_id, member_id, code, expires_at)
  values (p_reservation_id, ctx.member, v_code, v_expires)
  on conflict (reservation_id) do update set code = excluded.code, expires_at = excluded.expires_at, used_at = null;
  return private.finish_command(
    c_operation, p_request_id, ctx.member, ctx.now_at,
    jsonb_build_object('code', v_code, 'expiresAt', private.to_ms(v_expires)));
end $$;

create function public.redeem_entry_code(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  ctx record;
  v_reservation uuid;
begin
  -- 한 번 쓴 코드는 재전송도 거절해야 하므로 요청 번호를 쓰지 않는다.
  ctx := private.begin_command('entry-code.redeem', null);
  update private.entry_codes e set used_at = ctx.now_at
  where e.code = p_code and e.member_id = ctx.member and e.used_at is null and ctx.now_at < e.expires_at
  returning e.reservation_id into v_reservation;
  if not found then
    -- 어떤 이유로 거절했는지 알려 주지 않아 남의 코드를 추측하기 어렵게 한다.
    perform private.reject('forbidden', '쓸 수 없는 코드예요. 새 코드를 만들어 주세요.');
  end if;
  return private.finish_command(
    'entry-code.redeem', null, ctx.member, ctx.now_at, jsonb_build_object('reservationId', v_reservation));
end $$;

-- ---------------------------------------------------------------- 실행 권한: 로그인한 회원만

revoke all on all functions in schema private from public;
revoke all on function
  private.require_session, private.extension_limit, private.quote_extension, private.quote_speaker
from anon, authenticated;
revoke all on function
  public.confirm_reservation, public.cancel_reservation, public.check_in, public.start_outing, public.end_outing,
  public.extend_session, public.move_seat, public.check_out, public.purchase_pass, public.add_speaker,
  public.rent_locker, public.return_locker, public.save_measurement, public.issue_entry_code,
  public.redeem_entry_code
from public, anon, authenticated;
grant execute on function
  public.confirm_reservation, public.cancel_reservation, public.check_in, public.start_outing, public.end_outing,
  public.extend_session, public.move_seat, public.check_out, public.purchase_pass, public.add_speaker,
  public.rent_locker, public.return_locker, public.save_measurement, public.issue_entry_code,
  public.redeem_entry_code
to authenticated;

commit;

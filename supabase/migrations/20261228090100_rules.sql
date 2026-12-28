-- 2/4 내부 규칙
-- 시각, 요금, 만료 정산, 요청 중복 확인처럼 여러 동작이 함께 쓰는 함수. 브라우저는 직접 부를 수 없다.
begin;

-- ---------------------------------------------------------------- 시각과 오류

-- 서버 시각. 화면이 보낸 시각을 '지금'으로 쓰지 않는다. 테스트는 이 함수만 바꿔 경계 시각을 확인한다.
create function private.server_now() returns timestamptz
language sql volatile set search_path = '' as $$
  select date_trunc('milliseconds', clock_timestamp())
$$;

-- 앱은 시각을 1970년부터 센 밀리초로 주고받는다.
create function private.to_ms(p_at timestamptz) returns bigint
language sql stable set search_path = '' as $$
  select (extract(epoch from p_at) * 1000)::bigint
$$;

create function private.from_ms(p_ms bigint) returns timestamptz
language sql stable set search_path = '' as $$
  select timestamptz '1970-01-01 00:00:00+00' + p_ms * interval '1 millisecond'
$$;

create function private.minutes_between(p_start timestamptz, p_end timestamptz) returns numeric
language sql immutable set search_path = '' as $$
  select extract(epoch from p_end - p_start) / 60
$$;

-- 예상한 거절. 오류를 내면 이 요청에서 바꾼 것이 전부 되돌아간다. 화면은 detail의 코드로 이유를 구분한다.
create function private.reject(p_code text, p_message text) returns void
language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = 'QD001', message = p_message, detail = p_code;
end $$;

-- 겹침 제약에 걸렸을 때 어느 제약인지 보고 이유를 나눈다.
create function private.reject_overlap(p_constraint text, p_seat_message text) returns void
language plpgsql set search_path = '' as $$
begin
  if p_constraint = 'member_overlap' then
    perform private.reject('member-overlap', '같은 시간에 이미 예약이 있어요.');
  end if;
  perform private.reject('seat-taken', p_seat_message);
end $$;

-- 로그인한 회원 번호. 화면이 보낸 회원 번호는 받지 않는다.
create function private.require_member() returns uuid
language plpgsql stable set search_path = '' as $$
declare
  v_member uuid := (select auth.uid());
begin
  if v_member is null or not exists (select 1 from public.members m where m.id = v_member) then
    perform private.reject('not-signed-in', '로그인이 필요해요.');
  end if;
  return v_member;
end $$;

-- ---------------------------------------------------------------- 요금

-- 1~12시간, 30분 단위인지 확인한다.
create function private.check_duration(p_start timestamptz, p_end timestamptz) returns integer
language plpgsql immutable set search_path = '' as $$
declare
  v_minutes numeric := private.minutes_between(p_start, p_end);
begin
  if v_minutes is null or v_minutes % 30 <> 0 then
    perform private.reject('invalid-input', '이용 시간은 30분 단위로 골라 주세요.');
  end if;
  if v_minutes < 60 or v_minutes > 720 then
    perform private.reject('invalid-input', '이용 시간은 1시간부터 12시간까지예요.');
  end if;
  return v_minutes::integer;
end $$;

-- 시간권 표에서 앞뒤 두 줄을 찾아 시간에 비례해 나누고 10원 단위로 올린다.
create function private.seat_price(p_minutes integer) returns integer
language plpgsql stable set search_path = '' as $$
declare
  v_low record;
  v_high record;
begin
  if p_minutes is null or p_minutes % 30 <> 0 then
    perform private.reject('invalid-input', '이용 시간은 30분 단위로 골라 주세요.');
  end if;
  if p_minutes < 60 or p_minutes > 720 then
    perform private.reject('invalid-input', '이용 시간은 1시간부터 12시간까지예요.');
  end if;
  select p.grant_minutes as minutes, p.price_won as won into strict v_low
  from public.products p where p.kind = 'time' and p.grant_minutes <= p_minutes
  order by p.grant_minutes desc limit 1;
  select p.grant_minutes as minutes, p.price_won as won into strict v_high
  from public.products p where p.kind = 'time' and p.grant_minutes >= p_minutes
  order by p.grant_minutes limit 1;
  if v_low.minutes = v_high.minutes then
    return v_low.won;
  end if;
  return ceil(
    (v_low.won + (v_high.won - v_low.won)::numeric * (p_minutes - v_low.minutes) / (v_high.minutes - v_low.minutes)) / 10
  ) * 10;
end $$;

-- 스피커는 30분마다 250원이다. 30분이 안 되는 시간은 올려서 계산한다.
create function private.speaker_steps(p_start timestamptz, p_end timestamptz) returns integer
language sql immutable set search_path = '' as $$
  select ceil(private.minutes_between(p_start, p_end) / 30)::integer
$$;

create function private.speaker_price(p_steps integer) returns integer
language plpgsql immutable set search_path = '' as $$
begin
  if p_steps is null or p_steps < 1 or p_steps > 24 then
    perform private.reject('invalid-input', '스피커는 30분 단위로 12시간까지 빌릴 수 있어요.');
  end if;
  return p_steps * 250;
end $$;

-- 화면이 보여 준 금액과 서버가 계산한 금액이 같을 때만 모의 결제를 기록한다. 0원이면 기록하지 않는다.
create function private.pay_mock(
  p_member uuid, p_now timestamptz, p_request_id text, p_amount integer, p_expected integer,
  p_payment text, p_purpose text, p_reservation uuid
) returns void
language plpgsql set search_path = '' as $$
begin
  if p_expected is distinct from p_amount then
    perform private.reject('price-changed', '금액이 바뀌었어요. 새 금액을 확인해 주세요.');
  end if;
  if p_amount = 0 then
    return;
  end if;
  if p_payment is distinct from 'approve' then
    perform private.reject('payment-failed', '모의 결제가 완료되지 않았어요.');
  end if;
  insert into public.mock_payments (member_id, request_id, purpose, amount_won, status, reservation_id, created_at)
  values (p_member, p_request_id, p_purpose, p_amount, 'approved', p_reservation, p_now);
end $$;

-- ---------------------------------------------------------------- 이용권

-- 아직 정산하지 않은 예약이 이 이용권에서 잡아 둔 시간
create function private.held_minutes(p_pass uuid) returns integer
language sql stable set search_path = '' as $$
  select coalesce(sum(private.minutes_between(r.start_at, r.end_at)), 0)::integer
  from public.reservations r
  where r.pass_id = p_pass and r.status in ('confirmed', 'in-use')
$$;

create function private.check_pass(
  p_pass uuid, p_member uuid, p_seat text, p_end timestamptz, p_minutes integer
) returns void
language plpgsql set search_path = '' as $$
declare
  v_pass public.passes;
begin
  select * into v_pass from public.passes p where p.id = p_pass and p.member_id = p_member for update;
  if not found then
    perform private.reject('pass-not-usable', '사용할 수 없는 이용권이에요.');
  end if;
  if p_end > v_pass.expires_at then
    perform private.reject('pass-not-usable', '이용이 끝나기 전에 만료되는 이용권이에요.');
  end if;
  if v_pass.kind = 'fixed-seat' and v_pass.seat_id <> p_seat then
    perform private.reject('pass-not-usable', format('고정석권은 %s 자리에서만 쓸 수 있어요.', v_pass.seat_id));
  end if;
  if v_pass.remaining_minutes - private.held_minutes(p_pass) < p_minutes then
    perform private.reject('insufficient-balance', '이용권에 남은 시간이 부족해요.');
  end if;
end $$;

-- ---------------------------------------------------------------- 만료 정산

-- 회원의 변경 번호를 1 올린다. 다른 기기는 이 줄의 변화를 실시간으로 받는다.
create function private.bump_signal(p_member uuid, p_stop_reason text) returns void
language sql set search_path = '' as $$
  update public.member_signals
  set revision = revision + 1,
      stop_revision = case when p_stop_reason is null then stop_revision else revision + 1 end,
      stop_reason = coalesce(p_stop_reason, stop_reason)
  where member_id = p_member
$$;

-- 이용 하나를 끝내고 이용권, 예약, 스피커를 함께 정리한다. 이미 끝난 이용은 건드리지 않아 두 번 차감하지 않는다.
create function private.end_session(p_session uuid, p_ended_at timestamptz, p_reason text) returns void
language plpgsql set search_path = '' as $$
declare
  v_session public.usage_sessions;
  v_reservation public.reservations;
  v_used numeric;
  v_away numeric;
begin
  select * into v_session from public.usage_sessions s where s.id = p_session and s.ended_at is null for update;
  if not found then
    return;
  end if;
  select * into v_reservation from public.reservations r where r.id = v_session.reservation_id;

  v_used := private.minutes_between(v_session.checked_in_at, p_ended_at);
  -- 돌아오지 않은 외출은 이용이 끝난 시각까지 외출로 본다.
  select coalesce(sum(private.minutes_between(o.started_at, least(coalesce(o.returned_at, p_ended_at), p_ended_at))), 0)
  into v_away from public.outings o where o.session_id = p_session;

  -- 충전권은 쓴 만큼, 시간권은 예약한 시간 전체를 뺀다. 기간권과 고정석권은 남은 시간이 없어 바뀌지 않는다.
  update public.passes p
  set remaining_minutes = greatest(0, p.remaining_minutes - case p.kind
    when 'charge' then ceil(v_used)::integer
    else private.minutes_between(v_reservation.start_at, v_reservation.end_at)::integer
  end)
  where p.id = v_reservation.pass_id and p.remaining_minutes is not null;

  update public.usage_sessions
  set state = case p_reason when 'checkout' then 'checked-out' else 'expired' end,
      ended_at = p_ended_at, end_reason = p_reason,
      net_seated_minutes = floor(v_used - v_away), charged_minutes = ceil(v_used)
  where id = p_session;
  update public.reservations set status = 'completed' where id = v_reservation.id;
  update public.speaker_rentals set status = 'ended'
  where reservation_id = v_reservation.id and status = 'active';
end $$;

-- 한 회원에게서 시간이 지난 것을 모두 정리한다. 늦게 실행해도 원래 끝났어야 할 시각으로 정산한다.
create function private.settle_member(p_member uuid, p_now timestamptz) returns void
language plpgsql set search_path = '' as $$
declare
  v_open record;
  v_count integer;
  v_changed boolean := false;
  v_lost_audio boolean := false;
begin
  select s.id, s.ends_at, o.return_due_at into v_open
  from public.usage_sessions s
  left join public.outings o on o.session_id = s.id and o.returned_at is null
  where s.member_id = p_member and s.ended_at is null;
  -- 외출 초과와 이용 종료 가운데 이른 쪽으로 한 번만 끝낸다.
  if v_open.return_due_at < v_open.ends_at and v_open.return_due_at <= p_now then
    perform private.end_session(v_open.id, v_open.return_due_at, 'outing-overdue');
    v_lost_audio := true;
  elsif v_open.ends_at <= p_now then
    perform private.end_session(v_open.id, v_open.ends_at, 'time-over');
    v_lost_audio := true;
  end if;

  update public.reservations set status = 'no-show'
  where member_id = p_member and status = 'confirmed' and end_at <= p_now;
  get diagnostics v_count = row_count;
  v_changed := v_changed or v_count > 0;

  update public.speaker_rentals set status = 'ended'
  where member_id = p_member and status = 'active' and end_at <= p_now;
  get diagnostics v_count = row_count;
  v_lost_audio := v_lost_audio or v_count > 0;

  update public.locker_rentals set status = 'expired'
  where member_id = p_member and status = 'active' and end_at <= p_now;
  get diagnostics v_count = row_count;
  v_changed := v_changed or v_count > 0;

  if v_changed or v_lost_audio then
    perform private.bump_signal(p_member, case when v_lost_audio then 'expired' end);
  end if;
end $$;

-- 한 회원의 요청은 줄을 세워 하나씩 처리한다. 트랜잭션이 끝나면 저절로 풀린다.
create function private.lock_key(p_member uuid) returns bigint
language sql immutable set search_path = '' as $$
  select hashtextextended(p_member::text, 0)
$$;

-- 시간이 지난 모든 이용을 정리하고 서버 시각을 돌려준다. 조회와 변경 전에 항상 부른다.
create function private.catch_up() returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  v_now timestamptz := private.server_now();
  v_member uuid;
begin
  for v_member in
    select due.member_id from (
      select s.member_id from public.usage_sessions s where s.ended_at is null and s.ends_at <= v_now
      union
      select o.member_id from public.outings o join public.usage_sessions s on s.id = o.session_id
      where s.ended_at is null and o.returned_at is null and o.return_due_at <= v_now
      union
      select r.member_id from public.reservations r where r.status = 'confirmed' and r.end_at <= v_now
      union
      select p.member_id from public.speaker_rentals p where p.status = 'active' and p.end_at <= v_now
      union
      select l.member_id from public.locker_rentals l where l.status = 'active' and l.end_at <= v_now
    ) due
    -- 내 것을 먼저 처리한다. 남의 잠금을 쥔 채 내 잠금을 기다리지 않으므로 서로 맞물려 멈추지 않는다.
    order by due.member_id is distinct from v_me, due.member_id
  loop
    if v_member = v_me then
      perform pg_advisory_xact_lock(private.lock_key(v_member));
    elsif not pg_try_advisory_xact_lock(private.lock_key(v_member)) then
      continue; -- 그 회원의 다른 요청이 지금 정리하고 있다.
    end if;
    perform private.settle_member(v_member, v_now);
  end loop;
  return v_now;
end $$;

-- ---------------------------------------------------------------- 요청 한 번만 처리하기

-- 모든 변경 함수의 첫 단계: 로그인 확인 → 회원 잠금 → 이미 처리한 요청인지 확인 → 만료 정산.
-- request_id가 null이면 재전송도 새 요청으로 본다(일회용 코드 사용).
create function private.begin_command(
  p_operation text, p_request_id text, out member uuid, out now_at timestamptz, out replay jsonb
)
language plpgsql set search_path = '' as $$
begin
  member := private.require_member();
  if p_request_id is not null and char_length(p_request_id) not between 1 and 100 then
    perform private.reject('invalid-input', '요청 번호가 올바르지 않아요.');
  end if;
  perform pg_advisory_xact_lock(private.lock_key(member));

  select jsonb_build_object('value', c.result, 'signal', to_jsonb(s)) into replay
  from private.command_log c join public.member_signals s on s.member_id = c.member_id
  where c.member_id = begin_command.member and c.operation = p_operation and c.request_id = p_request_id;
  if replay is null then
    now_at := private.catch_up();
  end if;
end $$;

-- 모든 변경 함수의 마지막 단계: 변경 번호를 올리고 결과를 기록한다.
create function private.finish_command(
  p_operation text, p_request_id text, p_member uuid, p_now timestamptz, p_value jsonb, p_stop_reason text default null
) returns jsonb
language plpgsql set search_path = '' as $$
begin
  perform private.bump_signal(p_member, p_stop_reason);
  if p_request_id is not null then
    insert into private.command_log (member_id, operation, request_id, result, created_at)
    values (p_member, p_operation, p_request_id, p_value, p_now);
  end if;
  return (
    select jsonb_build_object('value', p_value, 'signal', to_jsonb(s))
    from public.member_signals s where s.member_id = p_member
  );
end $$;

-- ---------------------------------------------------------------- 앱의 타입과 같은 모양으로 바꾸기
-- 이름과 구조는 src/contracts의 타입과 같다. 부른 사람의 권한으로 실행되므로 RLS가 그대로 적용된다.

create function private.range_json(p_start timestamptz, p_end timestamptz) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('startAt', private.to_ms(p_start), 'endAt', private.to_ms(p_end))
$$;

create function private.member_json(m public.members) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'nickname', m.nickname, 'role', m.role, 'createdAt', private.to_ms(m.created_at))
$$;

create function private.pass_json(p public.passes) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'memberId', p.member_id, 'productId', p.product_id, 'kind', p.kind, 'name', p.name,
    'purchasedAt', private.to_ms(p.purchased_at), 'expiresAt', private.to_ms(p.expires_at),
    'grantedMinutes', p.granted_minutes, 'remainingMinutes', p.remaining_minutes, 'seatId', p.seat_id)
$$;

create function private.reservation_json(r public.reservations) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', r.id, 'memberId', r.member_id, 'seatId', r.seat_id, 'range', private.range_json(r.start_at, r.end_at),
    'status', r.status,
    'funding', case when r.pass_id is null then jsonb_build_object('kind', 'mock-payment')
      else jsonb_build_object('kind', 'pass', 'passId', r.pass_id) end,
    'seatAmountWon', r.seat_amount_won, 'createdAt', private.to_ms(r.created_at))
$$;

create function private.session_json(s public.usage_sessions) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', s.id, 'reservationId', s.reservation_id, 'memberId', s.member_id, 'seatId', s.seat_id, 'state', s.state,
    'checkedInAt', private.to_ms(s.checked_in_at), 'endsAt', private.to_ms(s.ends_at),
    'outings', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'startedAt', private.to_ms(o.started_at), 'returnDueAt', private.to_ms(o.return_due_at),
        'returnedAt', private.to_ms(o.returned_at)) order by o.started_at), '[]')
      from public.outings o where o.session_id = s.id),
    'moves', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'fromSeatId', v.from_seat_id, 'toSeatId', v.to_seat_id, 'movedAt', private.to_ms(v.moved_at))
        order by v.moved_at), '[]')
      from public.seat_moves v where v.session_id = s.id),
    'endedAt', private.to_ms(s.ended_at), 'endReason', s.end_reason,
    'settlement', case when s.ended_at is not null then jsonb_build_object(
      'netSeatedMinutes', s.net_seated_minutes, 'chargedMinutes', s.charged_minutes) end)
$$;

create function private.payment_json(p public.mock_payments) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'memberId', p.member_id, 'requestId', p.request_id, 'purpose', p.purpose,
    'amountWon', p.amount_won, 'status', p.status, 'reservationId', p.reservation_id,
    'createdAt', private.to_ms(p.created_at), 'isMock', p.is_mock)
$$;

create function private.speaker_json(p public.speaker_rentals) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'memberId', p.member_id, 'reservationId', p.reservation_id,
    'range', private.range_json(p.start_at, p.end_at), 'amountWon', p.amount_won, 'status', p.status)
$$;

create function private.locker_json(l public.locker_rentals) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', l.id, 'lockerNumber', l.locker_number, 'memberId', l.member_id,
    'range', private.range_json(l.start_at, l.end_at), 'status', l.status)
$$;

create function private.measurement_json(m public.measurements) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'memberId', m.member_id, 'seatId', m.seat_id, 'source', m.source,
    'startedAt', private.to_ms(m.started_at), 'durationMs', m.duration_ms, 'deviceGroup', m.device_group,
    'sampleRateHz', m.sample_rate_hz, 'sampleCount', m.sample_count,
    'processing', jsonb_build_object('autoGainControl', m.auto_gain_control,
      'echoCancellation', m.echo_cancellation, 'noiseSuppression', m.noise_suppression),
    'averageDbfs', m.average_dbfs, 'maxDbfs', m.max_dbfs, 'minDbfs', m.min_dbfs,
    'levelStdDevDb', m.level_std_dev_db, 'clippedSampleRatio', m.clipped_sample_ratio,
    'suddenEventCount', m.sudden_event_count, 'peaks', m.peaks, 'noiseKind', m.noise_kind,
    'conditionNote', m.condition_note)
$$;

-- 이용 중이거나 외출 중인 이용을 예약, 스피커와 함께 묶는다. 없으면 null.
create function private.current_use_json(p_member uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'session', private.session_json(s),
    'reservation', private.reservation_json(r),
    'speaker', (
      select private.speaker_json(p) from public.speaker_rentals p
      where p.reservation_id = r.id and p.status = 'active'))
  from public.usage_sessions s join public.reservations r on r.id = s.reservation_id
  where s.member_id = p_member and s.ended_at is null
$$;

-- 4번 파일의 조회 함수는 부른 사람의 권한으로 실행되므로 위의 변환 함수와 정산 함수만 열어 준다.
revoke all on all functions in schema private from public, anon, authenticated;
grant usage on schema private to anon, authenticated;
grant execute on function
  private.catch_up, private.to_ms, private.range_json, private.member_json, private.pass_json,
  private.reservation_json, private.session_json, private.payment_json, private.speaker_json,
  private.locker_json, private.measurement_json, private.current_use_json
to anon, authenticated;

commit;

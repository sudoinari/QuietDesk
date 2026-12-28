-- 추가 1: 로그아웃을 다른 기기에 알리기
-- 한 기기에서 로그아웃하면 같은 회원이 켜 둔 다른 기기의 마이크와 소리도 멈춘다. 다른 기기의 로그인은 그대로다.
begin;

alter table public.member_signals drop constraint member_signals_stop_reason_check;
alter table public.member_signals add constraint member_signals_stop_reason_check
  check (stop_reason in ('outing', 'checkout', 'expired', 'seat-moved', 'signed-out'));

-- 로그아웃하기 직전에 부른다. 로그인한 본인의 변경 번호만 올릴 수 있다.
create function public.announce_sign_out() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := private.require_member();
begin
  perform pg_advisory_xact_lock(private.lock_key(v_member));
  perform private.bump_signal(v_member, 'signed-out');
end $$;

revoke all on function public.announce_sign_out() from public, anon, authenticated;
grant execute on function public.announce_sign_out() to authenticated;

commit;

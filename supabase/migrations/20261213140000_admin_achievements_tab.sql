-- Admin dashboard: Achievements tab. Every earned achievement with its holder, behind the same shared dashboard password.
-- Returns display name, username, achievement key and date only (no email, no ids).

create or replace function public.admin_achievements_list(p_password text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  ok boolean;
  result jsonb;
begin
  select exists (
    select 1 from public.dashboard_access
    where id = 1 and pass_hash = extensions.crypt(coalesce(p_password, ''), pass_hash)
  ) into ok;
  if not coalesce(ok, false) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(row_to_json(t) order by t.earned_at desc), '[]'::jsonb)
  into result
  from (
    select u.display_name, u.username, a.key, a.earned_at
    from public.user_achievements a
    join public.users u on u.id = a.user_id
  ) t;

  return result;
end;
$$;

revoke all on function public.admin_achievements_list(text) from public;
grant execute on function public.admin_achievements_list(text) to anon, authenticated;

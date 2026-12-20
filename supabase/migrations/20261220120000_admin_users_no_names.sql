-- Admin dashboard: the Users tab no longer receives first and last names (2026-12-20, owner's call).
-- Same function as 20261213130000_admin_users_tab.sql without p.first_name / p.last_name.
-- Still excludes email, password material, tokens and push tokens.

create or replace function public.admin_users_list(p_password text)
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

  select coalesce(jsonb_agg(row_to_json(t) order by t.created_at desc), '[]'::jsonb)
  into result
  from (
    select
      u.id,
      u.username,
      u.display_name,
      u.role,
      u.is_private,
      u.created_at,
      p.age_range,
      p.grade,
      p.school,
      p.area,
      p.activity_types,
      p.interest_topics,
      p.interest_other,
      p.completed_at
    from public.users u
    left join public.user_preferences p on p.user_id = u.id
  ) t;

  return result;
end;
$$;

revoke all on function public.admin_users_list(text) from public;
grant execute on function public.admin_users_list(text) to anon, authenticated;

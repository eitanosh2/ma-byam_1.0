-- Admin dashboard framework (docs/admin/). Shared-link access: one dashboard password, stored only as a bcrypt hash.
-- The hash is set by hand in the SQL editor (never committed). The summary returns aggregates only, no names or per-user rows.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.dashboard_access (
  id int primary key default 1 check (id = 1),
  pass_hash text not null
);
alter table public.dashboard_access enable row level security;
-- no policies and no grants: nothing in the API can read or write it; only the SQL editor (owner) can.
revoke all on public.dashboard_access from public, anon, authenticated;

-- Framework placeholder: returns the envelope the page renders. Metric panels are added later.
create or replace function public.admin_dashboard_summary(p_password text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  ok boolean;
begin
  select exists (
    select 1 from public.dashboard_access
    where id = 1 and pass_hash = extensions.crypt(coalesce(p_password, ''), pass_hash)
  ) into ok;
  if not coalesce(ok, false) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object('generated_at', now(), 'panels', '[]'::jsonb);
end;
$$;

revoke all on function public.admin_dashboard_summary(text) from public;
grant execute on function public.admin_dashboard_summary(text) to anon, authenticated;

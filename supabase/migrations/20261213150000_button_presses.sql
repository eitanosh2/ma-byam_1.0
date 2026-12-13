-- Button presses: every press of a button in the app by a signed-in account (guests are never recorded,
-- like the rest of guest mode). Written in batches by app-native/src/lib/track.ts; read only by the admin
-- dashboard (docs/admin/) through the two password-checked functions below.

create table if not exists public.button_presses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  label text not null default '' check (char_length(label) <= 80),   -- the button's text or accessibility label
  source text not null default '' check (char_length(source) <= 60), -- the app file the button is drawn in
  screen text not null default '' check (char_length(screen) <= 40), -- the app screen it was pressed on
  pressed_at timestamptz not null default now()
);
create index if not exists button_presses_pressed_at_idx on public.button_presses (pressed_at desc);

alter table public.button_presses enable row level security;
-- An account writes only its own presses and reads none back.
create policy button_presses_insert_own on public.button_presses
  for insert to authenticated with check (auth.uid() = user_id);
grant insert on public.button_presses to authenticated;

-- Shared dashboard password check, used by both functions below.
create or replace function public.dashboard_password_ok(p_password text)
returns boolean
language sql
stable
security definer
set search_path = public, extensions
as $$
  select exists (
    select 1 from public.dashboard_access
    where id = 1 and pass_hash = extensions.crypt(coalesce(p_password, ''), pass_hash)
  );
$$;
revoke all on function public.dashboard_password_ok(text) from public, anon, authenticated;

-- Raw: the most recent presses with who pressed them.
create or replace function public.admin_button_presses_list(p_password text, p_limit int default 2000)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  result jsonb;
begin
  if not public.dashboard_password_ok(p_password) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(row_to_json(t) order by t.pressed_at desc), '[]'::jsonb)
  into result
  from (
    select u.display_name, u.username, b.label, b.source, b.screen, b.pressed_at
    from public.button_presses b
    join public.users u on u.id = b.user_id
    order by b.pressed_at desc
    limit greatest(1, least(coalesce(p_limit, 2000), 10000))
  ) t;
  return result;
end;
$$;

-- Statistics over every press ever recorded (not just the raw list's latest rows).
create or replace function public.admin_button_presses_stats(p_password text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
begin
  if not public.dashboard_password_ok(p_password) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'total', (select count(*) from public.button_presses),
    'users', (select count(distinct user_id) from public.button_presses),
    'today', (select count(*) from public.button_presses where pressed_at >= date_trunc('day', now())),
    'buttons', coalesce((
      select jsonb_agg(jsonb_build_object('label', label, 'source', source, 'n', n, 'users', users) order by n desc)
      from (
        select label, source, count(*) as n, count(distinct user_id) as users
        from public.button_presses group by label, source order by count(*) desc limit 100
      ) x), '[]'::jsonb),
    'screens', coalesce((
      select jsonb_agg(jsonb_build_object('screen', screen, 'n', n) order by n desc)
      from (select screen, count(*) as n from public.button_presses group by screen) x), '[]'::jsonb),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('day', day, 'n', n) order by day)
      from (
        select (pressed_at at time zone 'Asia/Jerusalem')::date as day, count(*) as n
        from public.button_presses
        where pressed_at >= now() - interval '30 days'
        group by 1
      ) x), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.admin_button_presses_list(text, int) from public;
revoke all on function public.admin_button_presses_stats(text) from public;
grant execute on function public.admin_button_presses_list(text, int) to anon, authenticated;
grant execute on function public.admin_button_presses_stats(text) to anon, authenticated;

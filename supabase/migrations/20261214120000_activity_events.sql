-- Activity events (2026-12-14, owner's request): how many times each activity was opened, saved, shared to an
-- outside app, sent to a private chat, sent to a crew, and how many times its sign-up button was pressed.
-- Only the action is recorded: never who it was sent to, and nothing about the chat or crew.
-- Signed-in accounts only (guests are never recorded, like button_presses). Written in batches by
-- app-native/src/lib/track.ts; read only by the admin dashboard through the password-checked function below.

create table if not exists public.activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  activity_id uuid not null references public.activities (id) on delete cascade,
  kind text not null check (kind in ('open', 'favorite', 'share_external', 'send_chat', 'send_crew', 'register')),
  at timestamptz not null default now()
);
create index if not exists activity_events_activity_idx on public.activity_events (activity_id, kind);
create index if not exists activity_events_at_idx on public.activity_events (at desc);

alter table public.activity_events enable row level security;
-- An account writes only its own events and reads none back.
create policy activity_events_insert_own on public.activity_events
  for insert to authenticated with check (auth.uid() = user_id);
grant insert on public.activity_events to authenticated;

-- Per activity: a count of each kind (and how many different accounts did it), plus daily totals.
-- Every activity is listed, including ones with no events yet, so a zero is visible as a zero.
create or replace function public.admin_activity_events_stats(p_password text)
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
    'totals', coalesce((
      select jsonb_object_agg(kind, n) from (select kind, count(*) as n from public.activity_events group by kind) x
    ), '{}'::jsonb),
    'users', (select count(distinct user_id) from public.activity_events),
    'activities', coalesce((
      select jsonb_agg(row_to_json(t) order by t.opens desc, t.title)
      from (
        select a.id, a.title, a.category, a.activity_type, a.is_published,
          count(e.id) filter (where e.kind = 'open')           as opens,
          count(distinct e.user_id) filter (where e.kind = 'open') as open_users,
          count(e.id) filter (where e.kind = 'favorite')       as favorites,
          count(e.id) filter (where e.kind = 'share_external') as shares,
          count(e.id) filter (where e.kind = 'send_chat')      as chats,
          count(e.id) filter (where e.kind = 'send_crew')      as crews,
          count(e.id) filter (where e.kind = 'register')       as registers,
          count(distinct e.user_id) filter (where e.kind = 'register') as register_users,
          (select count(*) from public.favorites f where f.activity_id = a.id) as saved_now
        from public.activities a
        left join public.activity_events e on e.activity_id = a.id
        group by a.id
      ) t), '[]'::jsonb),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('day', day, 'kind', kind, 'n', n) order by day)
      from (
        select (at at time zone 'Asia/Jerusalem')::date as day, kind, count(*) as n
        from public.activity_events
        where at >= now() - interval '30 days'
        group by 1, 2
      ) x), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.admin_activity_events_stats(text) from public;
grant execute on function public.admin_activity_events_stats(text) to anon, authenticated;

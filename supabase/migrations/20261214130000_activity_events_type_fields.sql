-- The dashboard's categories table groups activities by type the way the app's Home does (typeGroupOf() in
-- app-native/src/lib/app.ts), which falls back on item_kind and schedule_type when activity_type is empty,
-- so the per-activity rows now carry those two as well. Nothing else changes.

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
        select a.id, a.title, a.category, a.activity_type, a.item_kind, a.schedule_type, a.is_published,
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

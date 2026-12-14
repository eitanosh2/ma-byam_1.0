-- Button names (2026-12-14, owner's request): every press now records the button's name as
-- <screen>_<action>, e.g. welcome_login (app-native/src/lib/track.ts, buttonName()). Presses recorded before
-- this have an empty name. The dashboard's statistics group by the name.

alter table public.button_presses
  add column if not exists button text not null default '' check (char_length(button) <= 80);
create index if not exists button_presses_button_idx on public.button_presses (button);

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
    select u.display_name, u.username, b.button, b.label, b.source, b.screen, b.pressed_at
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
      select jsonb_agg(jsonb_build_object('button', button, 'label', label, 'source', source, 'n', n, 'users', users) order by n desc)
      from (
        -- named presses group by name (one name can show several labels, e.g. one per activity);
        -- presses recorded before names existed group by label and file as before
        select button, min(label) as label, min(source) as source, count(*) as n, count(distinct user_id) as users
        from public.button_presses where button <> '' group by button
        union all
        select '' as button, label, source, count(*) as n, count(distinct user_id) as users
        from public.button_presses where button = '' group by label, source
        order by n desc limit 300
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


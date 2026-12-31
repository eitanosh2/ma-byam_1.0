-- The owner's task list of 2026-12-31: "I want a friend", "did you sign up?", the contact form, first place in points,
-- alerts on repeated failed log-ins, and the numbers the dashboard was missing.
--
-- The app works before and after this is applied: whatever is missing is simply not shown.

-- ================================================================ 1. "I want a friend"
-- Nobody sees the mark by itself. Only when two friends (approved in both directions) both have it does each hear of the other.
alter table public.user_actions drop constraint if exists user_actions_kind_check;
alter table public.user_actions add constraint user_actions_kind_check check (kind in ('map', 'share', 'went', 'going', 'buddy'));

create function public.buddy_matches() returns table (activity_id text, id uuid, username text, display_name text, avatar_url text, is_private boolean, at timestamptz)
language sql stable security definer set search_path = '' as $$
  select mine.ref, u.id, u.username::text, u.display_name::text, u.avatar_url::text, u.is_private, greatest(mine.at, theirs.at)
  from public.user_actions mine
  join public.user_actions theirs on theirs.kind = 'buddy' and theirs.ref = mine.ref and theirs.user_id <> mine.user_id
  join public.users u on u.id = theirs.user_id
  where mine.user_id = auth.uid() and mine.kind = 'buddy' and public.are_friends(mine.user_id, theirs.user_id) and not public.blocked_between(mine.user_id, theirs.user_id) $$;

create function public.push_buddy_match() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.notify_push(
    array(select o.user_id from public.user_actions o where o.kind = 'buddy' and o.ref = new.ref and o.user_id <> new.user_id
      and public.are_friends(new.user_id, o.user_id) and not public.blocked_between(new.user_id, o.user_id)),
    'follows', 'buddyMatch', jsonb_build_object('who', public.shown_name(new.user_id), 'title', a.title),
    jsonb_build_object('screen', 'detail', 'params', jsonb_build_object('id', a.id)), 'buddy:' || new.user_id || ':' || new.ref)
  from public.activities a where a.id::text = new.ref and a.is_published;
  return null;
end $$;
create trigger push_buddy_match after insert on public.user_actions for each row when (new.kind = 'buddy') execute function public.push_buddy_match();

-- ================================================================ 2. "did you sign up?"
-- Asked two days after the activity first met since the person showed interest (pressed the sign-up button, "I'm interested"
-- or "I want a friend"). The answer is the person's own word, not a registration.
create table public.signup_answers (
  user_id uuid not null references public.users(id) on delete cascade,
  activity_id uuid not null references public.activities(id) on delete cascade,
  signed_up boolean not null,
  at timestamptz not null default now(),
  primary key (user_id, activity_id)
);
create index signup_answers_activity_idx on public.signup_answers(activity_id);
alter table public.signup_answers enable row level security;
create policy signup_answers_own on public.signup_answers for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke all on public.signup_answers from public, anon, authenticated;
grant select, insert, update on public.signup_answers to authenticated;
grant select, insert, update, delete on public.signup_answers to service_role;

-- Everyone who is due the question on p_day, for one account or (null) for all. Not asked about something older than three weeks.
create function public.signup_questions_due(p_day date, p_user uuid default null) returns table (user_id uuid, activity_id uuid, title text)
language sql stable security definer set search_path = '' as $$
  with marks as (
    select e.user_id, e.activity_id::text as ref, min(e.at) as at from public.activity_events e
      where e.kind = 'register' and (p_user is null or e.user_id = p_user) group by 1, 2
    union all select g.user_id, g.ref, g.at from public.user_actions g where g.kind in ('going', 'buddy') and (p_user is null or g.user_id = p_user)),
  since as (select m.user_id, m.ref, (min(m.at) at time zone 'Asia/Jerusalem')::date as day from marks m group by 1, 2),
  met as (
    select s.user_id, a.id, a.title, case when a.schedule_type::text = 'recurring'
      then (select min(d)::date from generate_series(greatest(s.day, coalesce(a.start_date, s.day)), greatest(s.day, coalesce(a.start_date, s.day)) + 13, interval '1 day') d where public.activity_on(a, d::date))
      else a.start_date end as first_day
    from since s join public.activities a on a.id::text = s.ref
    where coalesce(a.activity_type::text, '') not in ('job', 'volunteer') and a.status::text not in ('cancelled', 'postponed') and a.hidden_reason is null)
  select m.user_id, m.id, m.title::text from met m
  where p_day between m.first_day + 2 and m.first_day + 21
    and not exists (select 1 from public.signup_answers x where x.user_id = m.user_id and x.activity_id = m.id)
  order by m.first_day $$;

create function public.my_signup_questions() returns table (activity_id uuid, title text) language sql stable security definer set search_path = '' as $$
  select q.activity_id, q.title from public.signup_questions_due((now() at time zone 'Asia/Jerusalem')::date, auth.uid()) q where auth.uid() is not null limit 10 $$;

create function public.push_signup_questions(p_now timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare t timestamp := p_now at time zone 'Asia/Jerusalem'; r record;
begin
  if extract(hour from t) not in (17, 21) then return; end if;
  for r in select q.activity_id, q.title, array_agg(q.user_id) as who from public.signup_questions_due(t::date) q group by 1, 2 loop
    perform public.notify_push(r.who, 'saved', 'signupAsk', jsonb_build_object('title', r.title), jsonb_build_object('screen', 'home'), 'signup:' || r.activity_id);
  end loop;
end $$;
select cron.schedule('push-signup-questions', '10 * * * *', 'select public.push_signup_questions()');

-- ================================================================ 3. the contact form
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  kind text not null check (kind in ('bug', 'question', 'idea', 'other')),
  body text not null check (length(btrim(body)) between 3 and 1000),
  reply_to text check (length(reply_to) <= 100),
  device text check (length(device) <= 200),
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.contact_messages enable row level security; -- no policies: the functions only
revoke all on public.contact_messages from public, anon, authenticated;
grant select, insert, update, delete on public.contact_messages to service_role;

create function public.send_contact(p_kind text, p_body text, p_reply_to text default null, p_device text default null) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  if (select count(*) from public.contact_messages where user_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then raise exception 'too many messages'; end if;
  insert into public.contact_messages (user_id, kind, body, reply_to, device) values (auth.uid(), p_kind, btrim(left(p_body, 1000)), nullif(btrim(left(p_reply_to, 100)), ''), left(p_device, 200));
end $$;

-- ================================================================ 4. what is used: filters, pages, invitations
create table public.usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  kind text not null check (kind in ('filter', 'view', 'invite')),
  name text not null check (length(name) between 1 and 40),  -- the filter, the page, or where the invitation leads
  value text check (length(value) <= 80),                    -- what was chosen, or which list
  seconds int check (seconds between 0 and 3600),            -- views: how long the page was in front
  at timestamptz not null default now()
);
create index usage_events_user_idx on public.usage_events(user_id);
create index usage_events_kind_idx on public.usage_events(kind, at desc);
alter table public.usage_events enable row level security;
create policy usage_events_insert_own on public.usage_events for insert to authenticated with check (auth.uid() = user_id);
revoke all on public.usage_events from public, anon, authenticated;
grant insert on public.usage_events to authenticated;
grant select, insert, update, delete on public.usage_events to service_role;

-- ================================================================ 5. first place
-- Points as in the app (achDefs.ts): a level is worth 10, 25 or 50, a one-time achievement 20, a secret one 30. Change both together.
create function public.achievement_points(p_key text) returns int language sql immutable set search_path = '' as $$
  select case
    when p_key like '%\_gold' then 50 when p_key like '%\_silver' then 25
    when p_key in ('night_owl', 'early_bird', 'last_minute', 'quick') then 30
    when p_key in ('three_in_week', 'deep_dive', 'outside_comfort', 'know_place', 'weekend_plan', 'open_door', 'widen_circle', 'beyond_bubble', 'same_mind', 'crew_founder',
      'first_voice', 'went_variety', 'went_crew', 'went_review', 'face_to_name', 'full_picture', 'changed', 'organized', 'daily') then 20
    when p_key in ('first_save', 'bargain', 'curious', 'city_walk', 'map_explorer', 'streak', 'weekly', 'not_alone', 'crew', 'crew_plan', 'chatter', 'sharer', 'inviter', 'reviewer', 'went') then 10
    else 0 end $$;

-- Only the first place, and my own points and place. Test accounts don't compete. Whoever got there first wins a tie.
create function public.points_leader() returns jsonb language sql stable security definer set search_path = '' as $$
  with totals as (
    select a.user_id, sum(public.achievement_points(a.key))::int as points, max(a.earned_at) as since from public.user_achievements a
    where not exists (select 1 from public.test_accounts t where t.user_id = a.user_id) group by 1),
  ranked as (select *, row_number() over (order by points desc, since, user_id) as place from totals where points > 0)
  select case when auth.uid() is null then null else jsonb_build_object(
    'first', (select jsonb_build_object('id', r.user_id, 'name', case when public.blocked_between(auth.uid(), r.user_id) then null else public.shown_name(r.user_id) end, 'points', r.points, 'me', r.user_id = auth.uid())
      from ranked r where r.place = 1),
    'mine', (select jsonb_build_object('place', r.place, 'points', r.points) from ranked r where r.user_id = auth.uid())) end $$;

-- ================================================================ 6. repeated failed log-ins
-- Reported by the app after a log-in it was refused. A script that goes straight to the sign-in address is not seen here
-- (that needs Supabase's own log, or its password hook, which is not in the free plan); Supabase's limit per address does hold it back.
create table public.login_failures (
  id bigint generated always as identity primary key,
  username text not null check (length(username) <= 40),
  source text,                 -- a scrambled network address: tells sources apart, says nothing about who
  at timestamptz not null default now()
);
create index login_failures_at_idx on public.login_failures(at desc);
create index login_failures_name_idx on public.login_failures(lower(username), at desc);
alter table public.login_failures enable row level security; -- no policies: the functions only
revoke all on public.login_failures from public, anon, authenticated;
grant select, insert, update, delete on public.login_failures to service_role;

create function public.report_failed_login(p_username text) returns void language plpgsql security definer set search_path = '' as $$
declare h jsonb; ip text; src text; who text := left(btrim(coalesce(p_username, '')), 40); same_name int; same_source int;
begin
  if who = '' or (select count(*) from public.login_failures where at > now() - interval '1 hour') >= 1000 then return; end if; -- a flood fills nothing
  begin h := nullif(current_setting('request.headers', true), '')::jsonb; exception when others then h := null; end;
  ip := coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1));
  if ip <> '' then src := left(md5(ip || coalesce((select decrypted_secret from vault.decrypted_secrets where name = 'push_secret'), '')), 10); end if;
  insert into public.login_failures (username, source) values (who, src);
  select count(*) filter (where lower(username) = lower(who)), count(*) filter (where source = src) into same_name, same_source
    from public.login_failures where at > now() - interval '15 minutes';
  if same_name >= 5 or same_source >= 15 then
    perform public.notify_push(array(select id from public.users where role::text = 'admin'), 'security', 'loginAlert',
      jsonb_build_object('who', who, 'n', greatest(same_name, same_source)), jsonb_build_object('screen', 'home'),
      'login:' || case when same_name >= 5 then lower(who) else src end, interval '1 hour');
  end if;
end $$;

-- Kept a month.
create function public.forget_login_failures() returns void language sql security definer set search_path = '' as $$
  delete from public.login_failures where at < now() - interval '30 days' $$;
select cron.schedule('forget-login-failures', '25 1 * * *', 'select public.forget_login_failures()');

-- ================================================================ 7. the dashboard
create function public.admin_security(p_password text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.dashboard_password_ok(p_password) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'alerts', coalesce((select jsonb_agg(row_to_json(x) order by x.last desc) from (
      select 'name' as by, min(username) as what, count(*) as n, count(distinct source) as others, max(at) as last, max(at) > now() - interval '15 minutes' as now
        from public.login_failures where at > now() - interval '24 hours' group by lower(username), floor(extract(epoch from at) / 900) having count(*) >= 5
      union all
      select 'source', source, count(*), count(distinct lower(username)), max(at), max(at) > now() - interval '15 minutes'
        from public.login_failures where at > now() - interval '24 hours' and source is not null group by source, floor(extract(epoch from at) / 900) having count(*) >= 15) x), '[]'),
    'recent', coalesce((select jsonb_agg(row_to_json(x) order by x.at desc) from (
      select f.username, f.source, f.at, exists (select 1 from public.users u where lower(u.username) = lower(f.username)) as known from public.login_failures f order by f.at desc limit 200) x), '[]'));
end $$;

create function public.admin_contact_list(p_password text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.dashboard_password_ok(p_password) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(row_to_json(x)) from (
    select c.id, c.kind, c.body, c.reply_to, c.device, c.created_at, c.handled_at, u.username from public.contact_messages c left join public.users u on u.id = c.user_id
    order by (c.handled_at is not null), c.created_at desc limit 300) x), '[]');
end $$;
create function public.admin_contact_handled(p_password text, p_id uuid, p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.dashboard_password_ok(p_password) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.contact_messages set handled_at = case when p_on then now() end where id = p_id;
end $$;

-- Real accounts only, like the trial tab.
create function public.admin_usage_stats(p_password text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.dashboard_password_ok(p_password) then raise exception 'forbidden' using errcode = '42501'; end if;
  return (with real as materialized (select u.id, u.username::text as username from public.users u where not exists (select 1 from public.test_accounts t where t.user_id = u.id)),
  used as materialized (select e.* from public.usage_events e join real r on r.id = e.user_id),
  marks as materialized (select a.user_id, a.kind, a.ref from public.user_actions a join real r on r.id = a.user_id where a.kind in ('going', 'buddy', 'went')),
  presses as materialized (select e.user_id, e.activity_id::text as ref from public.activity_events e join real r on r.id = e.user_id where e.kind = 'register'),
  answers as materialized (select s.user_id, s.activity_id, s.signed_up, s.at from public.signup_answers s join real r on r.id = s.user_id)
  select jsonb_build_object(
    'accounts', (select count(*) from real),
    'filters', coalesce((select jsonb_agg(row_to_json(x) order by x.n desc) from (select name, value, count(*) as n, count(distinct user_id) as people from used where kind = 'filter' group by 1, 2 order by 3 desc limit 100) x), '[]'),
    'views', coalesce((select jsonb_agg(row_to_json(x) order by x.n desc) from (select name, value, count(*) as n, count(distinct user_id) as people, round(avg(seconds)) as avg_seconds,
      percentile_cont(0.5) within group (order by seconds) as mid_seconds, sum(seconds) as total_seconds from used where kind = 'view' group by 1, 2 order by 3 desc limit 100) x), '[]'),
    'invites', coalesce((select jsonb_agg(row_to_json(x) order by x.n desc) from (select name, count(*) as n, count(distinct user_id) as people from used where kind = 'invite' group by 1) x), '[]'),
    'inviters', coalesce((select jsonb_agg(row_to_json(x) order by x.n desc) from (select r.username, count(*) as n from used e join real r on r.id = e.user_id where e.kind = 'invite' group by 1 order by 2 desc limit 20) x), '[]'),
    'interest', coalesce((select jsonb_agg(row_to_json(x) order by x.interested desc, x.title) from (
      select a.id, a.title,
        (select count(distinct m.user_id) from marks m where m.ref = a.id::text and m.kind in ('going', 'buddy')) as interested,
        (select count(*) from marks m where m.ref = a.id::text and m.kind = 'buddy') as buddy,
        (select count(distinct p.user_id) from presses p where p.ref = a.id::text) as pressed,
        (select count(*) from answers s where s.activity_id = a.id and s.signed_up) as said_yes,
        (select count(*) from answers s where s.activity_id = a.id and not s.signed_up) as said_no,
        (select count(*) from marks m where m.ref = a.id::text and m.kind = 'went') as went
      from public.activities a where a.id::text in (select ref from marks union select ref from presses union select activity_id::text from answers)) x), '[]'),
    'answers', coalesce((select jsonb_agg(row_to_json(x) order by x.at desc) from (select r.username, a.title, s.signed_up, s.at from answers s join real r on r.id = s.user_id join public.activities a on a.id = s.activity_id order by s.at desc limit 1000) x), '[]'),
    -- one row per account: who they are by their own answers, and what they did about signing up
    'people', coalesce((select jsonb_agg(row_to_json(x) order by x.pressed desc, x.username) from (
      select r.username, p.age_range, p.grade, p.area, p.school,
        (select count(distinct m.ref) from marks m where m.user_id = r.id and m.kind in ('going', 'buddy')) as interested,
        (select count(distinct q.ref) from presses q where q.user_id = r.id) as pressed,
        (select count(*) from answers s where s.user_id = r.id and s.signed_up) as said_yes,
        (select count(*) from answers s where s.user_id = r.id and not s.signed_up) as said_no,
        (select count(*) from marks m where m.user_id = r.id and m.kind = 'went') as went
      from real r left join public.user_preferences p on p.user_id = r.id) x), '[]')));
end $$;

-- ================================================================ who may call what
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in (
    'buddy_matches', 'push_buddy_match', 'signup_questions_due', 'my_signup_questions', 'push_signup_questions', 'send_contact', 'achievement_points', 'points_leader',
    'report_failed_login', 'forget_login_failures', 'admin_security', 'admin_contact_list', 'admin_contact_handled', 'admin_usage_stats') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname in ('buddy_matches', 'my_signup_questions', 'send_contact', 'points_leader') then
      execute format('grant execute on function %s to authenticated', f.sig);
    elsif f.proname = 'report_failed_login' or f.proname like 'admin\_%' then
      execute format('grant execute on function %s to anon, authenticated', f.sig); -- admin_*: each checks the dashboard password
    end if;
  end loop;
end $$;

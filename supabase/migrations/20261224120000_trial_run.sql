-- The trial run (2026-12-24): wrong listings, "going" and "I was there" between friends, credit for every shared link,
-- blocking, reporting, leaving chats, deleting an account, reminders that work with the app closed, and trial numbers.
--
-- The app works before and after this is applied: whatever is missing is simply not shown.

-- ================================================================ 1. listings
-- hidden_reason: a person decided this listing must not be shown. The collector may write the row again every week;
-- the trigger keeps it hidden, and only clearing hidden_reason lets it back.
alter table public.activities add column if not exists hidden_reason text;

create function public.activities_keep_hidden() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.hidden_reason is not null then new.is_published := false; end if;
  return new;
end $$;
create trigger activities_keep_hidden before insert or update on public.activities for each row execute function public.activities_keep_hidden();

update public.activities set hidden_reason = 'signup page says the class does not exist (2026-12-24)' where id in (
  'ae2e4226-206b-4028-959a-d179836922c2', '854481a6-ffb4-4b8f-8493-94de269c6095', 'a4d4c6ad-261d-4aa7-96c9-ba4c3b42c4ea');
update public.activities set hidden_reason = 'not for ages 12-18 according to its signup page (2026-12-24)' where id in (
  'bde796c3-2b80-4307-aeea-c0a77114cc28', '76e697ba-c549-4944-9ad1-75c4eb5be661', 'e1423010-4a26-489f-8238-e8b2a1de7475',
  'f938e3e7-c7cb-48d7-92d5-a5efb65d2d68', 'c9d64234-4ae8-4f9f-b224-df116e93b3c6');
update public.activities set hidden_reason = 'ended 2026-12-09' where id = '6c925664-3f0e-40d1-8dd6-776e610a95a4';
-- Jazz for grades 7-9 in Ramot still runs; the center moved it to a new page. Its page is also its key for the collector.
update public.activities set
    registration_url = 'https://www.hugim.org.il/HugimWeb.dll?FromMatnasSite=1&KodMatnas=187&HugIndexNo=2076&HugSerialNo=0&KvutsaNo=3',
    source_url = 'https://www.ramotalon.org.il/page.php?type=hug&id=1661104'
  where id = 'be18ca9b-60ab-454f-97c8-61e2fd70ec0a'
    and not exists (select 1 from public.activities where source_url = 'https://www.ramotalon.org.il/page.php?type=hug&id=1661104');

-- What is over: marked ended the next day, and taken off a week later, so whoever went can still open it and say so.
create function public.retire_ended_activities() returns void language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Jerusalem')::date;
begin
  update public.activities set status = 'ended'
    where is_published and status::text in ('open', 'full') and coalesce(end_date, case when schedule_type::text = 'one_time' then start_date end) < today;
  update public.activities set is_published = false
    where is_published and status::text = 'ended' and coalesce(end_date, case when schedule_type::text = 'one_time' then start_date end) < today - 7;
end $$;
select cron.schedule('retire-ended-activities', '15 1 * * *', 'select public.retire_ended_activities()');

-- ================================================================ 2. blocking
create table public.user_blocks (
  blocker_id uuid not null references public.users(id) on delete cascade,
  blocked_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index user_blocks_blocked_idx on public.user_blocks(blocked_id);
alter table public.user_blocks enable row level security; -- no policies: the functions below only
revoke all on public.user_blocks from public, anon, authenticated;
grant select, insert, update, delete on public.user_blocks to service_role;

create function public.blocked_between(a uuid, b uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)) $$;
-- Did this person block me? Only ever answers about the caller.
create function public.blocked_me(p_user uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_blocks where blocker_id = p_user and blocked_id = auth.uid()) $$;

-- Blocking ends following in both directions. The other person is not told.
create function public.block_user(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_user is null or p_user = auth.uid() then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.user_blocks (blocker_id, blocked_id) values (auth.uid(), p_user) on conflict do nothing;
  delete from public.follows where (follower_id = auth.uid() and followee_id = p_user) or (follower_id = p_user and followee_id = auth.uid());
end $$;
create function public.unblock_user(p_user uuid) returns void language sql security definer set search_path = '' as $$
  delete from public.user_blocks where blocker_id = auth.uid() and blocked_id = p_user $$;
create function public.my_blocks() returns table (id uuid, username text, display_name text) language sql stable security definer set search_path = '' as $$
  select u.id, u.username::text, u.display_name::text from public.user_blocks b join public.users u on u.id = b.blocked_id where b.blocker_id = auth.uid() order by b.created_at desc $$;

create function public.follows_not_blocked() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.blocked_between(new.follower_id, new.followee_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  return new;
end $$;
create trigger follows_not_blocked before insert or update on public.follows for each row execute function public.follows_not_blocked();

-- Whoever I blocked no longer finds me, my saves or my achievements.
create policy users_hide_from_blocked on public.users as restrictive for select to authenticated using (not public.blocked_me(id));
create policy favorites_hide_from_blocked on public.favorites as restrictive for select to authenticated using (not public.blocked_me(user_id));
create policy achievements_hide_from_blocked on public.user_achievements as restrictive for select to authenticated using (not public.blocked_me(user_id));

-- ================================================================ 3. "going" and "I was there"
-- Marks people make themselves. Friends (approved in both directions) see each other's, through friends_attendance() only.
alter table public.user_actions drop constraint if exists user_actions_kind_check;
alter table public.user_actions add constraint user_actions_kind_check check (kind in ('map', 'share', 'went', 'going'));

create function public.friends_attendance() returns table (activity_id text, kind text, id uuid, username text, display_name text, avatar_url text, is_private boolean)
language sql stable security definer set search_path = '' as $$
  select a.ref, a.kind, u.id, u.username::text, u.display_name::text, u.avatar_url::text, u.is_private
  from public.follows f
  join public.follows g on g.follower_id = f.followee_id and g.followee_id = f.follower_id and g.status = 'accepted'
  join public.user_actions a on a.user_id = f.followee_id and a.kind in ('going', 'went')
  join public.users u on u.id = f.followee_id
  where f.follower_id = auth.uid() and f.status = 'accepted'
  order by a.at desc $$;

-- ================================================================ 4. who brought whom
alter table public.users add column if not exists invited_via text check (invited_via in ('app', 'activity', 'crew'));

-- As before, and also lets an inviter's account be deleted (the reference is then cleared by the database).
create or replace function public.users_invited_by_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.invited_by is distinct from old.invited_by then
    if new.invited_by is null and not exists (select 1 from public.users where id = old.invited_by) then return new; end if;
    if old.invited_by is not null then raise exception 'invited_by is already set'; end if;
    if new.invited_by = new.id then raise exception 'an account cannot invite itself'; end if;
    if new.created_at < now() - interval '1 day' then raise exception 'an inviter can only be set right after signing up'; end if;
  end if;
  return new;
end $$;

drop function public.claim_inviter(text);
create function public.claim_inviter(p_username text, p_via text default 'app') returns void language plpgsql security definer set search_path = '' as $$
declare inviter uuid;
begin
  select id into inviter from public.users where lower(username) = lower(p_username);
  if inviter is null or inviter = auth.uid() then return; end if;
  update public.users set invited_by = inviter, invited_via = case when p_via in ('app', 'activity', 'crew') then p_via else 'app' end
    where id = auth.uid() and invited_by is null;
  if found then
    perform public.notify_push(array[inviter], 'follows', 'inviteJoined', jsonb_build_object('who', public.shown_name(auth.uid())),
      jsonb_build_object('screen', 'otherProfile', 'params', jsonb_build_object('userId', auth.uid())), 'joined:' || auth.uid());
  end if;
end $$;
-- Who joined through my links, for the notification in the app.
create function public.my_invited() returns table (id uuid, username text, display_name text, at timestamptz) language sql stable security definer set search_path = '' as $$
  select id, username::text, display_name::text, created_at from public.users where invited_by = auth.uid() order by created_at desc limit 50 $$;

-- ================================================================ 5. chats: leaving, and blocked people
alter table public.chat_members add column if not exists left_at timestamptz;

create or replace function public.is_chat_member(p_chat text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.chat_members where chat_id = p_chat and user_id = auth.uid() and left_at is null) $$;
-- In a chat of two, nobody writes to someone who left or where one blocked the other.
create function public.can_write_chat(p_chat text) returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_chat_member(p_chat) and ((select count(*) from public.chat_members where chat_id = p_chat) > 2
    or exists (select 1 from public.chat_members where chat_id = p_chat and user_id <> auth.uid() and left_at is null and not public.blocked_between(auth.uid(), user_id))) $$;
drop policy chat_messages_add on public.chat_messages;
create policy chat_messages_add on public.chat_messages for insert to authenticated with check (author = auth.uid() and public.can_write_chat(chat_id));

create function public.chat_leave(p_chat text) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.chat_members set left_at = now() where chat_id = p_chat and user_id = auth.uid() and left_at is null;
  if not exists (select 1 from public.chat_members where chat_id = p_chat and left_at is null) then delete from public.chats where id = p_chat; end if;
end $$;

create or replace function public.chat_open(p_users uuid[]) returns text language plpgsql security definer set search_path = '' as $$
declare ids uuid[]; cid text;
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  select array_agg(x order by x::text collate "C") into ids from (select distinct unnest(p_users || auth.uid()) as x) t;
  if array_length(ids, 1) not between 2 and 20 then raise exception 'size'; end if;
  cid := array_to_string(ids, '_');
  if public.is_chat_member(cid) then return cid; end if;
  if exists (select 1 from unnest(ids) x where x <> auth.uid() and not public.are_friends(auth.uid(), x)) then raise exception 'friends only' using errcode = '42501'; end if;
  if exists (select 1 from unnest(ids) x join unnest(ids) y on x < y where public.blocked_between(x, y)) then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.chats (id) values (cid) on conflict do nothing;
  insert into public.chat_members (chat_id, user_id) select cid, unnest(ids) on conflict do nothing;
  update public.chat_members set left_at = null where chat_id = cid and user_id = auth.uid(); -- only whoever opens it comes back
  return cid;
end $$;

-- A link to a crew does not let in someone one of its admins blocked.
create or replace function public.crew_join(p_code text) returns text language plpgsql security definer set search_path = '' as $$
declare cid text;
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  select id into cid from public.crews where invite = p_code;
  if cid is null or exists (select 1 from public.crew_members m where m.crew_id = cid and m.is_admin and public.blocked_me(m.user_id)) then return null; end if;
  if public.is_crew_member(cid) then return cid; end if;
  if (select count(*) from public.crew_members where crew_id = cid) >= 100 then raise exception 'full'; end if;
  insert into public.crew_members (crew_id, user_id) values (cid, auth.uid()) on conflict (crew_id, user_id) do update set state = 'in', joined_at = now();
  perform public.crew_say(cid, 'חבר חדש בחבורה: ' || public.shown_name(auth.uid()));
  return cid;
end $$;

-- As before, with chats I left kept out and people who left marked.
create or replace function public.crew_state() returns jsonb language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as id),
  person as (select u.id, public.shown_name(u.id) as name, u.username, case when u.is_private then null else u.avatar_url end as avatar_url from public.users u)
  select jsonb_build_object(
    'crews', coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name, 'adminId', c.admin_id, 'picSig', md5(c.pic), 'createdAt', c.created_at, 'state', mm.state, 'joinedAt', mm.joined_at,
      'invite', case when mm.state = 'in' and mm.is_admin then c.invite end,
      'members', (select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'username', p.username, 'avatar_url', p.avatar_url, 'admin', m.is_admin, 'state', m.state) order by m.joined_at, m.user_id)
        from public.crew_members m join person p on p.id = m.user_id where m.crew_id = c.id),
      'events', case when mm.state = 'in' then (select jsonb_agg(to_jsonb(e) order by e.created_at desc) from public.crew_events e where e.crew_id = c.id) end,
      'answers', case when mm.state = 'in' then (select jsonb_agg(to_jsonb(a) - 'crew_id') from public.crew_answers a where a.crew_id = c.id) end,
      'messages', case when mm.state = 'in' then (select jsonb_agg(to_jsonb(x) - 'crew_id' order by x.at, x.created_at, x.id)
        from (select * from public.crew_messages g where g.crew_id = c.id order by g.at desc, g.created_at desc limit 500) x) end
      ) order by c.created_at desc)
      from public.crews c join public.crew_members mm on mm.crew_id = c.id and mm.user_id = (select id from me)), '[]'),
    'chats', coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'createdAt', c.created_at,
      'members', (select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'username', p.username, 'avatar_url', p.avatar_url, 'left', m.left_at is not null))
        from public.chat_members m join person p on p.id = m.user_id where m.chat_id = c.id),
      'messages', (select jsonb_agg(to_jsonb(x) - 'chat_id' order by x.at, x.created_at, x.id)
        from (select * from public.chat_messages g where g.chat_id = c.id order by g.at desc, g.created_at desc limit 300) x)))
      from public.chats c join public.chat_members mm on mm.chat_id = c.id and mm.user_id = (select id from me) and mm.left_at is null), '[]')) $$;

-- Nobody's phone rings for someone they blocked, or for a chat they left.
create or replace function public.others_in_crew(p_crew text, p_not uuid) returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(m.user_id), '{}') from public.crew_members m where m.crew_id = p_crew and m.state = 'in' and m.user_id is distinct from p_not
    and not exists (select 1 from public.user_blocks b where b.blocker_id = m.user_id and b.blocked_id = p_not) $$;
create or replace function public.push_chat_message() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.at < now() - interval '5 minutes' then return null; end if; -- history copied from a phone, not news
  perform public.notify_push(array(select m.user_id from public.chat_members m where m.chat_id = new.chat_id and m.user_id <> new.author and m.left_at is null
      and not exists (select 1 from public.user_blocks b where b.blocker_id = m.user_id and b.blocked_id = new.author)), 'chats', 'chatMessage',
    jsonb_build_object('who', public.shown_name(new.author), 'text', left(new.body, 120)),
    jsonb_build_object('screen', 'chat', 'params', jsonb_build_object('chatId', new.chat_id)), 'chat:' || new.chat_id, interval '1 minute', new.chat_id);
  return null;
end $$;

-- ================================================================ 6. reports
-- The text is copied by the database, not sent by the reporter, so it is what was really written, and it stays when the
-- message, or the account that wrote it, is deleted. Read only through the dashboard.
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.users(id) on delete set null,
  reported_id uuid references public.users(id) on delete set null,
  reported_name text,
  kind text not null check (kind in ('user', 'chat_message', 'crew_message', 'crew', 'review')),
  ref text not null check (length(ref) <= 80),
  reason text not null check (reason in ('bullying', 'sexual', 'threat', 'fake', 'spam', 'other')),
  note text check (length(note) <= 500),
  content text check (length(content) <= 2000),
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index reports_open_idx on public.reports(created_at desc) where handled_at is null;
alter table public.reports enable row level security; -- no policies: the functions only
revoke all on public.reports from public, anon, authenticated;
grant select, insert, update, delete on public.reports to service_role;

create function public.report_content(p_kind text, p_ref text, p_reason text, p_note text default null) returns void language plpgsql security definer set search_path = '' as $$
declare who uuid; words text;
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  if (select count(*) from public.reports where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then raise exception 'too many reports'; end if;
  if p_kind = 'user' then
    select id, concat_ws(' · ', '@' || username, display_name) into who, words from public.users where id::text = p_ref;
  elsif p_kind = 'chat_message' then
    select m.author, m.body into who, words from public.chat_messages m where m.id = p_ref and public.is_chat_member(m.chat_id);
  elsif p_kind = 'crew_message' then
    select m.author, m.body into who, words from public.crew_messages m where m.id = p_ref and m.author is not null and public.is_crew_member(m.crew_id);
  elsif p_kind = 'crew' then
    select c.admin_id, c.name into who, words from public.crews c where c.id = p_ref and public.in_crew_or_invited(c.id);
  elsif p_kind = 'review' then
    select r.user_id, r.body into who, words from public.activity_reviews r where r.id::text = p_ref;
  end if;
  if who is null or who = auth.uid() then raise exception 'nothing to report' using errcode = '22023'; end if;
  insert into public.reports (reporter_id, reported_id, reported_name, kind, ref, reason, note, content)
    values (auth.uid(), who, (select username from public.users where id = who), p_kind, p_ref, p_reason, nullif(btrim(left(p_note, 500)), ''), left(words, 2000));
end $$;

-- ================================================================ 7. deleting an account
-- Everything goes with it (the tables cascade). Crews are handed on first, because a crew's admin_id cascades too.
-- The app removes the account's pictures from storage before calling this.
create function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); names text[]; c record;
begin
  if me is null then raise exception 'sign in' using errcode = '42501'; end if;
  select array_remove(array[username::text, nullif(btrim(display_name), '')], null) into names from public.users where id = me;
  for c in select crew_id from public.crew_members where user_id = me loop
    perform public.crew_remove(c.crew_id, me);
    delete from public.crew_messages g using unnest(names) n where g.crew_id = c.crew_id and g.author is null
      and g.body in ('חבר חדש בחבורה: ' || n, 'נשלחה הזמנה ל' || n, 'חבר הוסר מהחבורה: ' || n, 'עזיבה: ' || n);
  end loop;
  delete from public.chats where id in (select chat_id from public.chat_members where user_id = me)
    and (select count(*) from public.chat_members m where m.chat_id = chats.id and m.user_id <> me and m.left_at is null) < 2;
  delete from auth.users where id = me;
end $$;

-- ================================================================ 8. reminders with the app closed
-- The day before something saved or marked "going", and "were you there?" after it. Runs hourly and acts at 17:00 and 21:00
-- in Jerusalem: whoever 17:00 was too early for (quiet Shabbat) gets it at 21:00. push_log keeps each to one.
create function public.activity_on(a public.activities, d date) returns boolean language sql immutable set search_path = '' as $$
  select case when a.schedule_type::text = 'recurring'
    then coalesce(extract(dow from d)::int = any(a.recurrence_days::int[]), false) and (a.start_date is null or a.start_date <= d) and (a.end_date is null or a.end_date >= d)
    else a.start_date is not distinct from d end $$;

create function public.push_activity_reminders(p_now timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare t timestamp := p_now at time zone 'Asia/Jerusalem'; today date := t::date; r record;
begin
  if extract(hour from t) not in (17, 21) then return; end if;
  for r in
    select a.id, a.title, x.going, array_agg(x.user_id) as who from public.activities a
    join (select user_id, activity_id, bool_or(going) as going from (
        select user_id, activity_id::text as activity_id, false as going from public.favorites
        union all select user_id, ref, true from public.user_actions where kind = 'going') s group by 1, 2) x on x.activity_id = a.id::text
    where a.is_published and a.status::text = 'open' and coalesce(a.activity_type::text, '') not in ('job', 'volunteer') and public.activity_on(a, today + 1)
    group by a.id, a.title, x.going
  loop
    -- something weekly that was only saved is mentioned once; marked "going", every time
    perform public.notify_push(r.who, 'saved', 'savedSoon', jsonb_build_object('title', r.title), jsonb_build_object('screen', 'detail', 'params', jsonb_build_object('id', r.id)),
      'soon:' || r.id || case when r.going then ':' || (today + 1) else '' end);
  end loop;
  for r in
    select a.id, a.title, array_agg(g.user_id) as who from public.user_actions g join public.activities a on a.id::text = g.ref
    where g.kind = 'going' and a.is_published
      and ((public.activity_on(a, today) and coalesce(a.end_time, a.start_time, time '20:00') <= t::time and (g.at at time zone 'Asia/Jerusalem')::date <= today)
        or (public.activity_on(a, today - 1) and (g.at at time zone 'Asia/Jerusalem')::date <= today - 1))
      and not exists (select 1 from public.user_actions w where w.user_id = g.user_id and w.kind = 'went' and w.ref = g.ref)
    group by a.id, a.title
  loop
    perform public.notify_push(r.who, 'saved', 'wentAsk', jsonb_build_object('title', r.title), jsonb_build_object('screen', 'detail', 'params', jsonb_build_object('id', r.id)), 'went:' || r.id);
  end loop;
end $$;
select cron.schedule('push-activity-reminders', '5 * * * *', 'select public.push_activity_reminders()');

-- ================================================================ 9. trial numbers
-- Accounts that are not real teens. Every account that exists today is one of ours; the dashboard can add or remove.
create table public.test_accounts (user_id uuid primary key references public.users(id) on delete cascade);
alter table public.test_accounts enable row level security; -- no policies: the dashboard functions only
revoke all on public.test_accounts from public, anon, authenticated;
grant select, insert, update, delete on public.test_accounts to service_role;
insert into public.test_accounts select id from public.users;

create function public.admin_test_accounts(p_password text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.dashboard_password_ok(p_password) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(u.username) from public.test_accounts t join public.users u on u.id = t.user_id), '[]');
end $$;
create function public.admin_set_test_account(p_password text, p_username text, p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.dashboard_password_ok(p_password) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_on then insert into public.test_accounts select id from public.users where username = p_username on conflict do nothing;
  else delete from public.test_accounts where user_id in (select id from public.users where username = p_username); end if;
end $$;

create function public.admin_trial_stats(p_password text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Jerusalem')::date; out jsonb;
begin
  if not public.dashboard_password_ok(p_password) then raise exception 'forbidden' using errcode = '42501'; end if;
  with real as materialized (
    select u.id, u.username::text as username, u.invited_by, u.invited_via, (u.created_at at time zone 'Asia/Jerusalem')::date as joined
    from public.users u where not exists (select 1 from public.test_accounts t where t.user_id = u.id)),
  opens as materialized (select e.user_id, e.day::date as day from public.user_events e join real r on r.id = e.user_id where e.kind = 'open'),
  marks as materialized (select a.user_id, a.kind, a.ref, (a.at at time zone 'Asia/Jerusalem')::date as day from public.user_actions a join real r on r.id = a.user_id),
  -- a crew meetup that reached the rating stage: the people who were coming when it began
  meetups as materialized (select m.data->>'eventId' as event, x.uid::uuid as user_id from public.crew_messages m
    cross join lateral jsonb_array_elements_text(coalesce(m.data->'snap'->'attendees', '[]')) x(uid)
    where m.kind = 'stage' and m.data->>'stage' = 'go' and x.uid::uuid in (select id from real)),
  weeks as (select generate_series(date_trunc('week', today - 77)::date, today, interval '7 days')::date as week)
  select jsonb_build_object(
    'generated_at', now(),
    'accounts', (select count(*) from real), 'test_accounts', (select count(*) from public.test_accounts),
    'invites', jsonb_build_object(
      'joined', (select count(*) from real where invited_by is not null),
      'inviters', (select count(distinct invited_by) from real where invited_by in (select id from real)),
      'via', coalesce((select jsonb_object_agg(via, n) from (select coalesce(invited_via, 'app') as via, count(*) as n from real where invited_by is not null group by 1) v), '{}'),
      'top', coalesce((select jsonb_agg(jsonb_build_object('username', username, 'n', n) order by n desc, username) from (
        select i.username, count(*) as n from real r join real i on i.id = r.invited_by group by 1 order by 2 desc, 1 limit 10) z), '[]')),
    'attendance', jsonb_build_object(
      'going', (select count(*) from marks where kind = 'going'), 'going_people', (select count(distinct user_id) from marks where kind = 'going'),
      'went', (select count(*) from marks where kind = 'went'), 'went_people', (select count(distinct user_id) from marks where kind = 'went'),
      'went_after_going', (select count(*) from marks w where w.kind = 'went' and exists (select 1 from marks g where g.kind = 'going' and g.user_id = w.user_id and g.ref = w.ref)),
      'meetups', (select count(*) from (select event from meetups group by event having count(*) >= 2) q), 'meetup_people', (select count(distinct user_id) from meetups),
      'top', coalesce((select jsonb_agg(jsonb_build_object('title', title, 'going', going, 'went', went) order by went desc, going desc, title) from (
        select a.title, count(*) filter (where m.kind = 'going') as going, count(*) filter (where m.kind = 'went') as went
        from marks m join public.activities a on a.id::text = m.ref where m.kind in ('going', 'went') group by a.id, a.title order by 3 desc, 2 desc limit 10) z), '[]')),
    'returning', jsonb_build_object(
      'opened', (select count(distinct user_id) from opens),
      'two_days', (select count(*) from (select user_id from opens group by 1 having count(distinct day) >= 2) q),
      'week_old', (select count(*) from real where joined <= today - 7),
      'after_week', (select count(distinct o.user_id) from opens o join real r on r.id = o.user_id where r.joined <= today - 7 and o.day >= r.joined + 7)),
    'actions', jsonb_build_object(
      'saves', (select count(*) from public.favorites f join real r on r.id = f.user_id),
      'signup_presses', (select count(*) from public.activity_events e join real r on r.id = e.user_id where e.kind = 'register'),
      'shares', (select count(*) from public.activity_events e join real r on r.id = e.user_id where e.kind in ('share_external', 'send_chat', 'send_crew')),
      'messages', (select count(*) from public.chat_messages m join real r on r.id = m.author) + (select count(*) from public.crew_messages m join real r on r.id = m.author where m.kind in ('text', 'activity')),
      'reviews', (select count(*) from public.activity_reviews v join real r on r.id = v.user_id),
      'friendships', (select count(*) from public.follows f join real a on a.id = f.follower_id join real b on b.id = f.followee_id where f.status = 'accepted')),
    'weeks', (select jsonb_agg(jsonb_build_object('week', w.week,
      'joined', (select count(*) from real where joined >= w.week and joined < w.week + 7),
      'active', (select count(distinct user_id) from opens where day >= w.week and day < w.week + 7),
      'returned', (select count(distinct o.user_id) from opens o join real r on r.id = o.user_id where o.day >= w.week and o.day < w.week + 7 and r.joined < w.week),
      'invited', (select count(*) from real where invited_by is not null and joined >= w.week and joined < w.week + 7),
      'went', (select count(*) from marks where kind = 'went' and day >= w.week and day < w.week + 7)) order by w.week) from weeks w)
  ) into out;
  return out;
end $$;

create function public.admin_reports_list(p_password text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.dashboard_password_ok(p_password) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(row_to_json(x)) from (
    select r.id, r.kind, r.reason, r.note, r.content, r.created_at, r.handled_at, r.reported_name, r.reported_id is null as account_deleted, u.username as reporter
    from public.reports r left join public.users u on u.id = r.reporter_id order by (r.handled_at is not null), r.created_at desc limit 300) x), '[]');
end $$;
create function public.admin_report_handled(p_password text, p_id uuid, p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.dashboard_password_ok(p_password) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.reports set handled_at = case when p_on then now() end where id = p_id;
end $$;

-- ================================================================ who may call what
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in (
    'activities_keep_hidden', 'retire_ended_activities', 'blocked_between', 'blocked_me', 'block_user', 'unblock_user', 'my_blocks', 'follows_not_blocked', 'friends_attendance',
    'claim_inviter', 'my_invited', 'can_write_chat', 'chat_leave', 'report_content', 'delete_my_account', 'activity_on', 'push_activity_reminders',
    'admin_test_accounts', 'admin_set_test_account', 'admin_trial_stats', 'admin_reports_list', 'admin_report_handled') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname in ('blocked_me', 'block_user', 'unblock_user', 'my_blocks', 'friends_attendance', 'claim_inviter', 'my_invited', 'can_write_chat', 'chat_leave', 'report_content', 'delete_my_account') then
      execute format('grant execute on function %s to authenticated', f.sig);
    elsif f.proname like 'admin\_%' then
      execute format('grant execute on function %s to anon, authenticated', f.sig); -- each checks the dashboard password
    end if;
  end loop;
end $$;

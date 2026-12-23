-- Crews and chats move from the phone to the database, and what happens in them reaches people's phones (2026-12-23).
--
-- The rules, all enforced here and not only in the app, because the people in these rooms are minors:
--  - only members read a crew's events, answers and messages; someone merely invited sees its name and members
--  - nobody writes as someone else: every row carries its author, checked against auth.uid()
--  - only the person who sent an activity sets or changes its place and time
--  - people are added, and chats opened, only between mutual followers; users.crew_join_ask turns an add into an invitation
--  - live location is NOT stored here: it stays on the phone
-- Membership changes go through functions; events, answers and messages are plain rows behind RLS.
-- Push: triggers call notify_push(), which applies each person's switches, quiet hours and mutes, then the send-push function.

-- ---------------------------------------------------------------- tables
create table public.crews (
  id text primary key check (length(id) between 6 and 60),
  name text not null check (length(btrim(name)) between 1 and 30),
  admin_id uuid not null references public.users(id) on delete cascade,
  invite text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  pic text check (pic is null or (pic like 'data:image/%' and length(pic) <= 600000)),
  created_at timestamptz not null default now()
);
create table public.crew_members (
  crew_id text not null references public.crews(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  is_admin boolean not null default false,
  state text not null default 'in' check (state in ('in', 'invited')),
  joined_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);
create index crew_members_user_idx on public.crew_members(user_id);
create table public.crew_events (
  id text primary key check (length(id) between 6 and 60),
  crew_id text not null references public.crews(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  activity_id text,
  meet jsonb not null default '{}' check (length(meet::text) < 2000),
  stage text not null default 'poll' check (stage in ('poll', 'meet', 'go', 'rate')),
  meet_version int not null default 0,
  held boolean not null default false,
  sent_sig text check (length(sent_sig) < 1000),
  created_at timestamptz not null default now(),
  unique (crew_id, id)
);
-- meet_rsvp answers one version of the plan: a changed plan makes older answers void without touching other people's rows.
create table public.crew_answers (
  event_id text not null,
  crew_id text not null,
  user_id uuid not null references public.users(id) on delete cascade,
  rsvp text check (rsvp in ('yes', 'maybe', 'no')),
  meet_rsvp text check (meet_rsvp in ('ok', 'cancel', 'bad')),
  meet_version int not null default 0,
  review jsonb check (length(review::text) < 1000),
  primary key (event_id, user_id),
  foreign key (crew_id, event_id) references public.crew_events(crew_id, id) on delete cascade
);
-- event_id null: the crew's own chat. kind 'stage' is an activity's card in it. at is when it was written, created_at when it arrived.
create table public.crew_messages (
  id text primary key check (length(id) between 6 and 80),
  crew_id text not null references public.crews(id) on delete cascade,
  event_id text,
  author uuid references public.users(id) on delete cascade,
  kind text not null check (kind in ('text', 'activity', 'stage', 'system', 'rsvp', 'meet')),
  body text not null default '' check (length(body) <= 1000),
  data jsonb not null default '{}' check (length(data::text) < 20000),
  at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  foreign key (crew_id, event_id) references public.crew_events(crew_id, id) on delete cascade
);
create index crew_messages_crew_idx on public.crew_messages(crew_id, at desc);
-- A chat's id is its members' ids, sorted and joined by "_": the same people always share one chat, whoever opens it first.
create table public.chats (
  id text primary key,
  created_at timestamptz not null default now()
);
create table public.chat_members (
  chat_id text not null references public.chats(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  primary key (chat_id, user_id)
);
create index chat_members_user_idx on public.chat_members(user_id);
create table public.chat_messages (
  id text primary key check (length(id) between 6 and 80),
  chat_id text not null references public.chats(id) on delete cascade,
  author uuid not null references public.users(id) on delete cascade,
  body text not null default '' check (length(body) <= 1000),
  activity_id text,
  at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index chat_messages_chat_idx on public.chat_messages(chat_id, at desc);

-- off: groups switched off (chats, crews, meetings, follows, picks, saved). muted: crew and chat ids.
create table public.notification_prefs (
  user_id uuid primary key references public.users(id) on delete cascade,
  off text[] not null default '{}',
  muted text[] not null default '{}',
  quiet boolean not null default true,
  shabbat boolean not null default false,
  previews boolean not null default false
);
-- What was pushed already, so nothing is sent twice and a busy chat sends at most one push a minute.
create table public.push_log (
  user_id uuid not null references public.users(id) on delete cascade,
  key text not null,
  at timestamptz not null default now(),
  primary key (user_id, key)
);
-- The web push key pair, made by the send-push function on its first run. Service role only.
create table public.push_config (id int primary key default 1 check (id = 1), vapid_public text not null, vapid_private text not null);

-- ---------------------------------------------------------------- helpers
create function public.is_crew_member(p_crew text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.crew_members where crew_id = p_crew and user_id = auth.uid() and state = 'in') $$;
create function public.is_crew_admin(p_crew text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.crew_members where crew_id = p_crew and user_id = auth.uid() and state = 'in' and is_admin) $$;
create function public.in_crew_or_invited(p_crew text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.crew_members where crew_id = p_crew and user_id = auth.uid()) $$;
create function public.is_event_sender(p_event text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.crew_events e join public.crew_members m on m.crew_id = e.crew_id and m.user_id = e.sender_id and m.state = 'in'
    where e.id = p_event and e.sender_id = auth.uid()) $$;
create function public.is_chat_member(p_chat text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.chat_members where chat_id = p_chat and user_id = auth.uid()) $$;
create function public.are_friends(a uuid, b uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.follows where follower_id = a and followee_id = b and status = 'accepted')
     and exists (select 1 from public.follows where follower_id = b and followee_id = a and status = 'accepted') $$;
create function public.shown_name(p_user uuid) returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(btrim(display_name), ''), username, '?') from public.users where id = p_user $$;
create function public.meet_start(p_meet jsonb) returns timestamptz language plpgsql immutable set search_path = '' as $$
begin
  return ((p_meet->>'date') || ' ' || coalesce(nullif(p_meet->>'time', ''), '19:00'))::timestamp at time zone 'Asia/Jerusalem';
exception when others then return null;
end $$;

-- A message can be dated in the past (written offline), never in the future.
create function public.message_time() returns trigger language plpgsql set search_path = '' as $$
begin new.at := least(coalesce(new.at, now()), now()); new.created_at := now(); return new; end $$;
create trigger crew_messages_time before insert on public.crew_messages for each row execute function public.message_time();
create trigger chat_messages_time before insert on public.chat_messages for each row execute function public.message_time();

-- ---------------------------------------------------------------- access
alter table public.crews enable row level security;
alter table public.crew_members enable row level security;
alter table public.crew_events enable row level security;
alter table public.crew_answers enable row level security;
alter table public.crew_messages enable row level security;
alter table public.chats enable row level security;
alter table public.chat_members enable row level security;
alter table public.chat_messages enable row level security;
alter table public.notification_prefs enable row level security;
alter table public.push_log enable row level security;    -- no policies: functions only
alter table public.push_config enable row level security; -- no policies: service role only

create policy crew_members_read on public.crew_members for select to authenticated using (public.in_crew_or_invited(crew_id));
create policy crew_events_read on public.crew_events for select to authenticated using (public.is_crew_member(crew_id));
create policy crew_events_add on public.crew_events for insert to authenticated with check (sender_id = auth.uid() and public.is_crew_member(crew_id));
create policy crew_events_change on public.crew_events for update to authenticated
  using (sender_id = auth.uid() and public.is_crew_member(crew_id)) with check (sender_id = auth.uid() and public.is_crew_member(crew_id));
create policy crew_answers_read on public.crew_answers for select to authenticated using (public.is_crew_member(crew_id));
create policy crew_answers_add on public.crew_answers for insert to authenticated with check (user_id = auth.uid() and public.is_crew_member(crew_id));
create policy crew_answers_change on public.crew_answers for update to authenticated
  using (user_id = auth.uid() and public.is_crew_member(crew_id)) with check (user_id = auth.uid() and public.is_crew_member(crew_id));
create policy crew_messages_read on public.crew_messages for select to authenticated using (public.is_crew_member(crew_id));
-- System lines have no name beside them, so a client may only add the app's own fixed ones; the rest are written by the functions below.
create policy crew_messages_add on public.crew_messages for insert to authenticated with check (
  author = auth.uid() and public.is_crew_member(crew_id) and case kind
    when 'stage' then event_id is null and public.is_event_sender(data->>'eventId')
    when 'system' then event_id is not null and (body in ('פעילות חדשה נפתחה בחבורה', 'ההצבעה נפתחה', 'תיאום פגישה', 'היום נפגשים', 'הפעילות הסתיימה, אפשר לדרג',
      'הפעילות בוטלה, אף אחד לא מגיע', 'הפעילות נפתחה מחדש') or body in ('חזרה לשלב "הצבעה"', 'חזרה לשלב "תיאום"', 'חזרה לשלב "היפגשות"', 'חזרה לשלב "דירוג"'))
    else true end);
create policy crew_messages_change on public.crew_messages for update to authenticated
  using (kind = 'stage' and public.is_event_sender(data->>'eventId')) with check (kind = 'stage' and public.is_event_sender(data->>'eventId'));
create policy crew_messages_remove on public.crew_messages for delete to authenticated using (kind = 'stage' and public.is_event_sender(data->>'eventId'));
create policy chat_members_read on public.chat_members for select to authenticated using (public.is_chat_member(chat_id));
create policy chat_messages_read on public.chat_messages for select to authenticated using (public.is_chat_member(chat_id));
create policy chat_messages_add on public.chat_messages for insert to authenticated with check (author = auth.uid() and public.is_chat_member(chat_id));
create policy notification_prefs_own on public.notification_prefs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- crews and chats are read only through crew_state(), which hides the invite code from people who are not admins
revoke all on public.crews, public.crew_members, public.crew_events, public.crew_answers, public.crew_messages, public.chats, public.chat_members,
  public.chat_messages, public.notification_prefs, public.push_log, public.push_config from anon, authenticated;
grant select on public.crew_members, public.chat_members to authenticated;
grant select, insert, update (activity_id, meet, stage, meet_version, held, sent_sig) on public.crew_events to authenticated;
grant select, insert, update on public.crew_answers to authenticated;
grant select, insert, update (data), delete on public.crew_messages to authenticated;
grant select, insert on public.chat_messages to authenticated;
grant select, insert, update on public.notification_prefs to authenticated;
grant select, insert, update, delete on public.crews, public.crew_members, public.crew_events, public.crew_answers, public.crew_messages, public.chats,
  public.chat_members, public.chat_messages, public.notification_prefs, public.push_log, public.push_config to service_role;

-- ---------------------------------------------------------------- crews: membership
create function public.crew_say(p_crew text, p_text text) returns void language sql security definer set search_path = '' as $$
  insert into public.crew_messages (id, crew_id, event_id, author, kind, body)
  select 's' || gen_random_uuid(), p_crew, e.id, null, 'system', p_text
  from (select null::text as id union all select id from public.crew_events where crew_id = p_crew) e $$;

create function public.crew_add(p_crew text, p_users uuid[]) returns void language plpgsql security definer set search_path = '' as $$
declare u record; n int;
begin
  if not public.is_crew_admin(p_crew) then raise exception 'not an admin' using errcode = '42501'; end if;
  for u in select id, crew_join_ask from public.users where id = any(p_users) and public.are_friends(auth.uid(), id) loop
    select count(*) into n from public.crew_members where crew_id = p_crew;
    exit when n >= 100;
    insert into public.crew_members (crew_id, user_id, state) values (p_crew, u.id, case when u.crew_join_ask then 'invited' else 'in' end) on conflict do nothing;
    if found then perform public.crew_say(p_crew, (case when u.crew_join_ask then 'נשלחה הזמנה ל' else 'חבר חדש בחבורה: ' end) || public.shown_name(u.id)); end if;
  end loop;
end $$;

create function public.crew_create(p_id text, p_name text, p_users uuid[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  insert into public.crews (id, name, admin_id) values (p_id, btrim(p_name), auth.uid()) on conflict (id) do nothing;
  if not found then return; end if; -- sent twice: the first one counts
  insert into public.crew_members (crew_id, user_id, is_admin) values (p_id, auth.uid(), true);
  perform public.crew_say(p_id, 'החבורה נוצרה');
  perform public.crew_add(p_id, p_users);
end $$;

-- Leaving, being removed, declining an invitation and taking one back are all this.
create function public.crew_remove(p_crew text, p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
declare gone record; next_admin uuid;
begin
  if p_user <> auth.uid() and (not public.is_crew_admin(p_crew) or p_user = (select admin_id from public.crews where id = p_crew)) then
    raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.crew_members where crew_id = p_crew and user_id = p_user returning * into gone;
  if gone.user_id is null then return; end if;
  delete from public.crew_answers where crew_id = p_crew and user_id = p_user;
  if not exists (select 1 from public.crew_members where crew_id = p_crew and state = 'in') then delete from public.crews where id = p_crew; return; end if;
  if gone.state = 'in' then
    if p_user <> auth.uid() then perform public.crew_say(p_crew, 'חבר הוסר מהחבורה: ' || public.shown_name(p_user));
    else perform public.crew_say(p_crew, 'עזיבה: ' || public.shown_name(p_user)); end if;
  end if;
  if p_user = (select admin_id from public.crews where id = p_crew) then
    select user_id into next_admin from public.crew_members where crew_id = p_crew and state = 'in' order by is_admin desc, joined_at, user_id limit 1;
    update public.crew_members set is_admin = true where crew_id = p_crew and user_id = next_admin;
    update public.crews set admin_id = next_admin where id = p_crew;
  end if;
end $$;

create function public.crew_set_admin(p_crew text, p_user uuid, p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_crew_admin(p_crew) or p_user = (select admin_id from public.crews where id = p_crew) then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.crew_members set is_admin = p_on where crew_id = p_crew and user_id = p_user and state = 'in';
end $$;

create function public.crew_edit(p_crew text, p_name text, p_pic text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_crew_admin(p_crew) then raise exception 'not an admin' using errcode = '42501'; end if;
  update public.crews set name = btrim(p_name), pic = p_pic where id = p_crew;
end $$;

create function public.crew_new_invite(p_crew text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_crew_admin(p_crew) then raise exception 'not an admin' using errcode = '42501'; end if;
  update public.crews set invite = default where id = p_crew;
end $$;

create function public.crew_accept(p_crew text) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.crew_members set state = 'in', joined_at = now() where crew_id = p_crew and user_id = auth.uid() and state = 'invited';
  if found then perform public.crew_say(p_crew, 'חבר חדש בחבורה: ' || public.shown_name(auth.uid())); end if;
end $$;

-- An invite link shows the crew's name, picture and size before joining, and nothing else.
create function public.crew_peek(p_code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'name', c.name, 'pic', c.pic,
    'members', (select count(*) from public.crew_members m where m.crew_id = c.id and m.state = 'in'),
    'mine', exists (select 1 from public.crew_members m where m.crew_id = c.id and m.user_id = auth.uid() and m.state = 'in'))
  from public.crews c where c.invite = p_code and auth.uid() is not null $$;

create function public.crew_join(p_code text) returns text language plpgsql security definer set search_path = '' as $$
declare cid text;
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  select id into cid from public.crews where invite = p_code;
  if cid is null then return null; end if;
  if public.is_crew_member(cid) then return cid; end if;
  if (select count(*) from public.crew_members where crew_id = cid) >= 100 then raise exception 'full'; end if;
  insert into public.crew_members (crew_id, user_id) values (cid, auth.uid()) on conflict (crew_id, user_id) do update set state = 'in', joined_at = now();
  perform public.crew_say(cid, 'חבר חדש בחבורה: ' || public.shown_name(auth.uid()));
  return cid;
end $$;

-- The clock moves an activity on: from the ten-minute job below, or sooner from any member's open app.
-- Same conditions as the app: event day once everyone coming has answered or the time has come; rating three hours after the start.
create function public.advance_event(p_event text, p_stage text) returns void language plpgsql security definer set search_path = '' as $$
declare e public.crew_events; start_at timestamptz; prev text; snap jsonb;
begin
  select * into e from public.crew_events where id = p_event for update;
  if e.id is null or not exists (select 1 from public.crew_answers a where a.event_id = e.id and a.rsvp in ('yes', 'maybe')) then return; end if;
  start_at := public.meet_start(e.meet);
  if e.held or e.meet_version = 0 or start_at is null then return; end if;
  if p_stage = 'go' then
    if e.stage <> 'meet' or (start_at at time zone 'Asia/Jerusalem')::date > (now() at time zone 'Asia/Jerusalem')::date then return; end if;
    if now() < start_at and exists (
      select 1 from public.crew_members m left join public.crew_answers a on a.event_id = e.id and a.user_id = m.user_id
      where m.crew_id = e.crew_id and m.state = 'in' and (a.rsvp in ('yes', 'maybe') or (a.meet_rsvp is not null and a.meet_version = e.meet_version))
        and not (a.meet_version = e.meet_version and coalesce(a.meet_rsvp, '') in ('ok', 'cancel'))) then return; end if;
  elsif p_stage = 'rate' then
    if e.stage <> 'go' or now() < start_at + interval '3 hours' then return; end if;
  else return; end if;
  select id into prev from public.crew_messages where crew_id = e.crew_id and kind = 'stage' and data->>'eventId' = e.id order by at desc, created_at desc limit 1;
  if e.stage = 'go' then
    select jsonb_build_object('attendees', coalesce(jsonb_agg(a.user_id), '[]')) into snap from public.crew_answers a
      where a.event_id = e.id and a.rsvp = 'yes' and (a.user_id = e.sender_id or (a.meet_rsvp = 'ok' and a.meet_version = e.meet_version));
  else
    select jsonb_build_object('rsvp', coalesce(jsonb_object_agg(a.user_id, a.rsvp), '{}'),
      'meetRsvp', coalesce(jsonb_object_agg(a.user_id, a.meet_rsvp) filter (where a.meet_version = e.meet_version and a.meet_rsvp is not null), '{}')) into snap
      from public.crew_answers a where a.event_id = e.id;
  end if;
  update public.crew_messages set data = data || jsonb_build_object('snap', snap) where id = prev and not data ? 'snap';
  update public.crew_events set stage = p_stage where id = e.id;
  insert into public.crew_messages (id, crew_id, author, kind, data) values (e.id || ':' || p_stage, e.crew_id, null, 'stage',
    jsonb_build_object('eventId', e.id, 'stage', p_stage)) on conflict (id) do nothing;
end $$;
create function public.crew_advance(p_event text, p_stage text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_crew_member((select crew_id from public.crew_events where id = p_event)) then raise exception 'not a member' using errcode = '42501'; end if;
  perform public.advance_event(p_event, p_stage);
end $$;

-- ---------------------------------------------------------------- chats
create function public.chat_open(p_users uuid[]) returns text language plpgsql security definer set search_path = '' as $$
declare ids uuid[]; cid text;
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  select array_agg(x order by x::text collate "C") into ids from (select distinct unnest(p_users || auth.uid()) as x) t;
  if array_length(ids, 1) not between 2 and 20 then raise exception 'size'; end if;
  cid := array_to_string(ids, '_');
  if exists (select 1 from public.chats where id = cid) then return cid; end if;
  if exists (select 1 from unnest(ids) x where x <> auth.uid() and not public.are_friends(auth.uid(), x)) then raise exception 'friends only' using errcode = '42501'; end if;
  insert into public.chats (id) values (cid) on conflict do nothing;
  insert into public.chat_members (chat_id, user_id) select cid, unnest(ids) on conflict do nothing;
  return cid;
end $$;

-- ---------------------------------------------------------------- everything of mine, in one read
create function public.crew_state() returns jsonb language sql stable security definer set search_path = '' as $$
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
      'members', (select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'username', p.username, 'avatar_url', p.avatar_url)) from public.chat_members m join person p on p.id = m.user_id where m.chat_id = c.id),
      'messages', (select jsonb_agg(to_jsonb(x) - 'chat_id' order by x.at, x.created_at, x.id)
        from (select * from public.chat_messages g where g.chat_id = c.id order by g.at desc, g.created_at desc limit 300) x)))
      from public.chats c join public.chat_members mm on mm.chat_id = c.id and mm.user_id = (select id from me)), '[]')) $$;

-- Pictures are read apart, and only when picSig says they changed: crew_state() is read often.
create function public.crew_pic(p_crew text) returns text language sql stable security definer set search_path = '' as $$
  select pic from public.crews where id = p_crew and public.in_crew_or_invited(p_crew) $$;

-- ---------------------------------------------------------------- push
alter table public.push_tokens add column if not exists subscription jsonb; -- a browser's push subscription (platform 'web'; token is then its endpoint)

-- A phone belongs to whoever signed in on it last. RLS alone cannot do this: the row may still be the previous person's.
create function public.register_push_token(p_token text, p_platform text, p_subscription jsonb default null) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  insert into public.push_tokens (token, user_id, platform, subscription) values (p_token, auth.uid(), p_platform, p_subscription)
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, subscription = excluded.subscription, created_at = now();
end $$;

create function public.is_quiet(p_quiet boolean, p_shabbat boolean, p_at timestamptz default now()) returns boolean language sql immutable set search_path = '' as $$
  select (p_quiet and (t::time >= '22:00' or t::time < '07:00'))
      or (p_shabbat and ((extract(dow from t) = 5 and t::time >= '15:30') or (extract(dow from t) = 6 and t::time < '20:30')))
  from (select p_at at time zone 'Asia/Jerusalem' as t) x $$;

-- p_every null: once ever per key. Otherwise at most once per that long. Never raises: a push must not undo the message it is about.
create function public.notify_push(p_users uuid[], p_group text, p_kind text, p_params jsonb, p_to jsonb, p_key text, p_every interval default null, p_room text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare ids uuid[]; secret text;
begin
  with ok as (
    select distinct t.user_id from public.push_tokens t left join public.notification_prefs n on n.user_id = t.user_id
    where t.user_id = any(p_users) and not (p_group = any(coalesce(n.off, '{}'))) and not (coalesce(p_room, '') = any(coalesce(n.muted, '{}')))
      and not public.is_quiet(coalesce(n.quiet, true), coalesce(n.shabbat, false))),
  fresh as (
    insert into public.push_log as l (user_id, key) select user_id, p_key from ok
    on conflict (user_id, key) do update set at = now() where p_every is not null and l.at < now() - p_every returning user_id)
  select array_agg(user_id) into ids from fresh;
  if ids is null then return; end if;
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'push_secret';
  if secret is null then return; end if;
  perform net.http_post(
    url := 'https://soncpzmasqcjxcawhqqw.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('Authorization', 'Bearer sb_publishable_Js1OgoSr1x7INhSfR_hfwQ_0aTH1vIW', 'Content-Type', 'application/json', 'x-push-secret', secret),
    body := jsonb_build_object('user_ids', ids, 'kind', p_kind, 'params', p_params, 'data', p_to, 'tag', p_key),
    timeout_milliseconds := 20000);
exception when others then raise warning 'push skipped: %', sqlerrm;
end $$;

-- The secret is made here and read from Vault by both sides, so it is never written in a file.
select vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'push_secret')
  where not exists (select 1 from vault.secrets where name = 'push_secret');
create function public.push_secret_ok(p_secret text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'push_secret' and decrypted_secret = p_secret) $$;

create function public.others_in_crew(p_crew text, p_not uuid) returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(user_id), '{}') from public.crew_members where crew_id = p_crew and state = 'in' and user_id is distinct from p_not $$;
create function public.event_title(p_activity text) returns text language sql stable security definer set search_path = '' as $$
  select title from public.activities where id::text = p_activity $$;

create function public.push_chat_message() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.at < now() - interval '5 minutes' then return null; end if; -- history copied from a phone, not news
  perform public.notify_push(array(select user_id from public.chat_members where chat_id = new.chat_id and user_id <> new.author), 'chats', 'chatMessage',
    jsonb_build_object('who', public.shown_name(new.author), 'text', left(new.body, 120)),
    jsonb_build_object('screen', 'chat', 'params', jsonb_build_object('chatId', new.chat_id)), 'chat:' || new.chat_id, interval '1 minute', new.chat_id);
  return null;
end $$;
create trigger chat_messages_push after insert on public.chat_messages for each row execute function public.push_chat_message();

create function public.push_crew_message() returns trigger language plpgsql security definer set search_path = '' as $$
declare e public.crew_events; crew text; dest jsonb; kind text;
begin
  if new.at < now() - interval '5 minutes' or new.kind not in ('text', 'activity', 'stage') then return null; end if;
  -- moved on by the clock: the reminders already say when to meet, so only the rating is news
  if new.author is null and new.data->>'stage' is distinct from 'rate' then return null; end if;
  -- an activity sent without a note comes with its vote, which is announced instead
  if new.kind = 'activity' and new.event_id is null and new.body = '' and exists (select 1 from public.crew_messages g where g.crew_id = new.crew_id
    and g.kind = 'stage' and g.author = new.author and g.created_at > now() - interval '1 minute') then return null; end if;
  select name into crew from public.crews where id = new.crew_id;
  dest := jsonb_build_object('screen', 'crew', 'params', jsonb_build_object('crewId', new.crew_id));
  if new.kind <> 'stage' then
    if new.event_id is not null then dest := jsonb_set(dest, '{params,eventId}', to_jsonb(new.event_id)); end if;
    perform public.notify_push(public.others_in_crew(new.crew_id, new.author), 'chats', 'crewMessage',
      jsonb_build_object('who', public.shown_name(new.author), 'crew', crew, 'text', left(new.body, 120)), dest, 'crew:' || new.crew_id, interval '1 minute', new.crew_id);
    return null;
  end if;
  select * into e from public.crew_events where id = new.data->>'eventId';
  kind := case new.data->>'stage' when 'poll' then 'crewPoll' when 'meet' then case when coalesce((new.data->>'version')::int, 1) > 1 then 'crewMeetChanged' else 'crewMeet' end
    when 'go' then 'crewGo' else 'crewRate' end;
  perform public.notify_push(public.others_in_crew(new.crew_id, new.author), 'crews', kind,
    jsonb_build_object('who', public.shown_name(new.author), 'crew', crew, 'title', public.event_title(e.activity_id)), dest, 'stage:' || new.id, null, new.crew_id);
  return null;
end $$;
create trigger crew_messages_push after insert on public.crew_messages for each row execute function public.push_crew_message();

create function public.push_crew_member() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is distinct from auth.uid() then
    perform public.notify_push(array[new.user_id], 'crews', case new.state when 'invited' then 'crewInvite' else 'crewAdded' end,
      jsonb_build_object('crew', (select name from public.crews where id = new.crew_id)),
      case new.state when 'invited' then '{"screen":"social"}'::jsonb else jsonb_build_object('screen', 'crew', 'params', jsonb_build_object('crewId', new.crew_id)) end,
      'member:' || new.crew_id, interval '1 day');
  end if;
  return null;
end $$;
create trigger crew_members_push after insert on public.crew_members for each row execute function public.push_crew_member();

-- The person who sent the activity hears that everyone voted, and that someone cancelled or can't make the time.
create function public.push_crew_answer() returns trigger language plpgsql security definer set search_path = '' as $$
declare e public.crew_events; p jsonb; dest jsonb;
begin
  select * into e from public.crew_events where id = new.event_id;
  p := jsonb_build_object('who', public.shown_name(new.user_id), 'crew', (select name from public.crews where id = new.crew_id), 'title', public.event_title(e.activity_id));
  dest := jsonb_build_object('screen', 'crew', 'params', jsonb_build_object('crewId', new.crew_id));
  if new.user_id = e.sender_id then return null; end if;
  if e.stage = 'poll' and new.rsvp is not null and not exists (
    select 1 from public.crew_members m left join public.crew_answers a on a.event_id = e.id and a.user_id = m.user_id
    where m.crew_id = e.crew_id and m.state = 'in' and a.rsvp is null)
  then perform public.notify_push(array[e.sender_id], 'crews', 'crewAllVoted', p, dest, 'votes:' || e.id, null, e.crew_id); end if;
  if e.stage in ('meet', 'go') and new.meet_version = e.meet_version and new.meet_rsvp in ('bad', 'cancel') and (tg_op = 'INSERT' or new.meet_rsvp is distinct from old.meet_rsvp)
  then perform public.notify_push(array[e.sender_id], 'crews', case new.meet_rsvp when 'bad' then 'crewBad' else 'crewCancel' end, p, dest,
    concat_ws(':', 'ans', e.id, new.user_id, new.meet_version, new.meet_rsvp), null, e.crew_id); end if;
  return null;
end $$;
create trigger crew_answers_push after insert or update on public.crew_answers for each row execute function public.push_crew_answer();

create function public.push_follow() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'pending' and tg_op = 'INSERT' then
    perform public.notify_push(array[new.followee_id], 'follows', 'followRequest', jsonb_build_object('who', public.shown_name(new.follower_id)), '{"screen":"social"}', 'freq:' || new.follower_id, interval '7 days');
  elsif new.status = 'accepted' and tg_op = 'INSERT' then
    perform public.notify_push(array[new.followee_id], 'follows', 'followNew', jsonb_build_object('who', public.shown_name(new.follower_id)),
      jsonb_build_object('screen', 'otherProfile', 'params', jsonb_build_object('userId', new.follower_id)), 'fnew:' || new.follower_id, interval '7 days');
  elsif new.status = 'accepted' and old.status = 'pending' then
    perform public.notify_push(array[new.follower_id], 'follows', 'followApproved', jsonb_build_object('who', public.shown_name(new.followee_id)),
      jsonb_build_object('screen', 'otherProfile', 'params', jsonb_build_object('userId', new.followee_id)), 'fok:' || new.followee_id, interval '7 days');
  end if;
  return null;
end $$;
create trigger follows_push after insert or update of status on public.follows for each row execute function public.push_follow();

-- Meetings: up to a day before and two hours before, for people who are coming. The published plan counts, not the sender's draft.
create function public.push_meeting_reminders() returns void language plpgsql security definer set search_path = '' as $$
declare r record; soon boolean;
begin
  for r in
    select e.id, e.crew_id, e.meet_version, c.name as crew, public.event_title(e.activity_id) as title, x.start_at,
      array(select a.user_id from public.crew_answers a join public.crew_members m on m.crew_id = e.crew_id and m.user_id = a.user_id and m.state = 'in'
        where a.event_id = e.id and a.rsvp = 'yes' and (a.user_id = e.sender_id or a.meet_version <> e.meet_version or coalesce(a.meet_rsvp, 'ok') = 'ok')) as coming
    from public.crew_events e join public.crews c on c.id = e.crew_id
    cross join lateral (select public.meet_start(g.data->'meet') as start_at from public.crew_messages g
      where g.crew_id = e.crew_id and g.kind = 'stage' and g.data->>'eventId' = e.id and g.data->>'stage' = 'meet' order by g.at desc, g.created_at desc limit 1) x
    where e.stage in ('meet', 'go') and e.meet_version > 0 and x.start_at between now() and now() + interval '1 day'
  loop
    soon := r.start_at <= now() + interval '2 hours';
    perform public.notify_push(r.coming, 'meetings',
      case when soon then 'meetSoon' when (r.start_at at time zone 'Asia/Jerusalem')::date = (now() at time zone 'Asia/Jerusalem')::date then 'meetToday' else 'meetTomorrow' end,
      jsonb_build_object('crew', r.crew, 'title', r.title), jsonb_build_object('screen', 'crew', 'params', jsonb_build_object('crewId', r.crew_id)),
      concat_ws(':', 'rem', case when soon then 'soon' else 'day' end, r.id, r.meet_version), null, r.crew_id);
  end loop;
  -- the vote: no answer 12 hours after it opened. The plan: coming, and no answer 6 hours after it was sent.
  for r in
    select e.id, e.crew_id, e.stage, e.meet_version, c.name as crew, public.event_title(e.activity_id) as title,
      array(select m.user_id from public.crew_members m left join public.crew_answers a on a.event_id = e.id and a.user_id = m.user_id
        where m.crew_id = e.crew_id and m.state = 'in' and m.user_id <> e.sender_id and case e.stage when 'poll' then a.rsvp is null
          else a.rsvp in ('yes', 'maybe') and (a.meet_rsvp is null or a.meet_version <> e.meet_version) end) as waiting
    from public.crew_events e join public.crews c on c.id = e.crew_id
    cross join lateral (select g.created_at as opened from public.crew_messages g
      where g.crew_id = e.crew_id and g.kind = 'stage' and g.data->>'eventId' = e.id and g.data->>'stage' = e.stage order by g.created_at desc limit 1) x
    where e.stage in ('poll', 'meet') and now() - x.opened between case e.stage when 'poll' then interval '12 hours' else interval '6 hours' end and interval '3 days'
  loop
    perform public.notify_push(r.waiting, 'crews', case r.stage when 'poll' then 'remindVote' else 'remindMeet' end,
      jsonb_build_object('crew', r.crew, 'title', r.title), jsonb_build_object('screen', 'crew', 'params', jsonb_build_object('crewId', r.crew_id)),
      concat_ws(':', 'wait', r.stage, r.id, r.meet_version), null, r.crew_id);
  end loop;
  for r in select id, stage from public.crew_events where stage in ('meet', 'go') and meet_version > 0 and not held loop
    perform public.advance_event(r.id, case r.stage when 'meet' then 'go' else 'rate' end);
  end loop;
  delete from public.push_log where at < now() - interval '60 days';
end $$;
select cron.schedule('push-meeting-reminders', '*/10 * * * *', 'select public.push_meeting_reminders()');

-- ---------------------------------------------------------------- who may call what
-- Supabase's defaults let anon and authenticated run every new function: close them all, then open the ones the app calls.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in (
    'is_crew_member', 'is_crew_admin', 'in_crew_or_invited', 'is_event_sender', 'is_chat_member', 'are_friends', 'shown_name', 'meet_start', 'message_time', 'crew_say', 'crew_add',
    'crew_create', 'crew_remove', 'crew_set_admin', 'crew_edit', 'crew_new_invite', 'crew_accept', 'crew_peek', 'crew_join', 'crew_advance', 'advance_event', 'crew_pic', 'chat_open', 'crew_state',
    'register_push_token', 'is_quiet', 'notify_push', 'push_secret_ok', 'others_in_crew', 'event_title', 'push_chat_message', 'push_crew_message', 'push_crew_member',
    'push_crew_answer', 'push_follow', 'push_meeting_reminders') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname in ('is_crew_member', 'is_crew_admin', 'in_crew_or_invited', 'is_event_sender', 'is_chat_member', 'message_time', 'crew_add', 'crew_create', 'crew_remove', 'crew_set_admin',
      'crew_edit', 'crew_new_invite', 'crew_accept', 'crew_peek', 'crew_join', 'crew_advance', 'crew_pic', 'chat_open', 'crew_state', 'register_push_token') then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;
grant execute on function public.push_secret_ok(text) to service_role;

-- Live updates; each listener only hears rows its own policies let it read. Deletes are left out: Realtime sends a deleted
-- row's key to every listener without checking policies, which would tell strangers who left which crew.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime set (publish = 'insert, update');
    alter publication supabase_realtime add table public.crew_members, public.crew_events, public.crew_answers, public.crew_messages, public.chat_members, public.chat_messages, public.follows;
  end if;
end $$;

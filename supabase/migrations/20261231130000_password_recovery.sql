-- A forgotten password, by an optional email address (owner's decision, 2026-12-31), and a problem report from the log-in screen.
--
-- The address is never put in auth.users or public.users: every signed-in account can read public.users. It sits in a table of its
-- own that only its owner reads back, and an account keeps logging in with its hidden placeholder address.
-- Codes are made and checked here and sent by the Edge Function `recover-account`, the only caller of the recovery_* functions.
-- The app works before and after this is applied: without it, the recovery parts say they are not available.

-- ================================================================ 1. who is asking
-- The caller's network address, scrambled: tells sources apart, says nothing about who. Null when there is none.
create function public.scrambled_source(p_ip text) returns text language sql stable security definer set search_path = '' as $$
  select case when btrim(coalesce(p_ip, '')) = '' then null
    else left(md5(btrim(p_ip) || coalesce((select decrypted_secret from vault.decrypted_secrets where name = 'push_secret'), '')), 10) end $$;
create function public.request_ip() returns text language plpgsql stable set search_path = '' as $$
declare h jsonb;
begin
  begin h := nullif(current_setting('request.headers', true), '')::jsonb; exception when others then return null; end;
  return coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1));
end $$;

-- The account a typed username means, in any case. Old accounts whose names differ only by case: the exact one first.
create function public.account_of(p_username text) returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.users where lower(username) = lower(btrim(p_username)) order by (username = btrim(p_username)) desc, created_at limit 1 $$;
-- Log-in: the hidden address behind a username, in any case. Nothing else about the account.
create function public.login_address(p_username text) returns text language sql stable security definer set search_path = '' as $$
  select email from public.users where id = public.account_of(p_username) $$;

-- ================================================================ 2. the address and the codes
create table public.recovery_emails (
  user_id uuid primary key references public.users(id) on delete cascade,
  email text not null check (length(email) between 6 and 254),
  verified_at timestamptz not null default now()
);
create table public.recovery_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  purpose text not null check (purpose in ('verify', 'reset')),
  email text not null,
  code_hash text not null,
  source text,
  tries int not null default 0,
  created_at timestamptz not null default now(),
  used_at timestamptz
);
create index recovery_codes_user_idx on public.recovery_codes(user_id, purpose, created_at desc);
create index recovery_codes_source_idx on public.recovery_codes(source, created_at desc);
alter table public.recovery_emails enable row level security; -- no policies on either: the functions only
alter table public.recovery_codes enable row level security;
revoke all on public.recovery_emails, public.recovery_codes from public, anon, authenticated;
grant select, insert, update, delete on public.recovery_emails, public.recovery_codes to service_role;

create function public.my_recovery_email() returns text language sql stable security definer set search_path = '' as $$
  select email from public.recovery_emails where user_id = auth.uid() $$;
create function public.remove_recovery_email() returns void language sql security definer set search_path = '' as $$
  delete from public.recovery_codes where user_id = auth.uid();
  delete from public.recovery_emails where user_id = auth.uid() $$;

-- A new code. Null when one was made less than a minute ago, or there were too many: 5 an hour and 10 a day for an account,
-- 60 an hour from one network (a school's Wi-Fi is one network).
create function public.recovery_new_code(p_user uuid, p_purpose text, p_email text, p_source text) returns text language plpgsql security definer set search_path = '' as $$
declare code text; new_id uuid := gen_random_uuid();
begin
  perform pg_advisory_xact_lock(hashtextextended('recovery:' || p_user, 0)); -- two requests at once count each other
  if exists (select 1 from public.recovery_codes where user_id = p_user and purpose = p_purpose and created_at > now() - interval '55 seconds')
    or (select count(*) from public.recovery_codes where user_id = p_user and purpose = p_purpose and created_at > now() - interval '1 hour') >= 5
    or (select count(*) from public.recovery_codes where user_id = p_user and purpose = p_purpose and created_at > now() - interval '1 day') >= 10
    or (p_source is not null and (select count(*) from public.recovery_codes where source = p_source and created_at > now() - interval '1 hour') >= 60) then return null; end if;
  code := lpad((('x' || encode(extensions.gen_random_bytes(7), 'hex'))::bit(56)::bigint % 100000000)::text, 8, '0');
  insert into public.recovery_codes (id, user_id, purpose, email, code_hash, source) values (new_id, p_user, p_purpose, p_email, encode(sha256((new_id || code)::bytea), 'hex'), p_source);
  return code;
end $$;

-- Adding or replacing the address: the code goes to the new address, and the old one keeps working until it is confirmed.
create function public.recovery_start_verify(p_user uuid, p_email text, p_ip text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare code text;
begin
  code := public.recovery_new_code(p_user, 'verify', p_email, public.scrambled_source(p_ip));
  if code is null then return jsonb_build_object('error', 'wait'); end if;
  return (select jsonb_build_object('code', code, 'email', p_email, 'username', u.username, 'lang', coalesce(u.language, 'he')) from public.users u where u.id = p_user);
end $$;
-- A forgotten password. Null for no such account, no confirmed address or too many requests: the caller answers the same to all.
create function public.recovery_start_reset(p_username text, p_ip text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare who uuid := public.account_of(p_username); mail text; code text;
begin
  select email into mail from public.recovery_emails where user_id = who;
  if mail is null then return null; end if;
  code := public.recovery_new_code(who, 'reset', mail, public.scrambled_source(p_ip));
  if code is null then return null; end if;
  return (select jsonb_build_object('code', code, 'email', mail, 'username', u.username, 'lang', coalesce(u.language, 'he')) from public.users u where u.id = who);
end $$;

-- Is this the newest code, within 15 minutes, in its first 5 tries? Every try counts, and a right one is used up.
create function public.recovery_check(p_user uuid, p_purpose text, p_code text) returns text language plpgsql security definer set search_path = '' as $$
declare c public.recovery_codes;
begin
  update public.recovery_codes set tries = tries + 1
    where id = (select id from public.recovery_codes where user_id = p_user and purpose = p_purpose order by created_at desc limit 1)
      and used_at is null and tries < 5 and created_at > now() - interval '15 minutes' returning * into c;
  if c.id is null or c.code_hash <> encode(sha256((c.id || coalesce(p_code, ''))::bytea), 'hex') then return null; end if;
  update public.recovery_codes set used_at = now() where id = c.id and used_at is null;
  if not found then return null; end if;
  return c.email;
end $$;
create function public.recovery_finish_verify(p_user uuid, p_code text) returns text language plpgsql security definer set search_path = '' as $$
declare mail text := public.recovery_check(p_user, 'verify', p_code);
begin
  if mail is null then return null; end if;
  insert into public.recovery_emails (user_id, email) values (p_user, mail) on conflict (user_id) do update set email = excluded.email, verified_at = now();
  delete from public.recovery_codes where user_id = p_user and purpose = 'reset'; -- codes sent to the old address
  return mail;
end $$;
-- Whose password may be changed now, or null.
create function public.recovery_finish_reset(p_username text, p_code text) returns uuid language plpgsql security definer set search_path = '' as $$
declare who uuid := public.account_of(p_username);
begin
  return case when public.recovery_check(who, 'reset', p_code) is null then null else who end;
end $$;

-- ================================================================ 3. a problem report from the log-in screen
-- The one thing written without an account, because whoever needs it cannot get into theirs. `claimed_username` is only what was
-- typed: nobody checked it, and the dashboard says so.
alter table public.contact_messages drop constraint contact_messages_kind_check;
alter table public.contact_messages add constraint contact_messages_kind_check check (kind in ('bug', 'question', 'idea', 'other', 'signin'));
alter table public.contact_messages add column claimed_username text check (length(claimed_username) <= 40), add column source text;

create function public.send_signin_report(p_username text, p_body text, p_reply_to text default null, p_device text default null) returns void language plpgsql security definer set search_path = '' as $$
declare src text := public.scrambled_source(public.request_ip());
begin
  if (select count(*) from public.contact_messages where kind = 'signin' and created_at > now() - interval '1 day') >= 200
    or (src is not null and (select count(*) from public.contact_messages where source = src and created_at > now() - interval '1 day') >= 20) then raise exception 'too many messages'; end if;
  insert into public.contact_messages (user_id, kind, body, reply_to, device, claimed_username, source)
    values (null, 'signin', btrim(left(p_body, 1000)), nullif(btrim(left(p_reply_to, 100)), ''), left(p_device, 200), nullif(btrim(left(p_username, 40)), ''), src);
end $$;

create or replace function public.admin_contact_list(p_password text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.dashboard_password_ok(p_password) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(row_to_json(x)) from (
    select c.id, c.kind, c.body, c.reply_to, c.device, c.created_at, c.handled_at, u.username, c.claimed_username,
      c.kind = 'signin' and exists (select 1 from public.recovery_emails r where r.user_id = public.account_of(c.claimed_username)) as has_recovery_email
    from public.contact_messages c left join public.users u on u.id = c.user_id
    order by (c.handled_at is not null), c.created_at desc limit 300) x), '[]');
end $$;

-- ================================================================ 4. nothing kept longer than needed
create function public.forget_recovery_codes() returns void language sql security definer set search_path = '' as $$
  delete from public.recovery_codes where created_at < now() - interval '2 days';
  update public.contact_messages set source = null where source is not null and created_at < now() - interval '30 days' $$;
select cron.schedule('forget-recovery-codes', '35 1 * * *', 'select public.forget_recovery_codes()');

-- ================================================================ 5. who may call what
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in (
    'scrambled_source', 'request_ip', 'account_of', 'login_address', 'my_recovery_email', 'remove_recovery_email', 'recovery_new_code', 'recovery_start_verify',
    'recovery_start_reset', 'recovery_check', 'recovery_finish_verify', 'recovery_finish_reset', 'send_signin_report', 'forget_recovery_codes') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname in ('login_address', 'send_signin_report') then execute format('grant execute on function %s to anon, authenticated', f.sig);
    elsif f.proname in ('my_recovery_email', 'remove_recovery_email') then execute format('grant execute on function %s to authenticated', f.sig);
    elsif f.proname in ('recovery_start_verify', 'recovery_start_reset', 'recovery_finish_verify', 'recovery_finish_reset') then execute format('grant execute on function %s to service_role', f.sig);
    end if;
  end loop;
end $$;

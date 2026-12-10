-- Achievements, levelled up (2026-12-11).
-- The app already records saves, follows, reviews and the days it was opened; three new achievements need
-- a few more facts, and one needs to know who invited whom. Written with the app change; applied when the
-- owner decides (until then the app treats these as zero and nothing breaks).
--
-- Levels are stored as their own keys in user_achievements (collector_silver, streak_gold…), which its
-- existing key check (^[a-z_]{2,40}$) already allows, so that table is unchanged.

-- 1. Counted actions, once per thing: a day the map was opened ('map', ref = the date),
--    an activity shared ('share', ref = activity id), an activity gone to on trust ('went', ref = activity id).
--    Owner-only, like user_events. 'went' can be taken back, so delete is allowed too.
create table if not exists public.user_actions (
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null check (kind in ('map', 'share', 'went')),
  ref text not null check (length(ref) between 1 and 80),
  at timestamptz not null default now(),
  primary key (user_id, kind, ref)
);

alter table public.user_actions enable row level security;

create policy "actions_select_own" on public.user_actions
  for select using (auth.uid() = user_id);
create policy "actions_insert_own" on public.user_actions
  for insert with check (auth.uid() = user_id);
create policy "actions_delete_own" on public.user_actions
  for delete using (auth.uid() = user_id);

grant select, insert, delete on public.user_actions to authenticated;

-- 2. Who invited whom, for the "bring a friend" achievement. Set once, by the new account itself, through
--    claim_inviter(), and only within a day of signing up; never to itself. A trigger holds those rules
--    so a direct update can't get around them either.
alter table public.users add column if not exists invited_by uuid references public.users (id) on delete set null;

create or replace function public.users_invited_by_guard()
returns trigger
language plpgsql
as $$
begin
  if new.invited_by is distinct from old.invited_by then
    if old.invited_by is not null then
      raise exception 'invited_by is already set';
    end if;
    if new.invited_by = new.id then
      raise exception 'an account cannot invite itself';
    end if;
    if new.created_at < now() - interval '1 day' then
      raise exception 'an inviter can only be set right after signing up';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists users_invited_by_guard on public.users;
create trigger users_invited_by_guard
  before update of invited_by on public.users
  for each row execute function public.users_invited_by_guard();

create or replace function public.claim_inviter(p_username text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare inviter uuid;
begin
  select id into inviter from public.users where lower(username) = lower(p_username);
  if inviter is null or inviter = auth.uid() then return; end if;
  update public.users set invited_by = inviter where id = auth.uid() and invited_by is null;
end;
$$;

-- How many accounts this user invited: only the count comes back, never who.
create or replace function public.invite_count()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer from public.users where invited_by = auth.uid();
$$;

revoke all on function public.claim_inviter(text) from public, anon;
revoke all on function public.invite_count() from public, anon;
grant execute on function public.claim_inviter(text) to authenticated;
grant execute on function public.invite_count() to authenticated;

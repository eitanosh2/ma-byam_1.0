-- Phone push tokens (Expo push service). One row per phone; a person may have several.
create table if not exists public.push_tokens (
  token text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  platform text,
  created_at timestamptz not null default now()
);
create index if not exists push_tokens_user_idx on public.push_tokens(user_id);
alter table public.push_tokens enable row level security;
-- a person manages only their own phones; sending uses the service role (the send-push function)
create policy push_tokens_owner on public.push_tokens for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.push_tokens to authenticated;

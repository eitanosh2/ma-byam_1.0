-- Crews ask first (2026-12-11): a user can choose to be asked before anyone adds them to a crew.
-- false (the default) keeps today's behaviour: a friend who adds you puts you straight in.
-- users_select_all already lets a friend's device read it; users can update only their own row.
alter table public.users add column if not exists crew_join_ask boolean not null default false;

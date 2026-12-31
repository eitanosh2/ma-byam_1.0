-- Profiles are for signed-in accounts. users_select_all let anyone read every row of public.users without an account, so whoever
-- was blocked (users_hide_from_blocked, trial_run) only had to sign out to see the profile again. What is open to guests now is
-- the two answers signing up and logging in need, for one username at a time: username_taken() here, and login_address() from
-- password_recovery, which has to be in the database before this.
--
-- Publish the app that calls them first: an app from before them reads the table, and can no longer log in.

drop policy "users_select_all" on public.users;
-- users_hide_from_blocked still narrows this one. The grant to anon stays: policies of other tables look at users, and without
-- it a guest's request there would fail instead of finding nothing.
create policy "users_select_signed_in" on public.users for select to authenticated using (true);

-- Sign-up: is the name taken, in any case (the hidden e-mail is lower-cased)?
create function public.username_taken(p_username text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.users where lower(username) = lower(p_username)) $$;

revoke all on function public.username_taken(text) from public;
grant execute on function public.username_taken(text) to anon, authenticated;

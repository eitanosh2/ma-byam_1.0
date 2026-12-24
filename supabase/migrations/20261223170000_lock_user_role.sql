-- Anyone could update their own public.users row, `role` included, and so make themselves organizer or admin, who may
-- edit and delete activities. The app never writes a role. From here on only the database's own side (the dashboard, the
-- service role, migrations) can: a request that arrives through the API as anon or authenticated is refused.
-- Not security definer on purpose: current_user has to be whoever is asking.
create function public.users_role_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated')
     and new.role is distinct from (case when tg_op = 'INSERT' then 'teen' else old.role::text end)::public.user_role then
    raise exception 'role cannot be changed' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger users_role_guard before insert or update on public.users for each row execute function public.users_role_guard();

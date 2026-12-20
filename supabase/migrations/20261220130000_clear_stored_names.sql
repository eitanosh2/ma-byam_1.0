-- The app no longer collects first or last names, only the username (2026-12-20, owner's call).
-- Clears the names already stored and makes sure none can be stored again: an old copy of the app
-- still open somewhere may still send them, so a trigger blanks them on every write.
-- The columns are kept (not dropped) so such an old copy can still save its other answers;
-- dropping them would make its whole upsert fail.

update public.user_preferences
set first_name = null, last_name = null
where first_name is not null or last_name is not null;

create or replace function public.user_preferences_no_names()
returns trigger
language plpgsql
as $$
begin
  new.first_name := null;
  new.last_name := null;
  return new;
end;
$$;

drop trigger if exists user_preferences_no_names on public.user_preferences;
create trigger user_preferences_no_names
  before insert or update on public.user_preferences
  for each row execute function public.user_preferences_no_names();

comment on column public.user_preferences.first_name is 'Not collected since 2026-12-20; always null (trigger user_preferences_no_names).';
comment on column public.user_preferences.last_name is 'Not collected since 2026-12-20; always null (trigger user_preferences_no_names).';

-- The onboarding questionnaire now asks for the school before the grade.
-- Owner-only like the rest of user_preferences (names, age, area live here too).
alter table public.user_preferences
  add column if not exists school text;

alter table public.user_preferences
  drop constraint if exists user_preferences_school_length,
  add constraint user_preferences_school_length check (school is null or char_length(school) <= 60);

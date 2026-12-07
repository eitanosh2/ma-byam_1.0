-- One table for everything: clubs, courses, lectures, shows, events… and now
-- jobs (תעסוקה) and volunteering (מעורבות חברתית) too, all in public.activities.
-- `activity_type` says which it is:
--
--   club, course, workshop, lecture, event, show, camp, tour, competition, other
--   job        – work for teens
--   volunteer  – a social-involvement placement
--
-- Replaces the separate jobs / volunteering tables and the listings view made
-- by 20261206160000 / 20261206170000 (both empty: no scrape had written them).
-- One table means favourites, reviews, search, the map and the filters work
-- for every kind with no second code path.
--
-- Required fields depend on the type, enforced by activities_required_fields:
--   activity  – title, description, start and end time, location name,
--               age_min or age_max, price, registration link, source link
--   job       – title, business (organization_name), role description
--               (description), location name, ages, and a contact
--               (contact_phone, contact_email or registration_url)
--   volunteer – title only
-- Everything else is optional.

-- ---------------------------------------------------------------- the type

alter type public.activity_type_enum add value if not exists 'job';
alter type public.activity_type_enum add value if not exists 'volunteer';

-- ------------------------------------------------ the old separate tables

drop view if exists public.listings;
drop table if exists public.jobs;
drop table if exists public.volunteering;
drop type if exists public.job_type_enum;
drop type if exists public.volunteer_type_enum;

-- ---------------------------------------------------- columns for the new kinds

-- Volunteering may have no description, organization or place: those stop
-- being NOT NULL here and are required per type by the CHECK below instead.
alter table public.activities
  alter column description drop not null,
  alter column organization_name drop not null,
  alter column location_name drop not null;

alter table public.activities
  -- What kind of job / volunteering, from the post's or the section's words
  -- (sales, kitchen, delivery… / elderly, food, animals…). Null for activities.
  add column if not exists subtype text,

  -- shared by jobs and volunteering
  add column if not exists contact_name text,
  add column if not exists contact_note text,          -- every contact line as written, when there are several
  add column if not exists requirements text,          -- the post's own list of conditions

  -- jobs
  add column if not exists employment_type text
    check (employment_type in ('shifts', 'part_time', 'full_time', 'summer', 'one_time', 'other')),
  add column if not exists shifts_per_week_min int check (shifts_per_week_min between 0 and 14),
  add column if not exists shifts_per_week_max int check (shifts_per_week_max between 0 and 14),
  add column if not exists shift_note text,
  add column if not exists weekend_required boolean,
  add column if not exists license_required text,
  add column if not exists immediate_start boolean,
  add column if not exists hourly_wage numeric(6, 2),
  add column if not exists pay_note text,

  -- volunteering
  add column if not exists youth_role text,            -- what the volunteer does ("תפקיד המתנסה")
  add column if not exists frequency_note text,        -- "סביב חגים", "אחת לשבוע"…
  add column if not exists school_year text,           -- e.g. תשפ"ז, for an annual booklet
  add column if not exists requires_commitment boolean,
  add column if not exists commitment_note text,
  add column if not exists counts_as_school_hours boolean,
  add column if not exists group_friendly boolean,     -- a whole class can come together
  add column if not exists source_section text,        -- the booklet section the page sits in
  add column if not exists source_slide int,           -- page number in the booklet
  add column if not exists name_source text check (name_source in ('logo', 'heading', 'text')),
  add column if not exists logo_text text;

create index if not exists activities_subtype_idx on public.activities (activity_type, subtype);

-- ------------------------------------------------- required fields, per type

alter table public.activities drop constraint if exists activities_required_fields;
alter table public.activities
  add constraint activities_required_fields check (
    btrim(title) <> ''
    and case
      when activity_type::text = 'volunteer' then true
      when activity_type::text = 'job' then
        coalesce(btrim(organization_name), '') <> ''
        and coalesce(btrim(description), '') <> ''
        and coalesce(btrim(location_name), '') <> ''
        and (age_min is not null or age_max is not null)
        and (contact_phone is not null or contact_email is not null or registration_url is not null)
      else
        coalesce(btrim(description), '') <> ''
        and coalesce(btrim(location_name), '') <> ''
        and start_time is not null
        and end_time is not null
        and (age_min is not null or age_max is not null)
        and price is not null
        and coalesce(btrim(registration_url), '') <> ''
        and coalesce(btrim(source_url), '') <> ''
    end
  ) not valid;

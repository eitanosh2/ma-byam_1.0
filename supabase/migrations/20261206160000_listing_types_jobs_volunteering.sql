-- Three kinds of listing, each in its own table with its own required fields:
--
--   activities   – clubs, courses, workshops, lectures, events, shows… (existing)
--                  now with activity_type saying which of those it is.
--   jobs         – work for teens (new). Not an activity: a role at a business.
--   volunteering – social-involvement placements (new).
--
-- `listings` is a read-only view over all three, one row per published item
-- with listing_type = 'activity' | 'job' | 'volunteer', for a combined feed.
--
-- Why three tables and not one: favourites, reviews and the live app are keyed
-- to activities, and the three kinds require different fields. Separate
-- tables let the database itself refuse a row that lacks its own required
-- fields, without forcing every activity column onto a job or vice versa.
--
-- Required fields are enforced twice: the scraper skips an item that lacks
-- one (refine(), buildJobRow(), buildVolunteerRow()), and the CHECK
-- constraints below refuse it if anything else tries. Every other column is
-- optional: stored when the source states it, left null when it doesn't.

-- ---------------------------------------------------------------------------
-- Activities: which kind of activity, and the required fields.
-- ---------------------------------------------------------------------------

create type public.activity_type_enum as enum (
  'club', 'course', 'workshop', 'lecture', 'event', 'show', 'camp', 'tour', 'competition', 'other'
);

alter table public.activities add column activity_type public.activity_type_enum;

-- Existing rows, from their titles; the next scrape recomputes every row anyway.
-- Done before the constraint below, so this update is never checked against it.
update public.activities set activity_type = case
  when title ~ 'הרצא' then 'lecture'
  when title ~ 'סדנ' then 'workshop'
  when title ~ '(מופע|הופעה|הצגה|קונצרט)' then 'show'
  when title ~ '(מחנה|קייטנ)' then 'camp'
  when title ~ 'קורס' or source_page like '%imj.org.il%' then 'course'
  when item_kind = 'event' then 'event'
  else 'club'
end::public.activity_type_enum;

alter table public.activities
  alter column activity_type set default 'other',
  alter column activity_type set not null;

create index activities_activity_type_idx on public.activities (activity_type);

-- Required for an activity: title, description, start and end time, location
-- name, at least one of age_min / age_max, price (is_free follows from it),
-- registration link, status, source link and updated date. title, description,
-- location_name, status and updated_at were already NOT NULL.
-- NOT VALID: enforced on every insert and update from now on, without
-- re-checking rows already stored (the scraper's recheck pass handles those).
alter table public.activities
  add constraint activities_required_fields check (
    btrim(title) <> ''
    and btrim(description) <> ''
    and btrim(location_name) <> ''
    and start_time is not null
    and end_time is not null
    and (age_min is not null or age_max is not null)
    and price is not null
    and registration_url is not null and btrim(registration_url) <> ''
    and source_url is not null and btrim(source_url) <> ''
  ) not valid;

-- ---------------------------------------------------------------------------
-- Jobs
-- ---------------------------------------------------------------------------

create type public.job_type_enum as enum (
  'sales', 'food_service', 'kitchen', 'delivery', 'cleaning', 'customer_service',
  'childcare', 'tutoring', 'events', 'office', 'other'
);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),

  -- Required: business name, role description, location, ages, contact details.
  title text not null,                 -- the role as a headline ("מוכרים/ות"), or the business when the post names none
  employer_name text not null,         -- שם העסק
  role_description text not null,      -- תיאור התפקיד, as the post words it
  location_name text not null,         -- branch / address as written
  age_min int,
  age_max int,
  contact_name text,
  contact_phone text,
  contact_email text,
  apply_url text,

  -- Classification, set by the scraper from the post's words.
  job_type public.job_type_enum not null default 'other',
  employment_type text check (employment_type in ('shifts', 'part_time', 'full_time', 'summer', 'one_time', 'other')),

  -- Optional details.
  requirements text,                   -- the post's own list of conditions
  shifts_per_week_min int check (shifts_per_week_min between 0 and 14),
  shifts_per_week_max int check (shifts_per_week_max between 0 and 14),
  shift_note text,                     -- hours of the shifts, as written
  weekend_required boolean,            -- Friday / Saturday night shift is mandatory
  license_required text,               -- e.g. 'אופנוע' for couriers
  immediate_start boolean,
  hourly_wage numeric(6, 2),
  pay_note text,
  address text,
  neighborhood text,
  city text not null default 'ירושלים',
  image_url text,

  -- Status and source.
  status text not null default 'open' check (status in ('open', 'filled', 'closed')),
  is_published boolean not null default false,
  source_url text not null unique,     -- the post's own address: upsert key
  source_name text,
  source_page text,                    -- the listing page it was read from
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint jobs_required_text check (
    btrim(title) <> '' and btrim(employer_name) <> '' and btrim(role_description) <> '' and btrim(location_name) <> ''
  ),
  constraint jobs_ages_required check (age_min is not null or age_max is not null),
  constraint jobs_age_range check (age_min is null or age_max is null or age_min <= age_max),
  constraint jobs_contact_required check (
    contact_phone is not null or contact_email is not null or apply_url is not null
  )
);

create index jobs_job_type_idx on public.jobs (job_type);
create index jobs_neighborhood_idx on public.jobs (neighborhood);
create index jobs_source_page_idx on public.jobs (source_page, last_seen_at);

create trigger jobs_set_updated_at
  before update on public.jobs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Volunteering (מעורבות חברתית)
-- ---------------------------------------------------------------------------

create type public.volunteer_type_enum as enum (
  'elderly', 'food', 'children_youth', 'families', 'special_needs', 'health',
  'environment', 'animals', 'culture_arts', 'education', 'leadership',
  'community_events', 'other'
);

create table public.volunteering (
  id uuid primary key default gen_random_uuid(),

  -- Required: the name.
  title text not null,

  -- Classification, set by the scraper from the section and the words.
  volunteer_type public.volunteer_type_enum not null default 'other',

  -- Optional details.
  description text,
  youth_role text,                     -- what the volunteer does ("תפקיד המתנסה")
  organization_name text,
  location_name text,
  address text,
  neighborhood text,
  schedule_days int[] check (schedule_days <@ array[0, 1, 2, 3, 4, 5, 6]),  -- 0 = Sunday
  start_time time,
  end_time time,
  schedule_note text,                  -- days and hours as written ("גמיש", "ימים ב'-ה' 19:00-23:00")
  frequency_note text,                 -- "סביב חגים", "אחת לשבוע"…
  is_ongoing boolean,
  start_date date,
  end_date date,
  school_year text,                    -- e.g. תשפ"ז, for an annual booklet
  age_min int,
  age_max int,
  grades text,
  requires_commitment boolean,
  commitment_note text,
  counts_as_school_hours boolean,      -- recognised for the school's social-involvement hours
  group_friendly boolean,              -- a whole class can come together
  contact_name text,
  contact_phone text,
  contact_email text,
  contact_note text,                   -- every contact line as written, when there are several
  signup_url text,
  image_url text,

  -- Status and source.
  status text not null default 'open' check (status in ('open', 'full', 'closed')),
  is_published boolean not null default false,
  source_url text not null unique,     -- upsert key
  source_name text,
  source_page text,
  source_section text,                 -- the booklet section the page sits in
  source_slide int,                    -- page number in the booklet
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint volunteering_title_required check (btrim(title) <> ''),
  constraint volunteering_age_range check (age_min is null or age_max is null or age_min <= age_max)
);

create index volunteering_type_idx on public.volunteering (volunteer_type);
create index volunteering_neighborhood_idx on public.volunteering (neighborhood);
create index volunteering_source_page_idx on public.volunteering (source_page, last_seen_at);

create trigger volunteering_set_updated_at
  before update on public.volunteering
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Access: published rows are public, like activities; only the scraper
-- (service role) writes. New tables need explicit grants here, because
-- auto_expose_new_tables is unset (see CLAUDE.md).
-- ---------------------------------------------------------------------------

alter table public.jobs enable row level security;
alter table public.volunteering enable row level security;

create policy "jobs_select_published" on public.jobs
  for select using (is_published);
create policy "volunteering_select_published" on public.volunteering
  for select using (is_published);

grant select on public.jobs, public.volunteering to anon, authenticated;
grant select, insert, update, delete on public.jobs, public.volunteering to service_role;

-- ---------------------------------------------------------------------------
-- One feed over all three. security_invoker: the caller's own RLS applies.
-- ---------------------------------------------------------------------------

create view public.listings with (security_invoker = true) as
  select id, 'activity'::text as listing_type, activity_type::text as subtype,
         title, description, organization_name as organization_name,
         location_name, neighborhood, age_min, age_max, image_url,
         status::text as status, source_url, updated_at
    from public.activities where is_published
  union all
  select id, 'job', job_type::text,
         title, role_description, employer_name,
         location_name, neighborhood, age_min, age_max, image_url,
         status, source_url, updated_at
    from public.jobs where is_published
  union all
  select id, 'volunteer', volunteer_type::text,
         title, description, organization_name,
         location_name, neighborhood, age_min, age_max, image_url,
         status, source_url, updated_at
    from public.volunteering where is_published;

grant select on public.listings to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Pictures read from a source whose own links expire (Canva signs its image
-- links for a few hours) are copied here by the scraper. Public read; only the
-- service role writes, so no storage policy is needed.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-images', 'listing-images', true, 5242880,
        array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

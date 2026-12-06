-- Places: every activity gets a point on the map, and "jobs" becomes a category.
--
-- Coordinates are filled from a small venue table by a trigger, so rows the
-- weekly scraper writes later get a point without the scraper knowing anything
-- about maps. The points are approximate (venue or neighbourhood level) — good
-- enough for "how far from me" and a pin, not for turn-by-turn directions; a row
-- can always be corrected by setting its lat/lng directly (the trigger only
-- fills a null).

alter type category_enum add value if not exists 'jobs';

alter table public.activities
  add column if not exists lat double precision,
  add column if not exists lng double precision;

alter table public.activities
  drop constraint if exists activities_lat_range,
  drop constraint if exists activities_lng_range,
  add constraint activities_lat_range check (lat is null or (lat between -90 and 90)),
  add constraint activities_lng_range check (lng is null or (lng between -180 and 180));

-- Lower priority wins: a named venue beats the neighbourhood it sits in.
create table if not exists public.venue_coords (
  pattern text primary key,          -- matched with ILIKE against location_name, then neighbourhood
  priority int not null default 10,
  lat double precision not null,
  lng double precision not null
);

-- Server-side only: read by the trigger below, never by the client.
alter table public.venue_coords enable row level security;

insert into public.venue_coords (pattern, priority, lat, lng) values
  ('%מוזיאון ישראל%',          1, 31.7723, 35.2043),
  ('%פריזמה%',                 1, 31.7660, 35.1815),
  ('%זיו ומרקס%',              1, 31.7845, 35.1895),
  ('%רמות אלון%',              2, 31.8200, 35.1890),
  ('%ארנונה%',                 2, 31.7490, 35.2250),
  ('%גילה%',                   3, 31.7345, 35.1885),
  ('%בית הכרם%',               3, 31.7845, 35.1895),
  ('%קריית היובל%',            3, 31.7655, 35.1810),
  ('%קרית היובל%',             3, 31.7655, 35.1810),
  ('%קריית מנחם%',             3, 31.7500, 35.1625),
  ('%קרית מנחם%',              3, 31.7500, 35.1625),
  ('%תלפיות%',                 3, 31.7490, 35.2250),
  ('%לב העיר%',                3, 31.7815, 35.2185),
  ('%מרכז העיר%',              3, 31.7815, 35.2185),
  ('%רמות%',                   4, 31.8200, 35.1890)
on conflict (pattern) do nothing;

create or replace function public.set_activity_coords()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  hit record;
begin
  if new.lat is not null and new.lng is not null then
    return new;
  end if;

  select v.lat, v.lng into hit
  from public.venue_coords v
  where coalesce(new.location_name, '') ilike v.pattern
     or coalesce(new.neighborhood, '') ilike v.pattern
  order by v.priority, length(v.pattern) desc
  limit 1;

  if found then
    new.lat := hit.lat;
    new.lng := hit.lng;
  end if;
  return new;
end;
$$;

drop trigger if exists activities_set_coords on public.activities;
create trigger activities_set_coords
  before insert or update of location_name, neighborhood, lat, lng on public.activities
  for each row execute function public.set_activity_coords();

-- Fill what is already there (a no-op update fires the trigger).
update public.activities set lat = null where lat is null;

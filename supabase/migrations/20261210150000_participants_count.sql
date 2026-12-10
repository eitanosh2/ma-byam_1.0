-- How many people are already in an activity, when the organizer publishes it.
-- With capacity this gives the places left (spots_left = capacity - participants_count).
alter table public.activities add column if not exists participants_count int check (participants_count is null or participants_count >= 0);

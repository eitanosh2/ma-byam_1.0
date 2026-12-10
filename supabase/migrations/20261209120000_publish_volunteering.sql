-- The app now shows volunteering (no price, place or link needed), so publish what the booklet gave.
update public.activities set is_published = true where activity_type = 'volunteer' and is_published = false;

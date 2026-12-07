-- Volunteering names from the logos.
--
-- In the booklet most places are named only in their logo picture; the text
-- under it is a description. The scraper has Firecrawl OCR the picture and uses
-- the name written in it. These columns record where each row's name came from,
-- so a wrong reading can be found and checked:
--   name_source = 'logo'    – read from the picture by OCR
--               = 'heading' – the page's text names it (a heading, or "X הינו…")
--               = 'text'    – the best the text offers (a short line or the
--                             first sentence), because the picture had no
--                             readable name
--   logo_text   – everything the OCR read in the picture, as it read it.

alter table public.volunteering
  add column if not exists name_source text check (name_source in ('logo', 'heading', 'text')),
  add column if not exists logo_text text;

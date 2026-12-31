# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Working in parallel (rules for every session, local or cloud)

Several sessions may work on this repo at once. These rules keep them from overwriting each other or changing the live app by accident. They were set by the owner on 2026-12-30; only the owner can waive one.

**Before starting**
1. `git fetch`, then create your own branch from the latest `origin/trial-run`, named for the task (`fix-chat-scroll`). After the trial's code is merged into `master`, start from `origin/master` instead. Never commit straight to `trial-run` or `master`, and never share a branch or a working folder with another session.
2. State your area: the files or folders the task needs. Look at what other unmerged branches touch (`git branch -r --no-merged origin/trial-run`, then `git diff --name-only origin/trial-run...origin/<branch>`; old branches from finished work can be ignored). If an active one overlaps, tell the owner and wait, or take a part that doesn't overlap.

**Shared files: one session at a time**
- `app-native/src/lib/app.ts`, `strings.ts`, `crews.ts`, `app-native/src/components/ui/`, `components/fields/`, `app-native/global.css`, `src/theme.ts`, `package.json` and the lock files, `CLAUDE.md`, `HANDOFF.md`.
- Two tasks that both need substantial changes in one of these run one after the other. Otherwise keep the edit small: add only your own lines; don't reformat, reorder or rename. Put new code in a new file where that makes sense.
- `supabase/migrations/`: only one session at a time writes migrations. Never edit or rename an existing one; add a new file whose timestamp is later than every migration on any active branch.

**While working**
- Stay in the stated area. Report a problem found elsewhere; don't fix it in the same branch.
- Commit and push your own branch often: uncommitted work in a paused cloud session can be lost.
- Never force-push a shared branch, and never delete or reset another session's branch or changes.

**Merging: one branch at a time, only after the owner approves**
1. Merge the latest `origin/trial-run` into your branch. Resolve conflicts by keeping both sides' intent; if that isn't clear, ask.
2. Run `npm run typecheck` in `app-native/` and check the changed screens again. Report failures; don't merge with any.
3. Merge into `trial-run` and push. Every other open branch then repeats step 1 before its own merge.

**Only the launch session, on the owner's computer, with the owner's explicit OK each time**
- Pushing or merging to `master` (GitHub Pages publishes from it), and rebuilding the generated site in `docs/`. Other sessions never commit `docs/index.html`, `docs/_expo/`, `docs/assets/` or `docs/sw.js`.
- `supabase db push`, `supabase functions deploy`, and any change to production data, secrets or settings.

**Stress and load tests** run only against a separate test Supabase project with made-up users, never against production (`soncpzmasqcjxcawhqqw`) or the live site.

## Project overview

מה בי״ם ("Mah Ba'im") is an app for teens in Jerusalem to discover activities, clubs, events, jobs and volunteering, and to arrange going together. One Expo / React Native codebase, `app-native/`, serves iOS, Android and the web; the backend is Supabase (Postgres + Auth + Storage + Edge Functions). The web build is published with GitHub Pages. Nothing is in an app store yet.

- Live app: https://eitanosh2.github.io/ma-byam_1.0/
- Repo: https://github.com/eitanosh2/ma-byam_1.0 (branch `master`). The old `noarappproject` address returns 404.
- Supabase project ref: `soncpzmasqcjxcawhqqw` (URL and publishable key are in `app-native/src/lib/supabase.ts`, see Notes)
- Test login: `testuser_mb1` / `test1234` (verified working 2026-09-17). **`admin` / `123456` no longer works** — the row still exists but the password was changed at some point, and the auth endpoint returns 400; it was documented here for a long time and cost real debugging time, so don't reinstate it without testing it first. Many other throwaway accounts exist in `public.users` from development; most have unknown passwords.
- **The Supabase project is on the free tier and pauses itself after roughly a week of inactivity.** When paused its subdomain stops resolving entirely (`nslookup` returns NXDOMAIN) and `supabase projects list` reports `INACTIVE`. Nothing is lost — restoring from the dashboard brings the data back intact — but it cannot be restored from the CLI; it takes a click on **Restore project** at https://supabase.com/dashboard/project/soncpzmasqcjxcawhqqw. Symptom to recognise: every DB call fails while guest browsing still works perfectly.
- Several people push to `master`. Run `git pull` before starting. `HANDOFF.md` is the operational picture (scraper, migrations, releases, open ends).

## Repo map

| Path | What it is |
|---|---|
| `app-native/` | **The app. All frontend work happens here.** Read `app-native/AGENTS.md` before using an Expo API, except its file layout: this project's one route is `app/index.tsx`, not `src/app/` |
| `docs/` | What Pages serves: the **generated** web export. Never edit `docs/index.html`, `docs/_expo/`, `docs/assets/` or `docs/sw.js` by hand |
| `docs/admin/` | The admin dashboard, a hand-written page (not part of the export) |
| `docs/variants/` | Old design explorations. Superseded, ignore |
| `supabase/` | Migrations, and the Edge Functions `scrape-activities`, `send-push` and `recover-account` |
| `tools/` | `make-icons.mjs` (PWA icons), `screen-map.mjs` (screenshots for the dashboard) |

The old single-file site is on branch `the-old-version`. Its functions (`showHome()`, `renderProfile()`, …) and its butter-yellow look no longer exist here.

## Commands

In `app-native/` (run `npm install` first):

- `npx expo start`: dev server. `w` opens the web app; the QR code opens Expo Go.
- `npm run typecheck`: `tsc --noEmit`, the only automated check. There are no tests and no linter.
- `npm run sync:notif-texts`: after editing `src/lib/notifTexts.ts`, copies it to `send-push`, which then has to be deployed.

In the repo root:

- `npm run build:web`: exports the web app to `dist-native-web/` (git-ignored). **Pushing source alone does not change the site**: the export also has to be copied into `docs/` and pushed to `master`. The exact steps are in HANDOFF, "One app: React Native".
- `npm run make-icons`, `npm run screen-map` (needs the dev server running).
- `npx supabase db push --remote`: applies pending migrations (add `--dry-run` first). Without `--remote`, CLI 3.8 targets the local stack.
- `npx supabase functions deploy <name>`: deploys an Edge Function.

## Architecture

### Frontend: `app-native/`

- **One route, own navigation.** Expo Router hosts only `app/index.tsx`, which picks a component from `SCREENS` by `S.screen`. Move with `go()`, `back()` and `goRoot()` from `src/lib/app.ts`. A new screen needs the `Screen` type, `SCREENS`, and a decision about `NO_NAV` and the guest gate. Activity detail, filters, map, send and share are overlays mounted beside the screen.
- **One mutable store.** `S` in `src/lib/app.ts` holds the state; change it, then call `notify()`. Components call `useApp()` or `useT()` to re-render.
- **Device storage** goes through `store` (`src/lib/storage.ts`), a synchronous cache over AsyncStorage filled at boot. Look at its `KEYS` list when adding a key.
- **Bottom nav:** home, favorites, social, profile, for guests too. A guest opening favorites, social, profile, crews, chats or notifications gets `LoginRequired`. Settings has no tab.
- **Look: white ground, one strong blue (`#0077B6`), neutral greys; saved hearts are red (`stamp`).** Tokens live in `global.css` and `src/theme.ts`; keep the two in sync. Headlines (`<Text display>`) are Fredoka, or Rubik in Arabic and Russian, which Fredoka lacks; body text is Assistant. Use `components/ui/*` rather than raw React Native parts.
- **Buttons use `components/ui/pressable.tsx`** with `trackFrom` and `trackAs`, never React Native's own `Pressable`: that is what names and records each press for the dashboard (`<screen>_<action>`). Guests are never recorded.
- **i18n:** `STRINGS` in `src/lib/strings.ts`, for he / ar / en / ru. No fallback: a key missing from one language shows as `undefined`. Activity content is not translated.
- **RTL:** the root view sets the direction, so a language switch needs no reload. On web `start/end` and `ps-/pe-` ignore it; use flex rows or a check on `isRtl()`.
- **Hebrew copy addresses everyone the same way.** No slashed forms (`שמר/ה`) and no masculine imperatives (`נסה`, `בחר`): use second-person past (`שמרת`), infinitives and nouns for buttons (`שמירה`, `הוספה`), impersonal phrasing (`אפשר לנסות שוב`).
- **Activities** load from the database with the last good copy kept on the device (`mb_activities_v1`), so the catalog survives a paused backend. A field the UI starts reading must be added to `ACTIVITY_COLS` in `app.ts`. Jobs and volunteering are rows of the same table and may have no description, organization, place or price.
- **Filtering is one shared state, `S.pf`**, applied by `passesPF()` / `pfActivities()`. Recommendations are scored on the device (`recommendedActivities()`).
- **Maps** are a WebView with OpenStreetMap tiles on phones and Leaflet in `ActivityMap.web.tsx`; no API key. The user's location is never sent to the database.
- **Crews and chats** (`crews.ts`, `chats.ts`) change a local copy at once; `cloud.ts` sends the changes in order from an outbox and reads back `crew_state()`. The rules are enforced in the database, because the members are minors.
- **Notifications:** `notifs.ts` is the inbox and runs while the app is open; `push.ts` registers the device; the database sends through `send-push`. Permission is asked only from a button. `public/sw.js` shows and opens notifications and nothing else: no caching, no offline mode.
- **Achievements** are defined in `achDefs.ts` and `achStrings.ts`, with levels stored as their own keys (`collector_silver`), and checked by `runAchievementCheck()`.
- **Links:** `?a=<activity id>`, `?invite=<username>`, `?crew=<code>`. Shared links use `SHARE_BASE_URL` in `app.ts`; change it if the site moves.
- **Schema lag:** the site and the database deploy separately. Add new optional `users` columns to `PROFILE_NEW_COLS`, so an older database doesn't blank the profile.

### Accounts and privacy

- **Login is by username** on top of Supabase email/password auth: sign-up makes a placeholder `<username>@mahbaim.app`, and login looks up the stored email in `public.users`. The username never changes after sign-up; `display_name` is the changeable name. The rules are `USERNAME_RE` and `PASSWORD_RE` in `format.ts`.
- **A real email is optional and only for a forgotten password.** It lives in `recovery_emails`, readable by its owner only; never put it in `public.users` (HANDOFF, "Forgotten password").
- **First and last names are not collected** (owner's call, 2026-12-20). A trigger blanks them on every write; don't bring the fields back. The questionnaire asks for age, school, grade, area and interests, and can be skipped.
- **Guests write nothing to Supabase**, except a problem report from the log-in screen (`send_signin_report`) and failed log-ins. Their preferences stay on the device.
- **Profile visibility:** `canViewProfile()` and the `favorites_select_visible` policy are the same rule; change both together. A private profile hides favourites, picture and banner. The `avatars` bucket is public, so picture privacy exists only in the UI (known gap).
- **Never invent attendance or registrations.** The register button only opens the organizer's page. "Friends who saved this" is real data, and `participants_count` is the organizer's own published number.

### Scraper

- **Every activity comes from the scraper, and its facts come from its own page.** `supabase/functions/scrape-activities/` uses Firecrawl on each listing page in `sources.json` only to *find* items (title, ages, link). Each item's own page is then parsed by `parseClubPage()` — deterministic code, no model — for weekdays, hours, price, season, description and signup link, and `refine()` rejects a row whose facts did not come from that parse (`_factsFromPage`), whose page is not about it (`pageIsAbout()`), or that lacks ages overlapping 12–18, days and hours (date and hour for a one-off), a price (0 only when the page says free), a signup link or a location. The model is kept away from facts because, checked against the pages, it invented schedules, prices and links (HANDOFF lists the cases). A page with several age groups (the museum) is read per slot, and only the slots whose grades overlap the row's count. Only sources with a parser for their item pages stay in `sources.json`. מרכז פריזמה is the one source without Firecrawl extraction: `coingRows()` reads coing.co's public API and takes days and hours from the organizer's description text by code (HANDOFF has the rules). On every source a price of 0 is stored only when the text says free in so many words (`FREE`), never because no price was found. Rows are upserted on `source_url` — the item's own page, with matnasnet's varying `ht` parameter stripped — so a re-run keeps ids, favourites and reviews; `source_page` marks a scraper row. `description` holds the page's prose, with schedule and price fragments stripped and text about young children rejected; `short_description` is left null so the detail screen doesn't print it twice. Weekly, one source per cron call, secret from Vault, ~50 credits a week — details in HANDOFF.

### Backend: Supabase

- Schema is defined by `supabase/migrations/*.sql`, applied in filename (timestamp) order. Several tables were altered after their original creation — e.g. `activities` was dropped and completely rebuilt (48-field model) in a later migration, and `user_preferences` had its "vibe" quiz columns added then removed. Read the most recent migration touching a table for its current shape rather than the table's original `CREATE`.
- `public.users` is kept in sync with `auth.users` by an `on_auth_user_created` trigger (`handle_new_user()`) — every signup automatically gets a `public.users` row; there is no separate "create profile" step in the app code.
- RLS is enabled on every table. `activities` is publicly readable only where `is_published = true`; writes are gated by `public.users.role` (`organizer`/`admin`), not row ownership (the current activities model has no `created_by`). `registrations` and `user_preferences` are strictly owner-scoped (`auth.uid() = user_id`). `favorites` is insert/delete only (no update — a pure toggle), and its **select** policy (`favorites_select_visible`) is wider than owner-only: it also allows a public account's own rows, or an accepted follower's rows, to be read by the follower — see the social/follow system note above. `follows` (`follower_id`/`followee_id`/`status`) is readable by either participant; inserting an already-`accepted` row is only allowed when the target is actually public (checked server-side, not just client-side), so approval can't be bypassed by an insert.
- **Guests cannot read `public.users`** (`20261231140000_close_guest_profile_read.sql`; before it, a blocked person only had to sign out). Before signing in the app may ask two things, for one username: `username_taken()` and `login_address()`. Don't add a way to read profiles without an account: a block cannot apply to a guest.
- Avatars use Storage bucket `avatars` (public read); objects are stored at `<user_id>/<filename>`, with owner-only write enforced via RLS on `storage.objects`.
- `activity_reviews` is the one table here whose select policy is **owner-only on purpose**. Everyone else reads through `activity_reviews_public(p_activity_id)`, a `security definer` function that returns `display_name`/`avatar_url` as null for anonymous rows and never returns `user_id` at all. Exposing the table with `using (true)` would have shipped `user_id` on every row, and every signed-in account can read `users` (`users_select_signed_in`) — so any client could have joined an "anonymous" review straight back to its author. Unlike the avatar-bucket gap below, this one is **not** a UI-level gate: anonymity is the default and the product promises it to minors, so it holds at the API. Anything that adds a second way to read reviews has to preserve that.
- **Everything is one table, `activities`, and `activity_type` says what it is (migration `20261207120000_one_activities_table.sql`, 2026-12-07, owner's call).** Values: club / course / workshop / lecture / event / show / camp / tour / competition / other, plus **`job`** (תעסוקה, `category = 'jobs'`) and **`volunteer`** (מעורבות חברתית, `category = 'volunteer'`). `subtype` holds the job's or placement's kind (sales, kitchen… / elderly, food, animals…). Job- and volunteering-only columns live on `activities` too (contact_name, employment_type, shifts_*, hourly_wage, youth_role, school_year, source_slide, …). The separate `jobs`/`volunteering` tables and `listings` view of 2026-12-06 were dropped (they never held a row). Required fields are per type in `activities_required_fields` (`NOT VALID`): an activity needs title, description, start and end time, location name, age_min or age_max, price, registration and source link; a job needs title, business (`organization_name`), role (`description`), location, ages and a contact; volunteering needs only its title — so `description`, `organization_name` and `location_name` are no longer NOT NULL. **Volunteering rows are published** since `20261209120000_publish_volunteering.sql`; the booklet gives no place or price, so the UI must cope with both missing. The scraper keeps jobs and volunteering out of `refine()`, `dedupe()` and `?recheck` (an activity's rules would delete them). Everything else is optional. `sources.json` entries carry `"type"`; the volunteer booklet's Canva edit link is the Supabase secret `VOLUNTEER_BOOKLET_URL` (`url_env`), never the repo; its hidden pages are skipped (grid-view thumbnail with an `<svg>`), and its images are copied to the public `listing-images` bucket because Canva's links expire, and reading a place's name from its logo with Firecrawl's image OCR was built and switched off (`LOGO_OCR = false`) because the OCR invented Hebrew text; names come from the booklet's text (`activities.name_source` records which kind). HANDOFF.md's "Jobs and volunteering" section has the details and current deploy state. Parsers are in `scrape-activities/listings.ts` (pure code, no model). The booklet runs monthly (`"every": "monthly"`), everything else weekly.
- **New tables need explicit `grant`s.** `auto_expose_new_tables` is unset in `supabase/config.toml`, so entities created in `public` are *not* reachable through the Data API roles without one. `favorites` and `follows` predate that default and got their grants implicitly, so copying their migrations verbatim produces a table that exists and rejects every write — `activity_reviews` grants `authenticated` explicitly (and deliberately not `anon`, which reads through the function instead).
- **Crews and chats:** `crews`, `crew_members`, `crew_events`, `crew_answers`, `crew_messages`, `chats`, `chat_members`, `chat_messages`. Only members can read them, and membership changes go through functions.
- **Push:** `push_tokens`, `notification_prefs`, `push_log`, `push_config`. `notify_push()` applies each person's switches, mutes and quiet hours before calling `send-push`.
- **Dashboard:** `docs/admin/` reads only through `admin_*` functions that check one shared password, stored as a bcrypt hash that is set by hand and never committed. `button_presses` and `activity_events` are insert-only for accounts.

## Notes

- The Supabase URL and publishable key in `app-native/src/lib/supabase.ts` are public by design. The repo is public: never commit any other key, password or token.
- `registrations` exists in the schema but the app never writes to it.
- Expo config is in `app-native/app.json`: base path `/ma-byam_1.0`, link scheme `mahbaim`, Android package `com.mabyam.app`.
- Credits for third-party art (Fluent Emoji, MIT) are in `CREDITS.md`.

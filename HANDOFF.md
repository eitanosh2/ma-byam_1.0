# מה בי״ם — Project Handoff

Links, commands and app description brought up to date **2026-12-25** (documents only; the app was type-checked, not re-tested). Last full end-to-end pass: **2026-09-17**, on the old single-file site. Read `CLAUDE.md` for architecture; this file is the operational picture: links, credentials, state, and the traps. Sections with a date describe that date; the newest are at the end.

---

## The trial run (2026-12-24, branch `trial-run`)

What the trial has to show: interactions, invitations and attendance by Jerusalem teens aged 12-18, on the web app. State: built and tested locally; see the end of this section for what is live.

- **Migration `20261224120000_trial_run.sql`** hides nine wrong listings for good (`activities.hidden_reason`, a trigger keeps the collector from publishing them again), repairs the Ramot jazz row, retires activities after their end date, and holds the database side of everything below. **Applying it marks every account that exists at that moment as a test account** (`test_accounts`); the dashboard's users tab changes that per account.
- **Going / I was there** (`components/detail/Attendance.tsx`; `canMarkGoing`, `canMarkWent`, `toggleGoing`, `toggleWent`, `loadFriendMarks` in `lib/app.ts`): stored in `user_actions` (`going`, `went`), readable only through `friends_attendance()`, which returns people who follow each other with approval. One-way followers see nothing. Self-reported; there is no attendance check.
- **Every shared link names the sharer** (`withSharer()` adds `&by=<username>`). `rememberInviteFrom()` keeps it with where it came from (`mb_invite_via`: app / activity / crew) until this device signs up.
- **Safety** (`lib/safety.ts`, `components/safety/SafetySheet.tsx`): report, block, leave a chat, delete the account. Reports carry a copy of the reported text and are read on the dashboard's reports tab: **someone has to look at it during the trial**. `deleteAccount()` removes the pictures first, then calls `delete_my_account()`.
- **Back button** (`lib/backNav.ts`): one list of what "back" closes, for Android and for browsers (one spare history entry). A new overlay has to be added to `canGoBack()` and `goBackOnce()`; a step inside a screen uses `onInnerBack()`.
- **Notifications**: `wentAsk`, `inviteJoined`, and `savedSoon` from the server (`push_activity_reminders()`, hourly, acts at 17:00 and 21:00). `send-push` must be redeployed with the new texts.
- **Strings**: `lib/crewStrings.ts` (crews and chats in four languages) and `lib/trialStrings.ts`. The Arabic and Russian were not read by a native speaker.
- **Dashboard**: tabs "הניסוי" (`admin_trial_stats`) and "דיווחים" (`admin_reports_list`). Only real accounts are counted; the presses and activities tabs still include test accounts.
- **Live since 2026-12-24:** only `20261223170000_lock_user_role.sql` (API requests cannot change `users.role`; before it, any signed-in account could make itself admin). The rest of this section is not live yet.
- **Order when going live**: migration, then `send-push` and `scrape-activities`, then the site.

## The owner's app tasks (2026-12-31)

Built and tested on a local copy of the database with made-up users. Not live.

- **Migration `20261231120000_app_tasks.sql`**: "looking for a friend" (`user_actions.kind = 'buddy'`, `buddy_matches`, friends only), "did you register?" two days after a press on the register button (`signup_answers`), the contact form (`contact_messages`), filter/view/invite counts (`usage_events`), first place in points (`points_leader()`), failed logins (`login_failures`), and the dashboard's `admin_*` functions for them.
- **App**: texts in `lib/taskStrings.ts`, data in `lib/tasks.ts`, counting in `lib/usage.ts`, what is shown on home in `lib/present.ts`. The Arabic and Russian were not read by a native speaker.
- **Help button** (`components/help/HelpSheet.tsx`): presses on it are never recorded, on purpose. Keep it that way.
- **Jobs** show at most `JOBS_MAX` rows with an "in development" note. Jobs and volunteering offer only "near me".
- **`YAFIT_LINK`** in `lib/tasks.ts` is null, so that button is hidden until it is approved.
- **Known limits**: points are computed by the app, so a determined person could fake first place; check the winner by hand before giving a prize. Failed logins are reported by the app, so a script calling the API directly is not seen. Alerts go to `role = 'admin'` accounts that allowed notifications.
- **Order when going live**: both migrations (this one and `20261231130000`), then `send-push` (new texts) and `recover-account`, then the site and `docs/admin/`.

### Forgotten password, log-in fixes and the bot check (2026-12-31)

- **Recovery** (`lib/recovery.ts`, `components/auth/Forgot.tsx`, `screens/Recovery.tsx`, function `recover-account`, migration `20261231130000_password_recovery.sql`): an optional address, confirmed by an 8-digit code, kept in `recovery_emails`. **Never copy it to `public.users`**: every signed-in account can read that table. The `users.email` / auth address stays the `@mahbaim.app` placeholder. The reset answers the same whether or not an account has an address.
- **It is off until the email service is connected.** The function needs the secrets `BREVO_API_KEY` and `MAIL_FROM` (Brevo; the sender confirmed there). Without them the app hides the email field, and "forgot password" opens the report form. No new build is needed after setting them.
- `recover-account` is deployed without the JWT check (`supabase/config.toml`), because whoever forgot the password has no session; it checks the session itself for the address.
- **Report from the log-in screen** (`send_signin_report`): the one thing written without an account. The username in it was typed, not checked: never give anyone access to an account because of it alone.
- **Bot check** (`lib/botCheck.ts`, `components/auth/BotCheck*.tsx`): Cloudflare Turnstile, off while `TURNSTILE_SITE_KEY` is null. **Order**: put the site key in, publish the app, and only then switch on Authentication > Bot and Abuse Protection in Supabase (with the secret key). The other way round nobody can sign up or log in. It applies to log-in too, and `docs/admin/` is not affected.
- `login_address()` finds the account in any case. When the guest-profile change (`login_email()`) is merged, keep `loginAddress()` in `logIn`; it does the same job.
- Tried with a local stand-in for sign-in, the email service and Turnstile. Not tried: a real email, the real Turnstile widget, and the widget on a phone.

## What this is

An app for teens in Jerusalem to find activities, clubs, events, jobs and volunteering, and to arrange going together. One Expo / React Native codebase (`app-native/`) for iOS, Android and web, on a real Supabase backend. GitHub Pages serves the web export from `docs/`.

## Links

| | |
|---|---|
| **Live app** | https://eitanosh2.github.io/ma-byam_1.0/ |
| **Repo** | https://github.com/eitanosh2/ma-byam_1.0 — branch `master`, Pages serves `/docs` |
| **Supabase dashboard** | https://supabase.com/dashboard/project/soncpzmasqcjxcawhqqw |
| **Local repo root** | `C:\Users\shild\OneDrive\Desktop\מה בי-ם` |

Supabase ref `soncpzmasqcjxcawhqqw` · org `rvgktzdiebyqpynlygsq` · region `ap-northeast-2`
Publishable key (public by design, already in the app source): `sb_publishable_Js1OgoSr1x7INhSfR_hfwQ_0aTH1vIW`

## Test login

**`testuser_mb1` / `test1234`** — verified working 2026-09-17.

> `admin` / `123456` was documented here for a long time and **does not work** — the row still exists in `public.users` but the password no longer matches and the auth endpoint returns 400. It cost real debugging time twice. Don't reinstate it without testing it first.

Many other throwaway accounts exist from development (`big_…`, `favcheck…`, `exittest_…`, single letters). Most have unknown passwords. Harmless clutter.

**`demo_noa1` / `demo1234`** and **`demo_itay1` / `demo1234`** — created 2026-09-22 specifically to make "friends who saved this" demonstrable. Before these, the *entire* database had exactly one follow relationship with an overlapping favorite (`testuser_mb1` → `socialA1`, one activity, buried at position 4 of a rail — practically invisible during normal browsing, which is why the feature looked broken). Both are public accounts (`is_private = false`); `testuser_mb1` follows both. Their original favourites pointed at demo activities that were deleted on 2026-09-23, so the feature shows nothing until they favourite some real ones. If this data disappears (or you want it seeded elsewhere), it's cheap to reproduce: sign up, flip privacy off in Settings, favorite a few activities, follow from `testuser_mb1`.

---

## ⚠️ The one thing that will bite you

**The Supabase project is on the free tier and pauses itself after roughly a week of inactivity.** It did exactly this between 2026-09-01 and 2026-09-17.

When paused:
- `supabase projects list` → `"status":"INACTIVE"`
- `nslookup soncpzmasqcjxcawhqqw.supabase.co` → **NXDOMAIN**, the subdomain stops resolving altogether
- Guest browsing still works perfectly, so it looks like an app bug rather than an outage

**Restoring it is a click, not a command.** The CLI has no restore/unpause subcommand, and on Windows the CLI token lives in the Windows Credential Manager rather than a file. Open the dashboard → **Restore project** → 1–3 minutes. **No data is lost** — favourites, follows and profiles all came back intact.

If it keeps being annoying, the real fixes are upgrading to Pro or a scheduled ping to keep it warm. Neither is set up.

---

## State on 2026-09-17 (the old single-file site)

> Kept as history. That site is now on branch `the-old-version`. For today's app see "One app: React Native" and "Crews, chats and notifications in the database" at the end.

Verified against the live site on 2026-09-17, logged in as `testuser_mb1`, reads **and** writes:

- **Gate** — welcome sheet, then one form that flips between signup and login
- **Home** — identity strip + messages bell, headline, search, a sideways rail of large image-led cards, and a downward stack of new activities that grows as you reach its end
- **Archive** — the full searchable/filterable catalog, reached from either section's "לארכיון"
- **Activity detail** — a real full screen; fact rows and the CTA change by `item_kind` (חוג / אירוע / פעילות), and `status` outranks the kind so a full or cancelled activity never invites registration
- **Reviews** — a 1–5 star rating and an optional 100-character note on the activity detail sheet. Anyone can read them, including guests; writing needs an account. A review posts under the writer's name unless they tick "anonymously" — anonymity is opt-in, though the database column still defaults to it on purpose (see `CLAUDE.md`). Either way it is enforced in the database, not the UI. Added 2026-09-22: write, edit, delete and a guest write correctly rejected by RLS were verified against the live backend from a local server, and the guest read path was verified again on the deployed Pages site after release.
- **Favourites, Profile (with channel-style banner), Settings, Accessibility, Social** — all working
- **Guest mode** — keeps working **while the backend is down**, provided the device has connected successfully once: the activity list is read from the database and the last good copy is stored locally, and guest prefs are localStorage. A device that has *never* connected and hits a paused backend gets a short "server unavailable, try later" card with a retry button — not an empty-looking catalog. (Before 2026-09-23 the list was a hardcoded array, so this worked even on a device's first visit; that array could not follow the scraper, so it was retired.)
- **i18n** — he / ar / en / ru, 255 keys, all four blocks at parity
- **PWA** — installable via Add to Home Screen. No service worker, so **no offline support, by design.**

### Visual identity of the old site

> Replaced on 2026-12-07 by the white-and-blue look ("React Native app", below).

A **risograph event-flyer press**: one riso ink set on two substrates (warm paper for light, black stock for dark), 11 category inks, generated inline-SVG artwork per activity, Rubik + Assistant. The direction contract is an HTML comment at the top of `<body>` in `docs/index.html` — **read it before changing anything visual.**

`docs/variants/` holds 5 older whole-app explorations. They are **superseded history, not live options.** Ignore them unless asked.

---

## Two traps around migrations

**Run the CLI from the repo root, not from its parent.** `supabase link` will happily succeed one directory up — it just writes a `supabase/.temp/` there — and then `db push` finds no local `migrations/` folder and reports *"Remote migration versions not found in local migrations directory"*, listing every existing migration as missing. It then suggests `migration repair --status reverted <all 11 versions>`. **Do not run that.** Nothing is wrong with the history; you are in the wrong directory. `cd` into the repo, re-run `link`, and `db push` works. Check with `db push --dry-run` first — it should name only the migrations you actually added.

**More than one person (and Claude session) writes migrations — check `supabase migration list --remote` before naming one.** On 2026-12-06 a collaborator pushed `20261206120000_activity_coordinates_jobs_category.sql` to master and applied it, while another session had a local file with the same `20261206120000` prefix. The CLI matches on the timestamp only, so the second file would have been silently treated as applied and never run. Fetch master, fast-forward, and pick a timestamp after the newest remote one. (CLI v3 note: `migration list`/`db push` target the local Docker stack unless you pass `--remote`; production mutations from an agent need `--yes` and the user's explicit OK.)

**A new table is not reachable through the Data API until you grant it.** `auto_expose_new_tables` is unset in `supabase/config.toml`, which matches the current cloud default: entities created in `public` get no privileges for `anon`/`authenticated`/`service_role` automatically. The older tables here were made while the legacy auto-expose behaviour was still on, so their migrations contain no `grant` and still work — copy one as a template and you get a table that exists and rejects every write, with an error that looks like an RLS problem. `20260922120000_add_activity_reviews.sql` shows the explicit form.

## Commands

```
npx supabase db push --dry-run --remote   # show pending migrations
npx supabase db push --remote             # apply them (without --remote, CLI 3.8 targets the local stack)
npx supabase migration new <name>         # scaffold a migration
npx supabase migration list --remote      # check local vs remote sync
npx supabase functions deploy <name>      # scrape-activities or send-push
cd app-native && npm run typecheck        # the only automated check
npm run build:web                         # web export (then copy into docs/, see "One app: React Native")
npm run make-icons                        # regenerate the PWA icons
```

GitHub Pages rebuilds from `/docs` on every push to `master`, but `docs/` holds a built export: a source change reaches the site only after the export is rebuilt and committed. There are no tests and no linter.

**Frontend and database deploy independently.** The export in `docs/` ships via Pages the moment you push; the schema only changes when you run `supabase db push`. The frontend can therefore be newer than the DB — `loadAndApplyProfile()` deliberately retries without newer columns so a missing one degrades to "not set" instead of blanking the whole profile. Add new optional columns to `PROFILE_NEW_COLS`.

---

## Auth quirks — read before touching auth

- **Username-based login on top of Supabase's email/password auth.** Username maps to a placeholder `<username>@mahbaim.app` **only at signup**.
- **Login does not re-derive the email** from the typed username — it looks up the stored `public.users.email` first, then signs in with that. Deliberate fix; don't "simplify" it.
- **Usernames are fixed after sign-up**; people change `display_name` instead. (`auth.updateUser({email})` is broken in this project, so the placeholder email could not follow a new username.)
- Usernames: English letters, digits and `_`, 3–20. Passwords: 6–20, at least one letter and one digit (`USERNAME_RE` / `PASSWORD_RE` in `app-native/src/lib/format.ts`).
- **Confirm-email is OFF** in the Supabase dashboard (Authentication → Sign In / Providers → Email) — required, since placeholder emails can't receive mail. Supabase itself never sends email; the recovery codes go through `recover-account`.
- Guest mode is a pure `localStorage.mb_guest` flag — zero Supabase writes.
- Network failures are separated from bad credentials: `withTimeout()` bounds every call that gates a button, and `isNetworkFailure()` picks the `errServerDown` message. Before this, a paused backend left the sign-in button disabled forever with no message, and otherwise reported the outage as a wrong password.

---

## Database

Schema lives in `supabase/migrations/*.sql`, applied in timestamp order. As of 2026-12-25 there are 42 files, all applied. The last, `20261223170000_lock_user_role.sql` (nobody can change their own `role`), had been applied without being committed; its file was restored from the database's migration record. Several tables were rebuilt after creation, so **read the most recent migration touching a table, not its original `CREATE`.**

Tables: `users`, `activities` (also holds jobs and volunteering), `favorites`, `follows`, `user_preferences`, `activity_reviews`, `user_achievements`, `user_events`, `user_actions`, `venue_coords`, `scrape_runs`; crews and chats (`crews`, `crew_members`, `crew_events`, `crew_answers`, `crew_messages`, `chats`, `chat_members`, `chat_messages`); push (`push_tokens`, `notification_prefs`, `push_log`, `push_config`); dashboard (`dashboard_access`, `button_presses`, `activity_events`); `registrations` (unused). Storage: `avatars` (public read, owner-only write, `<user_id>/avatar.<ext>` and `<user_id>/banner.<ext>`) and `listing-images` (public).

RLS is on everywhere. Notable: `favorites`'s select policy is wider than owner-only — an accepted follower can read a followee's favourites, which is what powers "friends who saved this". `canViewProfile()` is the single visibility rule the UI and that policy implement in parallel.

`activity_reviews` goes the other way: its select policy is **owner-only**, and everyone else reads through the `activity_reviews_public()` function, which strips the author from anonymous rows before they leave the database. That is what makes the anonymity real rather than cosmetic — do not "simplify" it into a public select policy.

---

## Profile, achievements and themes (2026-10-22)

Migrations `20261022120000_achievements_themes_usernames.sql` and `20261022130000_interest_functions_signed_in_only.sql`:

- **`username_format_chk` now accepts the sign-up form's rule** (English letters, digits and `! @ # _ . -`, 3–20, at least one letter) **as well as the old one**. It had still enforced letters/digits/underscore only, so a sign-up using the new symbols would have failed in the trigger. The old rule stays accepted because a CHECK runs on every update of a row — dropping it would stop old Hebrew-named accounts from changing anything.
- **`users.app_palette`** (default `butter`) and **`users.profile_theme`** (null = follow the viewer's), both checked against the five palette names.
- **`user_achievements (user_id, key, earned_at)`** — insert own; select under the same rule as `favorites_select_visible`.
- **`user_events (user_id, kind, day)`** — `open` per day, `search`, `filter`; owner-only.
- **`profile_interests(p_user)`** returns a profile's interest topics to whoever may see the profile; **`shared_interest_counts(p_users[])`** returns how many interests the caller shares with each account — counts only. Signed-in only (Supabase's default privileges had also granted them to anon; the second migration revokes that). `recommendedUsers()` now ranks by this RPC: the old code read other people's `user_preferences`, which RLS never allowed, so every suggestion scored 0.
- Achievements that can't be earned with today's data: **"בדקה ה-90"** needs a `registration_deadline` or a one-off event, and the scraper stores neither (all current rows are weekly clubs); **"ציד מציאות"** needs three free activities and none are free right now.

## Display names and profile visibility (2026-10-23)

Migration `20261023120000_display_names_profile_visibility.sql` (supersedes parts of the 2026-10-22 one above):

- **`username_format_chk`**: the old rule **or** `^[A-Za-z0-9_]{3,20}$`, the sign-up form's final rule. The short-lived symbols rule (`! @ # _ . -`) is gone; no account used it. Old development usernames ("a", "1", ".", Hebrew ones) still pass because the old rule is kept — a CHECK runs on every update.
- **`users.display_name`** — any language, 1–30 after trimming, null = show the username. Usernames no longer change from the app.
- **`users.app_palette` and `users.profile_theme` dropped** — colour themes were removed.
- **`profile_counts(p_user)`** returns followers / following / saved for any profile (signed-in only; anon execute revoked explicitly, since Supabase's default privileges grant it).
- **`profile_interests()`** and the **`user_achievements` select policy** now answer every signed-in account, private profile or not; a private profile hides only favourites, picture and banner.
- **`activity_reviews_public()`** returns the display name (else the username) for named reviews; anonymity unchanged.

## Open loose ends

- **`registrations` exists but is not wired into the UI.** The register CTA opens the organiser's own `registration_url` in a new tab; the app never writes a registration row, and has no attendance data. Don't fabricate any.
- **Every activity comes from the scraper; nothing is hand-entered.** On 2026-09-23 the 18 invented demo rows and the hand-built batch were deleted (migration `20260923130000`), taking their favourites and 3 reviews with them. That includes the `demo_noa1`/`demo_itay1` favourites that made "friends who saved this" visible — re-favourite a few real activities from those accounts if you need it demonstrable again.
- **The table holds 29 activities as of 2026-09-23**, each with weekdays, hours, a price and a signup link read from its own page (21 link straight into hugim.org.il). Getting there deleted every row that lacked one of those or whose facts had come from the model.
- **A Supabase Personal Access Token and a Firecrawl API key were both pasted directly into a chat session on 2026-09-22.** The Supabase token authenticated the CLI for the work below; the Firecrawl key is stored as the `FIRECRAWL_API_KEY` project secret, not in any file. Same category of exposure either way — rotate both (https://supabase.com/dashboard/account/tokens and https://www.firecrawl.dev/ dashboard) once they're no longer needed for active work, rather than leaving them live indefinitely. If the Firecrawl key is rotated, update the secret with `supabase secrets set FIRECRAWL_API_KEY=<new key>` or the scraper starts failing every run.

## The activity scraper — how it actually runs

`supabase/functions/scrape-activities/`: `index.ts` (the Edge Function) and **`sources.json` — the list of listing pages it reads, the one place sources live.** Two stages, and only the second is trusted with facts:

1. **Firecrawl finds the items** on each listing page — titles, ages, links (5 credits a page).
2. **`parseClubPage()` reads each item's own page** — deterministic code, no model — for weekdays, hours, price, season dates, a description and the signup link (usually `hugim.org.il`, the community centers' registration system). Pages are fetched directly, which is free; Talpaz answers Supabase's servers with 403 and the Israel Museum serves them a page without its course blocks, so those two go through Firecrawl as raw HTML (1 credit a page).

A row is stored only if its own page yielded **ages overlapping 12–18, weekdays and hours (or a date and hour for a one-off), a price (0 only when the page says free), a signup link and a location**, the page is recognisably about that activity (half the title's distinctive words appear on it), and its season hasn't ended. Anything else is skipped at scrape time and **deleted** by `?recheck=1`.

- **Why the model is not trusted with facts:** checked against the pages on 2026-09-23, it had given the museum's teen animation course "Sun+Tue+Thu 16:00, ₪1,200" (the page says Wednesday 18:30–20:30, ₪2,800), given all four French Hill clubs a Monday that is nowhere on their page, invented an `example.com` signup link, attached zumba's name to a 3rd–4th-grade hip hop page, stored "ד-ה" (ages 9–10) as 12–18 and "ב+ד" (Mon+Wed) as Sun+Tue. The Beit HaKerem pages themselves write "ימים: א'-ה'" when their schedule table says Sunday and Thursday — the parser reads the table.
- **A source stays only if a parser exists for its item pages.** There are now 10 (7 community-center pages, the museum, and מרכז פריזמה). Removed on 2026-09-23 because their facts cannot be verified automatically: מיטרים, אשכול בגבעה (French Hill — its table has hours and price but no weekday), תיאטרון מחול ירושלים, the Academy conservatory, תיאטרון הקרון, האוניברסיטה העברית לנוער (×2), בית הנוער העברי. Adding one back means writing and checking a parser for its item pages first.
- **Schedule:** `pg_cron` job `scrape-activities-batch`, `*/3 3 * * 0` — every 3 minutes, 03:00–03:57 UTC, **Sundays only**, one source per call; the calls after the last source run cleanup and de-duplication. Progress per source is in `scrape_runs`.
- **מרכז פריזמה (added 2026-10-15) is read from coing.co's public JSON API, not Firecrawl's extraction** — `coingRows()`, source entry with a `coing: { org, community }` field. The API has no schedule or price fields, so days and hours come from the organizer's own description text, by code: one hours span and the weekdays named just before it (`scheduleIn()`); two different spans, or another weekday elsewhere not introduced by "בנוסף", and the program is skipped. A description that lists programs as "1. … 2. …" is split and each is read on its own (`#2`, `#3` on the source_url). **A price comes only from an amount in `paymentText` or the text, or the text saying it is free (`FREE`, the same rule `parseClubPage()` uses); a missing payment line is not taken as free.** On 2026-10-15 five programs had days, hours and a signup link but no price and no free wording, so no Prisma row is stored until the text states one. Signup link is the one the text names ("להרשמה: https://…") or else the coing page, which has its own registration button. coing answers Supabase's servers with 403, so the two lists go through Firecrawl as raw HTML (~2 credits a week) — which strips the description's tags, so the text is always read flattened, on both paths. 19 programs listed on 2026-10-15, 0 stored (5 lack only a price).
- **Budget:** ~45 credits for the listings plus ~6 for the Firecrawl fallbacks, so **~50 a week, ~215 a month**, against **1,000 a month** (renews on the 22nd). `?dry=1` runs report the remaining credits.
- **Auth:** header `x-scraper-secret` = the `SCRAPER_SECRET` function secret; the cron reads the same value from Vault (`scraper_secret`), so it never appears in this public repo. To rotate: `supabase secrets set SCRAPER_SECRET=<new>` **and** `select vault.update_secret((select id from vault.secrets where name='scraper_secret'), '<new>')` — change only one and every run gets 401.
- **Run by hand** (needs the secret): `POST .../functions/v1/scrape-activities` → the next unrun source; `?source=<n>&dry=1` → one source, no writes; `?recheck=1&offset=0&limit=20` → re-read every stored row's page and re-apply the gate, **deleting** rows that fail (`&dry=1` previews them with the reason). Deletion shifts offsets, so start the next batch at `offset + checked − deleted`.
- **Cleanup** only unpublishes a row that merely went missing from a listing (unseen for 15 days while its source succeeded), because the listing extraction misses items from run to run — especially on Beit HaKerem's ~170k-character page. That keeps the row's id, favourites and reviews.
- **Titles are cleaned by `cleanTitle()`**, after the facts have been read from the original: weekday shorthand ("א+ה", "יום א'", "פעמיים") and prices come out because they have their own rows, a repeated "קארטה - קארטה" prefix is dropped, and bare grade ranges are spelled out ("ט-י" → "כיתות ט'-י'"). Two different classes can therefore share a title and differ only in days, hours or price.
- **Required fields for an activity changed on 2026-12-06** (owner's list): title, description (not just a copy of the title), start **and end** time, location name, age_min or age_max, price, signup link, source link; status and updated date are always set. Weekdays and dates are no longer required — stored when the page has them. `activity_type` (club / course / workshop / lecture / event / show / camp / tour / competition / other) is set by `activityType()`: title words first, then the extraction's `kind`. `activities_required_fields` enforces the same list in the database, `NOT VALID` (stored rows aren't re-checked by Postgres; `?recheck=1` would **delete** the one row that fails today, "כדור סל מכבי גילה… ז'-ט'", whose description is its title).

## Jobs and volunteering (2026-12-06, merged into `activities` 2026-12-07)

> **Since 2026-12-07 there are no `jobs` / `volunteering` tables.** Migration `20261207120000_one_activities_table.sql` (owner's request: "everything in activities, with the type written in the type") dropped them and the `listings` view (all empty) and put jobs and volunteering in `public.activities` with `activity_type = 'job'` / `'volunteer'`, `category = 'jobs'` / `'volunteer'`, the old `job_type` / `volunteer_type` in `subtype`, `employer_name` → `organization_name`, `role_description` → `description`, `signup_url` → `registration_url`, `schedule_days` → `recurrence_days`. Read the paragraphs below with that mapping. Required fields are now one CHECK with a case per type (see CLAUDE.md). State after the first real runs on 2026-12-07: **19 jobs published** (they show in the current app under the "תעסוקה" category — "price not published" and "schedule at the organizer" lines are what the old UI says for them), **63 volunteering rows stored unpublished** (61 with a picture, 52 with a phone, 12 subtypes; the booklet's next run is 28 days on). `dedupe()` and `?recheck` skip both types — their activity rules would delete them.

Two more kinds of listing, each (until 2026-12-07) in its own table (migrations `20261206160000_listing_types_jobs_volunteering.sql`, `20261206170000_volunteering_logo_names.sql`), read by the same Edge Function. `sources.json` entries now carry `"type": "activity" | "job" | "volunteer"`; `index.ts` dispatches non-activity sources to `jobRows()` / `volunteerRows()`, and `store()` / `cleanup()` take the table from the type. The parsers are pure code in **`scrape-activities/listings.ts`** and can be run locally under Node 24 against a saved Firecrawl response (that's how they were tested).

- **`jobs` (תעסוקה)** — required: business name, role description, location, ages, a contact (phone / email / apply link); the DB refuses a row without them. Source: JLM SPARK `https://jlmsparkcenter.co.il/taasuka/`. The page shows a first batch and a "טען עוד" button; `LOAD_MORE_JS` clicks it (Firecrawl `executeJavascript` action — a `click` with a `text=` selector does not work), then the markdown is parsed by `parseJobsMarkdown()` → `buildJobRow()`. On the saved page: 22 posts, 19 kept (two state no ages, one no location). `job_type` is a keyword guess; עראיס / צבע הטבע come out `other`. A page that parses to zero posts throws, so cleanup never hides every job over a layout change. ~1 credit a week.
- **`volunteering` (מעורבות חברתית)** — required: **only the name** (owner's words). Optional: description, `youth_role` ("תפקיד המתנסה"), organization, contact name/phone/email, days and hours, ages, `group_friendly`, `school_year`, section and page in the booklet, picture. Source: **"חוברת מקומות התנסות לתלמיד הירושלמי", a Canva design.** Its address is a Canva **edit** link, so it is never in the repo or the API: `sources.json` has `"url": "canva:volunteer-booklet"` (also the `source_page`/key prefix) and `"url_env": "VOLUNTEER_BOOKLET_URL"`, the function secret holding the real link. The owner has it.
  - **Hidden slides are skipped automatically.** Canva exposes no attribute for "hidden". With the grid view open (`GRID_JS` clicks the "Grid view" button), each page has a thumbnail `<button aria-label="Page N">`, and **only a hidden page's thumbnail contains an `<svg>`** (the crossed eye). Checked across the whole booklet: exactly page 17, which the owner confirmed is hidden. If the grid view didn't open (0 thumbnails) or thumbnails ≠ pages, the run throws instead of guessing.
  - **Text** is read only from Canva's accessibility layer: `<div role="group" aria-label="Page N">` holding `<p style="font-size: Npx;">`. The rendered canvas also has `<p>`s with the same text plus the *next* page's — matching any `<p>` mixed pages together. Pages with a ≥60px paragraph are section dividers (they set `source_section` / `volunteer_type`, not items); a page with 2+ headings is split into that many items (page 4 has three programs).
  - **Pictures** are the `media.canva.com` `<img>` just before each page's group. Canva signs those links for a few hours, so they are copied to the public bucket **`listing-images`** at `volunteering/<sha256-of-bytes>.<ext>` and the row stores that URL.
  - **Schedule (2026-12-07, owner's request): everything else weekly, the booklet monthly.** `sources.json` has `"every": "monthly"` on the booklet; the Sunday cron picks it only when its last *successful* run is 28+ days old (a failed run retries next Sunday). **Logo names now come from a vision model, `readLogo()` (claude-haiku-5-5), when the function secret `ANTHROPIC_API_KEY` is set; without it names come from the text.** The key was NOT set when this was written — the owner must add it (`supabase secrets set ANTHROPIC_API_KEY=…`). It is asked only to spell the letters in the logo, or answer NONE; first-run cost is ~55 small image calls, then only new logos. Check `name_source`/`logo_text` after the first run. The paragraphs below describe the earlier Firecrawl-OCR attempt, which is not used: on the live booklet Firecrawl's image OCR invented Hebrew (page 12 → "הפונקציה", pages 10–11 → "הקודם עליו", page 15 → "הגדרת המשתנה בסיסי ביטוי") and returned nothing for most logos (55 calls, ~10 credits). So names come from the text for now: 21 rows have a real name (a heading or "X הינו…"), 33 fall back to a short line or the first sentence. Reading the logos properly needs something that actually sees the picture (a vision model) — the owner's decision, since the project's rule has been "no model for facts". The code path described next stays in place for that.
  - **How the logo name would be used.** Most pages name the place only in the logo picture; the text is a description. Firecrawl OCRs a direct image URL (its default `image` parser; `parsers: ["image"]`, markdown), and `logoName()` takes the first line that reads like a name. Rules: the logo name becomes the title unless the text itself names the item (a heading, or "X הינו…" — then the logo name goes to `organization_name`); only pages with a single item (a shared picture names nobody); `name_source` = `logo` / `heading` / `text` and `logo_text` (everything OCR read, `""` = read, nothing there) record it so a bad reading can be found. A picture already read (same bytes → same bucket URL with `logo_text` set) is not read again, and OCR stops starting new reads after `OCR_BUDGET_MS` (100 s) so the 150 s limit holds; the rest are read on the next run. ~60 credits the first run, then only new logos. **Not yet seen on real logos** — OCR of stylised Hebrew logos may be poor; check `name_source`/`logo_text` after the first run.
  - `source_url` = `canva:volunteer-booklet#<name from the text>` — deliberately the text's name, not the OCR one, so a slightly different OCR reading can't create a new row.
- **`listings`** is a `security_invoker` view over the published rows of all three tables (`listing_type`, `subtype`, title, description, organization, location, neighbourhood, ages, image, status, source_url, updated_at) for a combined feed.
- **The app shows jobs and volunteering** since 2026-12-09, as their own rows on Home; volunteering was published by `20261209120000_publish_volunteering.sql`.
- **State on 2026-12-07:** both migrations applied; `VOLUNTEER_BOOKLET_URL` set; the function deployed with the owner's OK (`verify_jwt` still on). Dry runs on the live function: jobs (`?source=10&dry=1`) 22 found / 19 kept; booklet (`?source=11&dry=1`) 77 pages, hidden [17], 63 items, school year תשפ"ז, 59 pictures. The tables are still empty — the Sunday cron writes them. **Running a source by hand without seeing the secret:** `supabase db query --remote --yes` with `select net.http_post(url := '…/scrape-activities?source=N&dry=1', headers := jsonb_build_object('Authorization','Bearer <publishable key>','x-scraper-secret',(select decrypted_secret from vault.decrypted_secrets where name='scraper_secret')), timeout_milliseconds := 150000)`, then read `net._http_response` by the returned id (`--read-only`) a minute later.
- **Not scrapeable:** `jerusalem.muni.il` — every Firecrawl engine fails — which is also where "בירת הנוער" is published.
- **Not yet built:** unpublishing a row whose source activity disappears (today it just stops refreshing, silently).
- **`sector` and `is_accessible`** exist on `activities` but are never surfaced or filterable. Undecided whether they become real features.
- **Profile-picture privacy is UI-level only** — the `avatars` bucket is public-read regardless of `is_private`. Real hardening needs a private bucket with signed URLs. Known and deliberate.
- **A Supabase personal access token and the project's `service_role` key appeared in an old conversation transcript.** Rotating them was suggested and, as far as this file knows, never confirmed done. Worth closing out.
- The repo was renamed once (`mah-baim-app` → `ma-byam_1.0`); renaming again changes the Pages URL.

## React frontend (branch `react-shadcn`): abandoned

> Deleted on 2026-12-09 in favour of `app-native/`. Kept as history; none of these paths exist on `master`.

The single-file `docs/index.html` is being replaced by a Vite + React + TypeScript + Tailwind 4 + shadcn/ui app (RTL). **Until cutover `docs/index.html` is still the legacy app and Pages still serves it.** Dev: `npm run dev` (http://localhost:5173/ma-byam_1.0/). Check build: `MB_OUT=dist npx vite build`. **Cutover** (after the owner approves): `git mv docs/index.html docs/legacy/index.html` (prefix its `manifest.json`/`icons/`/`vendor/` hrefs with `../`), then `npm run build`, which writes `docs/index.html` + hashed `docs/assets/` (`base` = `/ma-byam_1.0/`, `emptyOutDir` off because `docs/` also holds icons, manifest, variants). Commit the build output; no service worker.

- **Palette:** the owner's tokens stay in `src/index.css` (`--bg/--accent/--ink/--forest/--gold`, 12 `--cat-*`, dark mode) and are *mapped* onto shadcn's variables (`--background`, `--primary`, …) — shadcn defaults are not used.
- **State and logic:** `src/lib/app.ts` — one mutable store `S` + `notify()`, read in components via `useApp()`/`useT()`; the legacy functions keep their names (recommendedActivities, toggleFavorite, runAchievementCheck, proceedAfterAuth…). Navigation is a screen + back stack (`go`, `back`, `goRoot`); activity detail, filter sheet and map sheet are overlays mounted in `App.tsx`. `src/lib/format.ts` = pure helpers, `src/lib/strings.ts` = the four-language `STRINGS` (unchanged; no fallback, a missing key renders `undefined`), `src/lib/supabase.ts` = client + timeouts.
- **Art:** `src/art/art.ts` returns SVG strings (ported verbatim), rendered by `components/shared/Svg.tsx` (`Svg`, `Icon`, `PlateArt`, `Banner`). Activity text goes through React, so it is *not* HTML-escaped (the legacy escaped at the seam; doing both would show `&amp;`).
- **Screens:** `src/screens/*` (one per legacy screen), shared pieces in `src/components/{activity,home,social,reviews,map,detail,fields,profile,achievements}`. `src/components/profile/profile.css` and `map/map.css` are legacy CSS carried over as-is; the rest is Tailwind + `components/ui` (shadcn).
- **Leaflet** is the npm package (no global `L` clash in React); markers are `divIcon`s.
- **Activity columns** are listed in `ACTIVITY_COLS` in `app.ts`; jobs/volunteering are rows of `activities` (`activity_type`, category `jobs`/`volunteer`) — description/organization/location may be null.
- **Known gaps / untested:** side-by-side visual comparison with legacy is incomplete; profile edit save, avatar/banner upload, quiz name/details step, follow/approve buttons, address search and real geolocation were not exercised; last-favourite un-save has no collapse animation; guests see no save heart.

## React Native app (folder `app-native/`, on `master`)

An Expo (SDK 58) + Expo Router + NativeWind 4 app, one codebase for iOS, Android and web. It reuses the web React port's logic; only the screens are rewritten in React Native. **Nothing is published to any store.** Its web export is what `docs/` serves.

- **Run:** `cd app-native && npm install && npx expo start`, then scan the QR code with Expo Go on a phone (same Wi-Fi), or press `w` for web. Type-check: `npm run typecheck`. Web export: `npm run export:web` -> `../dist-native-web/` (git-ignored; base path `/ma-byam_1.0` set in `app.json` `experiments.baseUrl`; preview with any static server that serves that folder under `/ma-byam_1.0/`). Publishing to Pages: see the next section.
- **Structure:** `app/_layout.tsx` (fonts, `boot()`, root `direction` from the language, PortalHost) and `app/index.tsx` (the single route: screen switch + bottom nav + overlays). Navigation is the web port's own `go/back/goRoot` stack in `src/lib/app.ts`, not file routes. `src/lib/*` is the web port's data layer with native swaps: `storage.ts` (sync cache over AsyncStorage, hydrated at boot), `supabase.ts` (session in AsyncStorage), location via `expo-location`, theme via NativeWind `colorScheme`, text size via `scale.ts`. `src/art/art.ts` + `components/shared/Svg.tsx` render the flat SVG art with `react-native-svg` (CSS variables resolved from `src/theme.ts`). UI: `components/ui/*` shadcn/Reusables-style (cva + NativeWind); `global.css` holds the owner's tokens, `tailwind.config.js` maps them onto shadcn names.
- **Look (2026-12-07, owner's call): white ground, one strong colour — blue `#0077B6` — and neutral greys**, modelled on a booking-app reference the owner supplied (search pill on top, rows of square-picture cards, big full-width cards for the full list, a floating dark "מפה" pill over Home, an icon-over-name bottom bar, a detail page with the title centred, a three-fact outlined box, an organizer row, black line icons and a show-more button). This replaces the butter-yellow ground **in `app-native/` only**; the legacy `docs/index.html` keeps its palette. Tokens are in `global.css` and `src/theme.ts` (keep the two in sync; `field` is the grey outline of inputs and chips); shadows in `src/lib/ui.ts`. Chips and selected states use the blue only — the category inks now paint just the generated posters. Home's rows scroll sideways (no dots); `ListingCard` is the big card, `FavRow` the plain row for Favorites/Archive/profiles. The drawings (Wall, light rail, posters) are unchanged apart from a pale-blue sky (`art-ground`) and white silhouettes (`ART_PAPER`).
- **RTL:** Hebrew default. Language switch needs no reload (root `direction`); `I18nManager.forceRTL` is also set for the next launch. On react-native-web `start/end` and `ps-/pe-` ignore the root direction (resolve to left/right): use flex rows or per-language checks there.
- **Native vs web differences:** maps = a WebView with OSM tiles (no key) on device, Leaflet in `ActivityMap.web.tsx` on web, both showing a venue card instead of a popup; avatar/banner picked with `expo-image-picker` and uploaded as ArrayBuffer; select fields are bottom sheets; confirms use `Alert` (device) / `confirm` (web); search goes to the archive on submit; Home's card rows are sideways scroll rows (horizontal ScrollView, snapping per card) instead of one-post carousels; favourites sort is chips; edit-profile save bar is not sticky (also repeated at the foot).
- **Not verified:** nothing was run on a physical device or in Expo Go (only the Metro web target and a web export); native maps, image picker, geolocation, swipe gestures, Arabic/Russian passes, quiz screens and profile save/upload were not exercised. Rebuilding with `npx expo start` on a phone is the next check.

## One app: React Native (2026-12-09)

The only frontend is `app-native/` (Expo / React Native, web included). The Vite web port (`src/`, `vite.config.ts`, root `index.html`) was deleted; the old single-file site lives on branch `the-old-version`. `docs/` now holds the Expo **web export** of the app (base path `/ma-byam_1.0`), so GitHub Pages serves the same app as the phone build.

Rebuild the site: `npm run export:web` (exports to `dist-native-web/`), then copy `_expo/`, `assets/` (stage with `git add -f docs/_expo docs/assets`: the fonts sit under a `node_modules` path that .gitignore skips), `favicon.ico`, `metadata.json`, `sw.js` and `index.html` into `docs/` (keep `docs/manifest.json` and `docs/icons/`; re-add the manifest/apple-touch-icon/theme-color `<link>`s to the copied `index.html`).
Types come from the database's `activity_type`; guests see all four tabs and get a "log in" screen on Favorites, Social and Profile.

## Crews, chats and notifications in the database (2026-12-23)

**State (2026-12-23): migration `20261223160000_crews_chats_push.sql` applied, `send-push` and `scrape-activities` deployed, and the site in `docs/` published with it.** Against a database without `crew_state()` the app keeps crews and chats on the device (`cloud.ts`).

- **Release order:** `npx supabase db push --dry-run --remote`, `npx supabase db push --remote` (without `--remote` CLI 3.8 targets the local stack), then `npx supabase functions deploy send-push` and `scrape-activities` with their current login check left as it is. Then rebuild the site; `sw.js` has to sit next to `index.html`. The first request for `?vapid=1` creates the Web Push key pair in `push_config`; replacing it disconnects every browser.
- **App side:** `cloud.ts` (outbox on the device, sent in order; `crew_state()` read back; Realtime), `crews.ts`, `chats.ts`. Crews and chats made on a device before this are offered on the Social tab ("יש דברים שנשמרו רק במכשיר הזה") and are sent to the friends in them only after a tap.
- **Who sends what:** database triggers and a 10-minute cron push the chat, crew, meeting and follow kinds. Suggestions, saved activities, "a friend saved" and the questionnaire reminder are found by the app while it is open (`notifs.ts`), one pick a day at most.
- **Texts** live once, in `app-native/src/lib/notifTexts.ts`. After an edit run `npm run sync:notif-texts` in `app-native/` and deploy `send-push`.
- **Privacy:** outside the app a notification names the sender but not the message, place or time, unless the person turns previews on. Live location on the meeting map never leaves the device.
- **Permission** is asked only from a button. Quiet hours (22:00-7:00) are on by default, Shabbat (Friday 15:30 to Saturday 20:30) is optional; the hours are in `isQuietNow()` and in the migration's `is_quiet()`, keep the two in step.
- **Not verified:** a push on a real phone (needs an EAS build with FCM and APNs credentials) and a push in a real browser. (Realtime was checked against the live project with one account: a crew message arrived in about a second.)

## Test database (2026-12-30)

A separate Supabase project, `ma-byam-test`, with the structure of the live one and made-up data. The scripts are in `tools/test-db/` (`npm install` there first) and never touch the live project: each one stops if a variable is missing or points at it.

**State (2026-12-30): the structure and the made-up data are in the real test project, and `npm run check` passes there.** Also checked there: all tables, columns and callable functions exist by name; reading and deleting are open to guests and accounts on exactly the tables the migrations say; a picture can be put only in one's own folder; and in the app itself, two accounts signed in and a chat message arrived in the other's open app through Realtime. The owner saw all four structure checks at the end of `setup.sql` say OK (everything the migrations define is there, nothing else, no scheduled jobs, no function with the live address). To repeat them: `npm run sql-file -- --checks` and paste `.test-db/checks.sql` into the SQL Editor (reads only). Notifications were not tried.

- **Variables:** `TEST_SUPABASE_URL`, `TEST_SUPABASE_ANON_KEY`, `TEST_SUPABASE_SERVICE_KEY`, and `TEST_SUPABASE_DB_URL` for a direct setup only. Never in a file that is committed. **Confirm email** has to be off in the test project.
- **Structure:** `npm run setup`, or `npm run sql-file` and paste `.test-db/setup.sql` into the test project's SQL Editor (cloud sessions have no direct database connection). It ends with four checks that all have to say OK. The migrations run as adjusted copies: the live address and key are replaced, and all scheduled jobs are removed, so nothing retires old activities or sends reminders there.
- **Two additions to the migrations:** the grants of the six oldest tables, which no migration contains (see "Two traps around migrations"), and full table access for the server key, which adds the data.
- **Data:** `npm run seed`, `npm run clear`, `npm run reseed`: 200 accounts, `test_001` to `test_200`, passwords in `.test-db/passwords.json` (git-ignored). The passwords exist only on the computer that added the data: elsewhere, `npm run reseed` first. `npm run check` signs in as three of them and tries what they may and may not do. The trial dashboard counts them as real accounts.
- **App and dashboard:** `npm run app`, `npm run app:build` (into `.test-db/web`, never into `docs/`), `npm run dashboard` (then `?db=test`). The setting is `EXPO_PUBLIC_DB=test`, passed by the script and not kept in a `.env` file; without it the build is the live one.
- **Load test (2026-12-31):** `npm run stress:signin` first (sessions last an hour), then `npm run stress -- open 100 10`, `browse`, `chat`, `connect` or `rush` (the top of `stress.mjs` explains each), `npm run stress:edge`, and `npm run stress -- clean` at the end. `PR7=0` in front leaves out the functions of the app-task migrations, for a test database without them. Run one at a time: overlapping runs spoil the numbers.
- **After adding a migration:** `npm run rehearse -- --write-expected` (Linux, Postgres and Docker) and commit `expected-structure.json`; then `npm run setup`, or `npm run sql-file -- --after=<last applied file>`.
- **Found on the way, not fixed:** a published activity with `schedule_type = 'one_time'` and no `start_date` leaves the whole app blank (`fmtDate()` in `format.ts`). The collector's own rows did not have this in the code read here, but nothing in the database prevents it.

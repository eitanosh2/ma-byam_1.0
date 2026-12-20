// Screen map for the admin dashboard (docs/admin/, tab "מסכים"): a screenshot of every screen of the app with
// each button's recorded name (<screen>_<action>, e.g. welcome_login) written next to it.
//
// Walks the app running locally (the Expo dev server, http://localhost:8081 — start it first), signs in with the
// test account and visits the screens and sheets. Buttons are found by the data-track-as attribute that
// components/ui/pressable.tsx puts on every button on web (the action), joined to the current screen that
// lib/track.ts exposes as window.__mbScreen(): the same name a press records. A screen taller than
// the phone is photographed in parts, scrolling down.
//
// Output: docs/admin/screens/*.jpg and docs/admin/screens/index.json. Run: npm run screen-map
// (env: MB_APP_URL, MB_TEST_USER, MB_TEST_PASS)
//
// Safety: every write to Supabase is blocked (only sign-in and read functions get through), so nothing the walk
// presses is saved or recorded, and the dashboard's statistics are not touched. Crews and chats it opens live
// only in its own throwaway browser.
import { chromium } from "playwright";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "docs", "admin", "screens");
const APP = process.env.MB_APP_URL || "http://localhost:8081/";
// The test account documented in CLAUDE.md.
const USER = process.env.MB_TEST_USER || "testuser_mb1";
const PASS = process.env.MB_TEST_PASS || "test1234";
const MAX_PARTS = 6;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
const shots = []; // { id, title, parts: [file], names: [name] }
let page;

// ---------------------------------------------------------------- finding and pressing buttons

/** Presses the first visible, uncovered button whose name matches (string = exact, RegExp = test). */
async function press(name, { quiet = false } = {}) {
  const ok = await page.evaluate(({ src, isRe }) => {
    document.querySelectorAll("[data-press-me]").forEach((e) => e.removeAttribute("data-press-me"));
    const re = isRe ? new RegExp(src) : null;
    const scr = window.__mbScreen ? window.__mbScreen() : "";
    for (const el of document.querySelectorAll("[data-track-as]")) {
      const n = scr + "_" + (el.dataset.trackAs || "");
      if (re ? !re.test(n) : n !== src) continue;
      const r0 = el.getBoundingClientRect();
      if (r0.width < 2 || r0.height < 2) continue;
      el.scrollIntoView({ block: "center" });
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (top && (top === el || el.contains(top))) { el.setAttribute("data-press-me", "1"); return true; }
    }
    return false;
  }, { src: name instanceof RegExp ? name.source : name, isRe: name instanceof RegExp });
  if (!ok) { if (!quiet) log(`  (no button ${name})`); return false; }
  try { await page.click("[data-press-me]", { timeout: 4000 }); }
  catch {
    try { await page.click("[data-press-me]", { timeout: 4000, force: true }); } // still animating in
    catch { if (!quiet) log(`  (could not press ${name})`); return false; }
  }
  await sleep(1000);
  return true;
}

/** Closes whatever is on top: a close, back or cancel button of the current screen or sheet. */
async function closeTop() {
  for (const re of [/_close$/, /_back$/, /^profile_(details|achievements)_back$/, /_cancel$/]) if (await press(re, { quiet: true })) return true;
  return false;
}

/** Closes celebration popups (one can follow another). */
async function clearPopups() {
  for (let i = 0; i < 6; i++) {
    await sleep(800);
    if (!(await press(/_popup_ok$/, { quiet: true }))) return;
  }
}

async function scrollTop() {
  await page.evaluate(() => document.querySelectorAll("*").forEach((e) => { if (e.scrollTop) e.scrollTop = 0; }));
  await sleep(300);
}

// ---------------------------------------------------------------- photographing a screen

/** Writes each visible, uncovered button's name next to it, with an outline. Returns the names labelled. */
async function label() {
  return page.evaluate(() => {
    document.getElementById("__labels")?.remove();
    const layer = document.createElement("div");
    layer.id = "__labels";
    Object.assign(layer.style, { position: "fixed", inset: "0", zIndex: 2147483647, pointerEvents: "none" });
    const placed = []; const names = [];
    const vw = innerWidth, vh = innerHeight;
    const hit = (el, r) => [[0.5, 0.5], [0.2, 0.5], [0.8, 0.5], [0.5, 0.2], [0.5, 0.8]].some(([fx, fy]) => {
      const x = r.left + r.width * fx, y = r.top + r.height * fy;
      if (x < 0 || y < 0 || x >= vw || y >= vh) return false;
      const t = document.elementFromPoint(x, y);
      return !!t && (t === el || el.contains(t));
    });
    // innermost buttons first, so a card's own heart is labelled, not only the card
    const scr = window.__mbScreen ? window.__mbScreen() : "";
    const els = [...document.querySelectorAll("[data-track-as]")].filter((el) => el.dataset.trackAs);
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > vh) continue;
      if (!hit(el, r)) continue;
      const name = scr + "_" + el.dataset.trackAs;
      names.push(name);
      const ring = document.createElement("div");
      Object.assign(ring.style, { position: "fixed", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px",
        outline: "2px solid #e0115f", outlineOffset: "1px", borderRadius: "6px" });
      layer.appendChild(ring);
      const tag = document.createElement("div");
      tag.textContent = name;
      Object.assign(tag.style, { position: "fixed", font: "600 10px/1.2 ui-monospace,Consolas,monospace", color: "#fff", background: "#e0115f",
        padding: "1px 4px", borderRadius: "4px", whiteSpace: "nowrap", direction: "ltr", maxWidth: (vw - 4) + "px", overflow: "hidden", textOverflow: "ellipsis" });
      layer.appendChild(tag);
      // place the tag above the button, or inside its top edge; nudge down while it overlaps an earlier tag
      const w = Math.min(tag.scrollWidth || name.length * 6.2 + 8, vw - 4), h = 14;
      let x = Math.max(2, Math.min(r.left, vw - w - 2));
      let y = r.top - h - 1 < 0 ? r.top + 1 : r.top - h - 1;
      for (let k = 0; k < 12 && placed.some((p) => x < p.x + p.w && p.x < x + w && y < p.y + p.h && p.y < y + h); k++) y += h + 1;
      tag.style.left = x + "px"; tag.style.top = y + "px";
      placed.push({ x, y, w, h });
    }
    document.body.appendChild(layer);
    return names;
  });
}

/** The element that scrolls the screen's content (the tallest scrollable box on screen), scrolled by one page. */
async function scrollDown() {
  return page.evaluate(() => {
    const boxes = [...document.querySelectorAll("*")].filter((e) => {
      const s = getComputedStyle(e);
      return /(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 20 && e.clientHeight > 200;
    }).sort((a, b) => {
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      // the topmost layer wins (sheets over screens), then the biggest
      const ta = document.elementFromPoint(ra.left + ra.width / 2, ra.top + ra.height / 2), tb = document.elementFromPoint(rb.left + rb.width / 2, rb.top + rb.height / 2);
      const va = a.contains(ta) ? 1 : 0, vb = b.contains(tb) ? 1 : 0;
      return vb - va || rb.height * rb.width - ra.height * ra.width;
    });
    const el = boxes[0];
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height, innerHeight) / 2);
    if (!el.contains(top)) return false; // covered by a popup: nothing to scroll
    const before = el.scrollTop;
    el.scrollTop = before + el.clientHeight * 0.85;
    return el.scrollTop > before + 5;
  });
}

/** Photographs the current screen, in parts if it scrolls, with every button labelled. */
async function shoot(id, title) {
  await sleep(1500);
  const parts = []; const names = new Set();
  for (let i = 0; i < MAX_PARTS; i++) {
    const got = await label();
    got.forEach((n) => names.add(n));
    const file = `${id}${i ? "-" + (i + 1) : ""}.jpg`;
    await page.screenshot({ path: join(OUT, file), type: "jpeg", quality: 72 });
    parts.push(file);
    await page.evaluate(() => document.getElementById("__labels")?.remove());
    if (!(await scrollDown())) break;
    await sleep(700);
  }
  await scrollTop();
  shots.push({ id, title, parts, names: [...names].sort() });
  log(`  ${id}: ${parts.length} part(s), ${names.size} buttons`);
}

// ---------------------------------------------------------------- the walk

async function step(name, fn) {
  log(name);
  try { await clearPopups(); await fn(); } catch (e) { log(`  step failed: ${String(e.message).split("\n")[0]}`); }
}
const tab = (t) => press(new RegExp(`_tab_${t}$`), { quiet: true });
/** The profile's main view (it keeps its sub-view between tab switches). */
async function profileView() {
  await tab("profile");
  for (let i = 0; i < 4; i++) {
    if (await page.evaluate(() => !!document.querySelector('[data-track-as="achievements"]'))) return;
    if (!(await press(/^profile_(edit_close|edit_discard|details_back|achievements_back)$/, { quiet: true }))) return;
  }
}
async function home() { await tab("home"); await scrollTop(); }

async function main() {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, locale: "he-IL" });
  // Block every write to Supabase except signing in and the read-only functions.
  await ctx.route(/supabase\.co\/(rest|storage)\/v1\//, (route) => {
    const req = route.request(), m = req.method();
    if (m === "GET" || m === "HEAD" || m === "OPTIONS") return route.continue();
    if (m === "POST" && /\/rest\/v1\/rpc\//.test(req.url())) return route.continue();
    return route.fulfill({ status: 201, contentType: "application/json", body: "[]" });
  });
  page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss().catch(() => {}));
  await page.goto(APP, { waitUntil: "networkidle", timeout: 120000 });
  await sleep(2500);

  await step("welcome", () => shoot("welcome", "פתיחה"));
  await step("sign-up", async () => { if (await press("welcome_signup")) { await shoot("signup", "הרשמה"); await closeTop(); } });
  await step("login", async () => {
    await press("welcome_login");
    await shoot("login", "התחברות");
    await page.getByLabel(/שם משתמש/).first().fill(USER);
    await page.getByLabel(/סיסמה/).first().fill(PASS);
    await press("auth_login");
    await page.waitForFunction(() => window.__mbScreen && window.__mbScreen() !== "auth", null, { timeout: 90000 });
    await sleep(2500);
    if (await page.evaluate(() => !!document.querySelector('[data-track-as="popup_ok"]'))) await shoot("popup", "חלון קופץ (ברוכים השבים / הישג)");
    await clearPopups();
  });

  await step("home", () => shoot("home", "בית"));
  await step("search sheet", async () => {
    await home();
    if (!(await press("home_search"))) return;
    await shoot("search", "חיפוש");
    for (const [s, t] of [["where", "איפה"], ["when", "מתי"], ["price", "כמה"]]) {
      if (await press(`search_step_${s}`, { quiet: true })) await shoot("search-" + s, "חיפוש: " + t);
    }
    await closeTop();
  });
  await step("notifications", async () => { await home(); if (await press(/_notifications$/)) { await shoot("notifications", "התראות"); await closeTop(); } });
  await step("map", async () => { await home(); if (await press(/^home_map$/)) { await shoot("map", "מפה"); for (const k of ["cat", "kind", "place", "dist"]) if (await press(`map_panel_${k}`, { quiet: true })) { await shoot("map-" + k, "מפה: מסנן"); await press(`map_panel_${k}`, { quiet: true }); } await closeTop(); } });
  await step("archive", async () => {
    await home();
    if (!(await press(/^home_see_all_/))) return;
    await shoot("archive", "ארכיון");
    if (await press("archive_sort")) { await shoot("archive-sort", "ארכיון: מיון"); await press("archive_sort", { quiet: true }); }
    if (await press("archive_filters")) { await shoot("filters", "מסננים"); await closeTop(); }
    await closeTop();
  });
  await step("activity", async () => {
    await home();
    if (!(await press(/^home_activity_post$/))) return;
    await shoot("activity", "פרטי פעילות");
    if (await press("activity_reviews_toggle", { quiet: true })) { await shoot("activity-reviews", "פרטי פעילות: ביקורות"); }
    if (await press("activity_open_map", { quiet: true })) { await shoot("activity-map", "מפת הפעילות"); await press(/^activity_map_close$/, { quiet: true }); }
    await press("activity_back", { quiet: true });
  });
  await step("favorites", async () => {
    await tab("favorites");
    await shoot("favorites", "מועדפים");
    if (await press("favorites_sort")) { await shoot("favorites-sort", "מועדפים: מיון"); await press("favorites_sort", { quiet: true }); }
  });
  await step("social", async () => { await tab("social"); await shoot("social", "חברתי"); });
  await step("new crew", async () => {
    await tab("social");
    if (!(await press("social_new_crew"))) return;
    await shoot("social-new-crew", "חברתי: חבורה חדשה");
    await page.getByPlaceholder(/למשל/).fill("חבורת בדיקה");
    if (!(await press("social_new_crew_create"))) return;
    await sleep(1500);
    if (await page.evaluate(() => !!document.querySelector('[data-track-as="popup_ok"]'))) await shoot("crew-popup", "חלון קופץ: חבורה נוצרה");
    await clearPopups();
    await shoot("crew", "חבורה");
    if (await press("crew_details")) {
      await shoot("crew-details", "חבורה: פרטים");
      if (await press(/^crew_(first|new)_activity$/, { quiet: true })) { await clearPopups(); await shoot("crew-event", "חבורה: פעילות חדשה"); }
    }
  });
  // The activity's four stages, as the sender sees them (2026-12-20): the vote, the place-and-time editor, the chat
  // with a faded card and its back button, the step bar with back and skip, going back, meeting up and rating.
  // The calendar and time wheel are not opened: their buttons are not recorded (noTrack), so they'd show no names.
  await step("crew stages", async () => {
    if (!(await press("crew_event_pick_activity"))) return;
    await clearPopups();
    await shoot("crew-vote", "חבורה: הצבעה");
    if (!(await press("crew_go_to_meet"))) return;
    await shoot("crew-meet-editor", "חבורה: בחירת מקום ושעה");
    await page.getByText("מחר", { exact: true }).first().click(); // not today: a plan for today moves straight on to meeting up
    await page.getByPlaceholder("למשל: ליד התחנה").fill("ליד התחנה");
    if (!(await press("crew_meet_publish"))) return;
    await clearPopups();
    await shoot("crew-chat-stages", "חבורה: צ׳אט עם שלבי הפעילות");
    if (!(await press("crew_event_page"))) return;
    await shoot("crew-meet", "חבורה: תיאום (שורת השלבים: חזרה ודילוג)");
    if (await press("crew_stage_back")) { await shoot("crew-back", "חבורה: חזרה לשלב קודם"); await press("crew_stage_back_cancel", { quiet: true }); }
    if (!(await press("crew_stage_skip"))) return;
    await clearPopups();
    await shoot("crew-go", "חבורה: היפגשות");
    if (await press("crew_end_event")) { await clearPopups(); await shoot("crew-rate", "חבורה: דירוג"); }
  });
  // from a card on Home: the activity page's own send button opens the sheet underneath the page (zIndex)
  await step("send sheet (with the crew)", async () => { await home(); if (await press("home_send")) { await shoot("send", "שליחה לחברים"); await press("send_close", { quiet: true }); } });
  await step("new chat", async () => { await tab("social"); if (await press("social_new_chat")) { await shoot("social-new-chat", "חברתי: צ׳אט חדש"); await press("social_new_chat_close", { quiet: true }); } });
  await step("other profile", async () => { await tab("social"); if (await press("social_user_profile")) { await shoot("other-profile", "פרופיל של משתמש אחר"); await closeTop(); } });
  await step("profile", async () => { await tab("profile"); await shoot("profile", "פרופיל"); });
  await step("profile details", async () => {
    await profileView();
    if (!(await press("profile_details"))) return;
    await shoot("profile-details", "פרופיל: פרטים");
    if (await press("profile_details_edit")) { await shoot("profile-edit", "פרופיל: עריכה"); await press("profile_edit_close", { quiet: true }); }
    await press("profile_details_back", { quiet: true });
  });
  await step("achievements", async () => {
    await profileView();
    if (!(await press("profile_achievements"))) return;
    await shoot("profile-achievements", "פרופיל: הישגים");
    if (await press(/^profile_achievement$/)) { await shoot("achievement-popup", "חלון הישג"); await clearPopups(); await page.keyboard.press("Escape"); }
    await press("profile_achievements_back", { quiet: true });
  });
  for (const [k, id, title] of [["followers", "followers", "עוקבים"], ["following", "following", "במעקב"]]) {
    await step(id, async () => { await profileView(); if (await press(`profile_${k}`)) { await shoot(id, title); await closeTop(); } });
  }
  await step("settings", async () => { await profileView(); if (await press("profile_settings")) { await shoot("settings", "הגדרות"); await closeTop(); } });

  writeFileSync(join(OUT, "index.json"), JSON.stringify({ generated_at: new Date().toISOString(), screens: shots }));
  log(`done: ${shots.length} screens`);
  await browser.close();
}

main().catch((e) => { console.error(e); process.exit(1); });

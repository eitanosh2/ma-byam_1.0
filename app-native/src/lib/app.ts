// The app's state and logic, ported from the legacy single file (docs/legacy/index.html).
//
// Design: one mutable state object `S` plus `notify()`. React components read it
// through `useApp()` (re-renders on every change) and call the exported action
// functions. This keeps the legacy logic nearly line-for-line, which is the
// point of a port: the behaviour (RLS-aware queries, scoring, achievements) is
// already verified, so the less it is reshaped the less it can break.
//
// Legacy function names are kept (recommendedActivities, toggleFavorite, ...).
import { useSyncExternalStore } from "react";
import { I18nManager, Linking, Platform } from "react-native";
import { colorScheme } from "nativewind";
import * as Location from "expo-location";
import { store, hydrateStorage } from "./storage";
import { sb, withTimeout, isNetworkFailure, NET_TIMEOUT_MS } from "./supabase";
import { STRINGS, LANG_DIR, type Lang, type Dict } from "./strings";
import { ACHIEVEMENTS, ACH_BY_KEY, ACH_KEY_INDEX, levelKey, pointsOf, pointsOfKey, rankOf, type AchDef } from "./achDefs";
import { achCondText } from "./achStrings";
import { playAchievementSound } from "./sound";
import { trackActivity } from "./track";
import {
  cleanActivity, hasCoords, placeOf, detailKind, activityTimestamp, haversineKm, localISODate,
  PASSWORD_RE, PASSWORD_CHARS_RE, USERNAME_RE, usernameToEmail
} from "./format";

export type Screen =
  | "welcome" | "auth" | "quiz" | "home" | "archive" | "favorites" | "social" | "profile"
  | "settings" | "otherProfile" | "followList" | "map" | "crew" | "chat" | "notifications"
  | "rights" | "contact" | "recovery";

/** onPress: what a tap opens. notif: it came from the inbox, so a newer one may take its place in the queue. */
export type Notice = { title: string; body?: string; achKey?: string; ms?: number; notif?: boolean; onPress?: () => void };
/** A big moment shown as a sheet with confetti: an achievement, the first save, a new crew. */
export type Celebration = {
  kind: "achievement" | "first_save" | "crew" | "achView" | "rank" | "welcomeBack"; title: string; body?: string;
  /** "welcomeBack": new activities since the last visit (the sheet offers to open them) */
  fresh?: number;
  /** a stored key (one level) for "achievement"; the achievement's own key for "achView" */
  achKey?: string;
  /** "achView": the level shown (0 = locked), and whether it is someone else's badge (no progress then) */
  tier?: number; other?: boolean; points?: number;
};

const ACTIVITY_COLS = [
  "id", "item_kind", "schedule_type", "category", "topics", "title",
  "short_description", "description", "organization_name", "location_name",
  "neighborhood", "start_date", "end_date", "start_time", "end_time",
  "recurrence_freq", "recurrence_days", "sessions_count", "age_min", "age_max",
  "is_accessible", "price", "price_period", "registration_required",
  "registration_url", "registration_deadline", "capacity", "spots_left", "participants_count",
  "source_url", "source_name", "status", "image_url", "created_at", "lat", "lng",
  "activity_type", "subtype", "contact_name", "contact_note", "requirements", "employment_type",
  "hourly_wage", "pay_note", "youth_role", "school_year", "group_friendly",
  "contact_phone", "contact_email"
].join(",");
const ACTIVITIES_CACHE_KEY = "mb_activities_v1";
const PROFILE_BASE_COLS = "username, avatar_url, theme_pref, text_size, language, is_private";
// Add new optional users columns here: a missing column degrades to "not set".
const PROFILE_NEW_COLS = ["banner_url", "display_name", "crew_join_ask"];
export const LOC_DISMISS_KEY = "mb_loc_dismissed";
export const MAP_RADII = [1, 3, 5, 10, 25];
export const POSTS_MAX = 5;

function readActivitiesCache(): any[] {
  try {
    const parsed = JSON.parse(store.getItem(ACTIVITIES_CACHE_KEY) || "null");
    return Array.isArray(parsed?.rows) ? parsed.rows.map(cleanActivity) : [];
  } catch { return []; }
}


export const S = {
  // --- i18n / look ---
  lang: "he" as Lang,
  theme: "system" as "system" | "light" | "dark",
  textSize: "medium" as "small" | "medium" | "large",

  // --- navigation (no router: a screen + a back stack, like the legacy showX() functions) ---
  booted: false,
  screen: "welcome" as Screen,
  stack: [] as { screen: Screen; params: any }[],
  // How the current screen was reached and when, for the screen transition and the card cascade (components/ui/motion.tsx).
  navKind: "tab" as "tab" | "push" | "back",
  navAt: Date.now(),
  params: {} as any,            // per-screen params: archive {mode,q}, otherProfile {userId}, followList {kind,userId}, profile {mode}
  helpOpen: false, // the help sheet (components/help)
  detailId: null as string | null,   // activity detail is an overlay over any screen
  filterSheetOpen: false,
  filtersOpen: false,
  mapSheetId: null as string | null, // full-screen map of one activity
  sendActivityId: null as string | null, // the "send to a chat or crew" sheet
  shareOut: null as { title: string; message: string; url: string } | null, // apps to share to, where the browser has no share menu

  // --- data ---
  activities: [] as any[],
  activitiesStatus: "loading" as "loading" | "ready" | "unavailable" | "empty",

  // --- account ---
  currentUserId: null as string | null,
  userProfile: null as any,
  isGuest: false,
  greetingName: null as string | null,
  favoriteIds: new Set<string>(),
  favoritedAt: new Map<string, string>(),
  followedFavoritesByActivity: new Map<string, any[]>(),
  /** Friends (mutual, approved) who marked "going" / "I was there", by activity. attendanceReady: the database knows about it. */
  friendMarks: new Map<string, { going: any[]; went: any[] }>(),
  attendanceReady: false,
  /** When I marked "going", by activity. */
  goingAt: new Map<string, string>(),
  /** Accounts I blocked, by id. */
  blocked: new Map<string, any>(),
  safety: null as null | { kind: "user" | "chat_message" | "crew_message" | "crew" | "review"; ref: string; userId?: string; name?: string }, // the report / block sheet
  currentInterestTopics: [] as string[],
  myPrefs: null as any,
  earnedAchievements: new Map<string, string>(),
  achievementsLoaded: false,
  myEventKinds: new Set<string>(),
  myOpenDays: new Set<string>(),
  socialFactsCache: null as null | { following: number; mutual: number; reviews: number; reviewedIds: Set<string>; invites: number },
  /** What each levelled achievement has counted so far, for the progress line (filled by runAchievementCheck). */
  achCounts: {} as Record<string, number>,
  /** user_actions rows by kind: "map" → days, "share" / "went" → activity ids. */
  myActions: new Map<string, Set<string>>(),
  achSound: true,
  dismissedRecommendedUsers: new Set<string>(),
  quizUserId: null as string | null,

  // --- location (memory only, never stored) ---
  userLoc: null as null | { lat: number; lng: number; acc?: number },
  locStatus: "idle" as "idle" | "asking" | "granted" | "denied" | "unavailable" | "off",

  // --- shared filter for Home, archive and map ---
  pf: { cats: [] as string[], kinds: [] as string[], places: [] as string[], radius: null as number | null,
        days: [] as number[], free: false, priceMax: null as number | null,
        anchor: null as null | { lat: number; lng: number; label: string }, originMode: "me" as "me" | "anchor" },

  // --- feedback ---
  notices: [] as Notice[],
  celebrations: [] as Celebration[],
  toastMsg: "" as string,
};
export type AppState = typeof S;

// ---------------------------------------------------------------- store plumbing
let version = 0;
const listeners = new Set<() => void>();
export function notify() { version++; listeners.forEach(l => l()); }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
/** Re-renders the calling component on every state change. Returns S (read fields off it). */
export function useApp(): AppState {
  useSyncExternalStore(subscribe, () => version);
  return S;
}
/** The current language's dict. Call inside components after useApp() so they re-render on change. */
export const L = (): Dict => STRINGS[S.lang];
export const useT = (): Dict => { useApp(); return STRINGS[S.lang]; };
export const isRtl = () => LANG_DIR[S.lang] === "rtl";

// ---------------------------------------------------------------- navigation
/** Go to a screen, remembering where we came from so back() can return. */
/** Read what the device remembers (language, theme, guest flag, activity copy). Called once, first thing in boot(). */
export function hydrateFromStorage() {
  const l = store.getItem("mb_lang") as Lang;
  S.lang = l && STRINGS[l] ? l : "he";
  S.theme = (store.getItem("mb_theme") || "system") as any;
  S.textSize = (store.getItem("mb_text_size") || "medium") as any;
  S.isGuest = store.getItem("mb_guest") === "1";
  S.achSound = store.getItem("mb_ach_sound") !== "0";
  S.activities = readActivitiesCache();
  S.activitiesStatus = S.activities.length ? "ready" : "loading";
}
export function go(screen: Screen, params: any = {}, opts: { replace?: boolean } = {}) {
  if (!opts.replace && S.booted) S.stack.push({ screen: S.screen, params: S.params });
  S.screen = screen; S.params = params; S.navKind = "push"; S.navAt = Date.now();
  notify();
}
export function back(fallback: Screen = "home") {
  const prev = S.stack.pop();
  S.screen = prev ? prev.screen : fallback;
  S.params = prev ? prev.params : {}; S.navKind = "back"; S.navAt = Date.now();
  notify();
}
/** Bottom-nav / root jump: clears the back stack. */
export function goRoot(screen: Screen, params: any = {}) {
  if (S.screen !== screen) { S.navKind = "tab"; S.navAt = Date.now(); }
  S.stack = []; S.screen = screen; S.params = params; S.detailId = null;
  notify();
}
/** `count: false` reopens an activity the user is returning to (not a new view for the dashboard). */
export function openDetail(id: string, opts: { count?: boolean } = {}) {
  S.detailId = id; notify();
  if (opts.count !== false) trackActivity("open", id);
}
export function closeDetail() { S.detailId = null; notify(); }

// ---------------------------------------------------------------- look & language
/** Direction is applied by the root view (style.direction) so a language switch needs no reload; I18nManager is also set so native widgets agree from the next launch. */
export function applyDocLang() {
  const rtl = LANG_DIR[S.lang] === "rtl";
  try { I18nManager.allowRTL(true); if (I18nManager.isRTL !== rtl) I18nManager.forceRTL(rtl); } catch {}
  if (Platform.OS === "web" && typeof document !== "undefined") { document.documentElement.lang = S.lang; document.documentElement.dir = rtl ? "rtl" : "ltr"; }
}
let webThemePref = "system";
let webThemeWatch = false;
/**
 * Native: nativewind switches the CSS variables itself. Web: tailwind runs with darkMode "class", so the classes only go dark
 * when <html> has "dark" — set it here from the same choice useColorScheme() reports, or the hex palette used for icons
 * (dark on a dark device) and the class colours (always light) disagree: white icons on a white page.
 */
function syncWebDarkClass() {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  const sysDark = typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = webThemePref === "dark" || (webThemePref !== "light" && sysDark);
  document.documentElement.classList.toggle("dark", dark);
  syncWebChrome(dark);
}
/**
 * The browser paints its status bar from <meta theme-color> and the strips around the app from the page background, and
 * the export ships the old yellow for both. Keep them the app ground (white, or near-black in dark mode), and let the page
 * run under the phone cut-outs (viewport-fit=cover; the bottom nav and sheets already add the safe-area insets).
 */
function syncWebChrome(dark: boolean) {
  const bg = dark ? "#121212" : "#FFFFFF";
  document.documentElement.style.backgroundColor = bg;
  document.body.style.backgroundColor = bg;
  const metas = Array.from(document.querySelectorAll('meta[name="theme-color"]'));
  const m = metas[0] || document.head.appendChild(Object.assign(document.createElement("meta"), { name: "theme-color" }));
  metas.slice(1).forEach(x => x.remove());
  m.removeAttribute("media");
  m.setAttribute("content", bg);
  const vp = document.querySelector('meta[name="viewport"]');
  if (vp && !/viewport-fit/.test(vp.getAttribute("content") || "")) vp.setAttribute("content", "width=device-width, initial-scale=1, viewport-fit=cover");
}
export function applyTheme(pref: string) {
  colorScheme.set(pref === "light" || pref === "dark" ? pref : "system");
  webThemePref = pref;
  syncWebDarkClass();
  if (!webThemeWatch && Platform.OS === "web" && typeof matchMedia !== "undefined") {
    webThemeWatch = true;
    matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", syncWebDarkClass);
  }
}
/** Text size is a scale applied by components through scale()/fs() (see lib/scale.ts); nothing global to set on native. */
export function applyTextSize(_size: string) { /* read from S.textSize */ }
export function setLanguage(lang: Lang) {
  S.lang = lang;
  store.setItem("mb_lang", lang);
  applyDocLang();
  notify();
}
export function setThemePref(pref: "system" | "light" | "dark") {
  S.theme = pref; store.setItem("mb_theme", pref); applyTheme(pref); notify();
}
export function setTextSizePref(size: "small" | "medium" | "large") {
  S.textSize = size; store.setItem("mb_text_size", size); applyTextSize(size); notify();
}
/** The achievement chime, on by default; kept on the device. */
export function setAchSound(on: boolean) {
  S.achSound = on; store.setItem("mb_ach_sound", on ? "1" : "0"); notify();
  if (on) playAchievementSound();
}
/** Guest preferences live in localStorage only. */
export function loadGuestSettings() {
  S.theme = (store.getItem("mb_theme") || "system") as any;
  S.textSize = (store.getItem("mb_text_size") || "medium") as any;
  applyTheme(S.theme); applyTextSize(S.textSize);
  S.lang = (store.getItem("mb_lang") as Lang) || "he";
  applyDocLang();
}

// ---------------------------------------------------------------- feedback
let toastTimer: any = null;
export function toast(msg: string) {
  S.toastMsg = msg; notify();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { S.toastMsg = ""; notify(); }, 3200);
}
/** The black top notice; shown one at a time from a queue, tap to dismiss. */
export function showNotice(n: Notice) { S.notices.push(n); notify(); }
export function dismissNotice() { S.notices.shift(); notify(); }
/** Queue a celebration sheet; one shows at a time. */
export function celebrate(c: Celebration) { S.celebrations.push(c); notify(); }
export function dismissCelebration() { S.celebrations.shift(); notify(); }

// ---------------------------------------------------------------- activities
export async function loadActivities() {
  try {
    const { data, error } = await withTimeout(
      // id breaks created_at ties so category chip order does not shuffle between loads.
      sb.from("activities").select(ACTIVITY_COLS).eq("is_published", true)
        .order("created_at", { ascending: true }).order("id", { ascending: true })
    ) as any;
    if (error) throw error;
    const fresh = (data || []).map(cleanActivity);
    const changed = JSON.stringify(fresh) !== JSON.stringify(S.activities) || S.activitiesStatus !== "ready";
    S.activities = fresh;
    S.activitiesStatus = fresh.length ? "ready" : "empty";
    try {
      store.setItem(ACTIVITIES_CACHE_KEY, JSON.stringify({ at: new Date().toISOString(), rows: data || [] }));
    } catch { /* storage blocked or full: the live copy still serves this session */ }
    if (changed) notify();
  } catch (err: any) {
    console.warn("activities unavailable, keeping the device copy:", err.message);
    if (!S.activities.length) { S.activitiesStatus = "unavailable"; notify(); }
  }
}

export const activityById = (id: string | null) => S.activities.find(a => a.id === id) || null;
export const categoryOrder = () => [...new Set(S.activities.map(a => a.category))] as string[];
export function matchesQuery(a: any, q: string) {
  if (!q) return true;
  return [a.title, a.short_description, a.description, a.organization_name, a.neighborhood, a.location_name].join(" ").includes(q);
}
export function topicsForCategory(list: any[], cat: string) {
  const set = new Set<string>();
  list.filter(a => a.category === cat).forEach(a => (a.topics || []).forEach((t: string) => set.add(t)));
  return [...set];
}

// ---------------------------------------------------------------- shared filter (pf)
export const pfOrigin = () => (S.pf.originMode === "anchor" && S.pf.anchor ? S.pf.anchor : S.userLoc);
export const pfActive = () => S.pf.cats.length + S.pf.kinds.length + S.pf.places.length + (S.pf.radius != null ? 1 : 0)
  + (S.pf.days.length ? 1 : 0) + (S.pf.free || S.pf.priceMax != null ? 1 : 0);

/** The home sections: activity_type grouped into a few names a teen recognises. Anything unknown is "other". */
export const TYPE_GROUPS: { key: string; types: string[] }[] = [
  { key: "clubs", types: ["club", "course"] },
  { key: "jobs", types: ["job"] },
  { key: "volunteer", types: ["volunteer"] },
  { key: "shows", types: ["show"] },
  { key: "events", types: ["event", "competition"] },
  { key: "workshops", types: ["workshop", "lecture"] },
  { key: "camps", types: ["camp", "tour"] },
  { key: "other", types: [] },
];
export function typeGroupOf(a: any): string {
  const g = TYPE_GROUPS.find(x => x.types.includes(a.activity_type));
  if (g) return g.key;
  if (!a.activity_type) return a.item_kind === "event" ? "events" : a.schedule_type === "recurring" ? "clubs" : "other";
  return "other";
}
/** The poster each type tile borrows: the generated art of a category that reads as that type. */
export const GROUP_ART: Record<string, string> = { clubs: "sport", shows: "stage", events: "music", workshops: "learning", camps: "nature", jobs: "jobs", volunteer: "volunteer", other: "gaming" };
export const activitiesOfGroup = (key: string) => S.activities.filter(a => typeGroupOf(a) === key);
const priceOf = (a: any): number | null => (a.price == null || a.price === "" || isNaN(Number(a.price)) ? null : Number(a.price));
/** While the jobs section is in development, only the newest few are shown (owner's task 9). A saved one stays in Favorites. */
export const JOBS_MAX = 10;
let jobsOf: any[] | null = null, jobsIn = new Set<any>();
export function jobShown(a: any) {
  if (jobsOf !== S.activities) {
    jobsOf = S.activities;
    jobsIn = new Set(S.activities.filter(x => x.activity_type === "job").sort((x, y) => (Date.parse(y.created_at || "") || 0) - (Date.parse(x.created_at || "") || 0)).slice(0, JOBS_MAX));
  }
  return jobsIn.has(a);
}
export function passesPF(a: any) {
  const pf = S.pf;
  if (a.activity_type === "job" && !jobShown(a)) return false;
  if (pf.cats.length && !pf.cats.includes(a.category)) return false;
  if (pf.kinds.length && !pf.kinds.includes(detailKind(a))) return false;
  if (pf.places.length && !pf.places.includes(placeOf(a))) return false;
  if (pf.days.length) {
    // Weekly activities meet on recurrence_days (0 = Sunday); a dated one counts when it falls on a chosen day.
    const rec: number[] = Array.isArray(a.recurrence_days) ? a.recurrence_days.map(Number) : [];
    const on = rec.length ? rec : a.start_date ? [new Date(a.start_date + "T00:00:00").getDay()] : [];
    if (!on.some(d => pf.days.includes(d))) return false;
  }
  if (pf.free || pf.priceMax != null) {
    // An activity with no listed price is left out of a price filter rather than guessed.
    const p = priceOf(a);
    if (p == null) return false;
    if (pf.free && p > 0) return false;
    if (pf.priceMax != null && p > pf.priceMax) return false;
  }
  if (pf.radius != null) {
    const o = pfOrigin();
    // No origin yet: the distance filter waits for one instead of hiding everything.
    if (o && (!hasCoords(a) || haversineKm(o.lat, o.lng, a.lat, a.lng) > pf.radius)) return false;
  }
  return true;
}
export const pfActivities = () => S.activities.filter(passesPF);
/** Places sorted by how many activities are there. Chosen by *value* here (React has no data-attribute round trip). */
export function pfPlaceList() {
  const count = new Map<string, number>();
  for (const a of S.activities) { const p = placeOf(a); if (p) count.set(p, (count.get(p) || 0) + 1); }
  return [...count.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).map(e => e[0]);
}
export function pfToggle(key: "cats" | "kinds" | "places", val: string) {
  const arr = S.pf[key]; const i = arr.indexOf(val);
  if (i >= 0) arr.splice(i, 1); else arr.push(val);
  logUserEvent("filter"); notify();
}
export function pfSetRadius(r: number | null) { S.pf.radius = r; logUserEvent("filter"); notify(); }
export function pfToggleDay(d: number) {
  const i = S.pf.days.indexOf(d);
  if (i >= 0) S.pf.days.splice(i, 1); else S.pf.days.push(d);
  logUserEvent("filter"); notify();
}
export function pfSetPrice(free: boolean, max: number | null) { S.pf.free = free; S.pf.priceMax = max; logUserEvent("filter"); notify(); }
export function pfClear() { S.pf.cats = []; S.pf.kinds = []; S.pf.places = []; S.pf.radius = null; S.pf.days = []; S.pf.free = false; S.pf.priceMax = null; notify(); }

// ---------------------------------------------------------------- location
export function distanceKm(a: any) {
  return S.userLoc && hasCoords(a) ? haversineKm(S.userLoc.lat, S.userLoc.lng, a.lat, a.lng) : null;
}
export function distanceText(a: any) {
  const km = distanceKm(a);
  if (km == null) return "";
  const t = L();
  return km < 1 ? t.distM(Math.max(10, Math.round(km * 100) * 10)) : t.distKm(km < 10 ? km.toFixed(1) : String(Math.round(km)));
}
export function distSuffix(a: any) {
  const d = distanceText(a);
  return d ? ` · ${L().distAway(d)}` : "";
}
export const LOC_OFF_KEY = "mb_loc_off";
/** The user turned location off inside the app: nothing asks or reads it until they turn it on again. */
export const locOffInApp = () => store.getItem(LOC_OFF_KEY) === "1";
/** Turning location off forgets the fix and any distance filter; turning it on asks the system again. */
export async function setLocationEnabled(on: boolean) {
  if (on) { await allowLocation(); return; }
  store.setItem(LOC_OFF_KEY, "1");
  S.userLoc = null; S.locStatus = "off";
  if (S.pf.originMode === "me") S.pf.radius = null;
  notify();
}
/**
 * Ask for location from inside the app. When the system will not show its dialog any more (blocked earlier), say where to
 * allow it: the device settings on a phone, the lock icon in a browser (a web page cannot open those settings).
 */
export async function allowLocation() {
  await requestLocation();
  if (S.locStatus !== "denied") return;
  if (Platform.OS === "web") toast(L().locBlockedWeb);
  else Linking.openSettings().catch(() => {});
}
/** An explicit tap (a switch, "near me", a map button) is the user asking for location, so it also undoes "off". */
export async function requestLocation() {
  store.removeItem(LOC_OFF_KEY);
  S.locStatus = "asking"; notify();
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== "granted") { S.locStatus = perm.canAskAgain === false || perm.status === "denied" ? "denied" : "unavailable"; notify(); return; }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    S.userLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy ?? undefined }; S.locStatus = "granted"; notify();
  } catch { S.locStatus = "unavailable"; notify(); }
}
/**
 * Opening the app (and opening the map) asks the system for location straight away — the device or browser dialog,
 * no in-app prompt first. Already allowed: take a fix silently. Blocked for good: record it, Settings shows how to allow it.
 */
export async function initLocation() {
  if (locOffInApp()) { S.locStatus = "off"; notify(); return; }
  try {
    const p = await Location.getForegroundPermissionsAsync();
    if (p.status === "granted" || p.canAskAgain !== false) requestLocation();
    else { S.locStatus = "denied"; notify(); }
  } catch { requestLocation(); }
}
/** The map asks again whenever it opens without a location. */
export function ensureLocation() {
  if (locOffInApp() || S.locStatus === "granted" || S.locStatus === "asking") return;
  // Ask the system straight away, whatever happened before: the dialog shows whenever the device or browser still allows one.
  requestLocation();
}
export function dismissLocPrompt() { store.setItem(LOC_DISMISS_KEY, "1"); notify(); }
export const showLocPrompt = () =>
  (S.locStatus === "idle" && store.getItem(LOC_DISMISS_KEY) !== "1") || S.locStatus === "asking";

// ---------------------------------------------------------------- favorites & friends' saves
export async function loadFavorites() {
  S.favoriteIds = new Set(); S.favoritedAt = new Map();
  if (S.isGuest || !S.currentUserId) return;
  const { data } = await sb.from("favorites").select("activity_id, created_at").eq("user_id", S.currentUserId);
  (data || []).forEach((row: any) => { S.favoriteIds.add(row.activity_id); S.favoritedAt.set(row.activity_id, row.created_at); });
}

// Two queries, not N: everyone this account follows (accepted), then every
// favorite row any of them hold. favorites_select_visible already lets a follower read them.
let marksAt = 0;
/** Which friends are going to, or went to, which activity. `ifOlder`: skip when it was read more recently than this. */
export async function loadFriendMarks(ifOlder = 0) {
  const me = S.currentUserId;
  if (S.isGuest || !me || Date.now() - marksAt < ifOlder) return;
  marksAt = Date.now();
  const { data, error } = await sb.rpc("friends_attendance");
  if (S.currentUserId !== me) return;
  if (error) { if (error.code === "PGRST202") S.attendanceReady = false; return; }
  const map: typeof S.friendMarks = new Map();
  ((data || []) as any[]).forEach(r => {
    if (!map.has(r.activity_id)) map.set(r.activity_id, { going: [], went: [] });
    map.get(r.activity_id)![r.kind as "going" | "went"].push(r);
  });
  S.friendMarks = map; S.attendanceReady = true; notify();
}
export async function loadFollowedFavoritesMap() {
  loadFriendMarks();
  S.followedFavoritesByActivity = new Map();
  if (S.isGuest || !S.currentUserId) return;
  const { data: rel } = await sb.from("follows").select("followee_id").eq("follower_id", S.currentUserId).eq("status", "accepted");
  const followeeIds = [...new Set((rel || []).map((r: any) => r.followee_id))];
  if (!followeeIds.length) { notify(); return; }
  const { data: favs } = await sb.from("favorites").select("activity_id, user_id").in("user_id", followeeIds);
  if (!favs || !favs.length) { notify(); return; }
  const userIds = [...new Set(favs.map((f: any) => f.user_id))];
  const { data: users } = await sb.from("users").select("id, username, display_name, avatar_url, is_private").in("id", userIds);
  const userById = new Map((users || []).map((u: any) => [u.id, u]));
  favs.forEach((f: any) => {
    const u = userById.get(f.user_id);
    if (!u) return;
    if (!S.followedFavoritesByActivity.has(f.activity_id)) S.followedFavoritesByActivity.set(f.activity_id, []);
    S.followedFavoritesByActivity.get(f.activity_id)!.push(u);
  });
  notify();
}
export const followedFavoritesFor = (id: string) => S.followedFavoritesByActivity.get(id) || [];
export const isFavorite = (id: string) => S.favoriteIds.has(id);

export async function toggleFavorite(activityId: string) {
  if (!S.currentUserId) return;
  const wasFav = S.favoriteIds.has(activityId);
  if (wasFav) { S.favoriteIds.delete(activityId); S.favoritedAt.delete(activityId); }
  else { S.favoriteIds.add(activityId); S.favoritedAt.set(activityId, new Date().toISOString()); }
  notify();
  try {
    const { error } = wasFav
      ? await sb.from("favorites").delete().eq("user_id", S.currentUserId).eq("activity_id", activityId)
      : await sb.from("favorites").insert({ user_id: S.currentUserId, activity_id: activityId });
    if (error) throw error;
    if (!wasFav) {
      trackActivity("favorite", activityId);
      if (S.favoriteIds.size === 1) { const t = L(); celebrate({ kind: "first_save", title: t.firstSaveTitle, body: t.firstSaveBody }); }
      checkAchievements();
    }
  } catch (err) {
    if (wasFav) { S.favoriteIds.add(activityId); S.favoritedAt.set(activityId, new Date().toISOString()); }
    else { S.favoriteIds.delete(activityId); S.favoritedAt.delete(activityId); }
    notify(); toast(L().saveFailedMsg); console.error(err);
  }
}

export const baseFavorites = () => S.activities.filter(a => a.id && S.favoriteIds.has(a.id));
export function sortFavorites(list: any[], sortKey: string) {
  const collator = new Intl.Collator(({ he: "he-IL", ar: "ar-IL", en: "en-GB", ru: "ru-RU" } as any)[S.lang]);
  const sorted = [...list];
  if (sortKey === "recent") sorted.sort((a, b) => +new Date(S.favoritedAt.get(b.id) || 0) - +new Date(S.favoritedAt.get(a.id) || 0));
  else if (sortKey === "category") sorted.sort((a, b) => categoryOrder().indexOf(a.category) - categoryOrder().indexOf(b.category) || collator.compare(a.title, b.title));
  else if (sortKey === "name") sorted.sort((a, b) => collator.compare(a.title, b.title));
  else sorted.sort((a, b) => activityTimestamp(a) - activityTimestamp(b));
  return sorted;
}
export function activityStatusInfo(a: any) {
  const status = a.status || "open";
  return { status, label: L().activityStatus[status] || status };
}

// ---------------------------------------------------------------- recommendations (scored client-side)
export function favoritedTopicsAndCategories() {
  const topics = new Set<string>(), categories = new Set<string>();
  S.activities.filter(a => a.id && S.favoriteIds.has(a.id)).forEach(a => {
    categories.add(a.category); (a.topics || []).forEach((t: string) => topics.add(t));
  });
  return { topics, categories };
}
const FRIEND_SAVE_WEIGHT = 4; // a real person's choice outweighs an inferred topic match
export function friendSaveBoost(a: any) {
  if (!a.id || S.favoriteIds.has(a.id)) return 0;
  return followedFavoritesFor(a.id).length * FRIEND_SAVE_WEIGHT;
}
const GRADE_AGES: Record<string, number[]> = { "ז": [12, 13], "ח": [13, 14], "ט": [14, 15], "י": [15, 16], "יא": [16, 17], "יב": [17, 18] };
/**
 * Whether the activity's ages include this person's: the age they gave, else their grade's. With neither, only
 * classes that end at 12 are ruled out (children's classes; the app is for 12-18). Activities with no ages always fit.
 */
export function ageFits(a: any) {
  const given = (String(S.myPrefs?.age_range || "").match(/\d+/g) || []).map(Number);
  const ages = given.length ? given : GRADE_AGES[S.myPrefs?.grade] || [];
  if (!ages.length) return a.age_max == null || a.age_max > 12;
  return (a.age_min == null || a.age_min <= Math.max(...ages)) && (a.age_max == null || a.age_max >= Math.min(...ages));
}
// Activities rarely carry the questionnaire's own words as topics, so its answers are matched by category (interestCategories).
function recommendationScore(a: any, signal: ReturnType<typeof favoritedTopicsAndCategories>, interests: Set<string>) {
  let score = interests.has(a.category) ? 2 : 0;
  (a.topics || []).forEach((t: string) => {
    if (S.currentInterestTopics.includes(t)) score += 2;
    if (signal.topics.has(t)) score += 1;
  });
  if (signal.categories.has(a.category)) score += 0.5;
  return score + friendSaveBoost(a);
}
/** Every activity in the current filters, best match first. Ones for other ages go last: the archive shows this whole list. */
export function recommendedActivities() {
  const signal = favoritedTopicsAndCategories();
  const interests = interestCategories(S.currentInterestTopics);
  const hasFriendSignal = [...S.followedFavoritesByActivity.keys()].some(id => !S.favoriteIds.has(id));
  const hasSignal = S.currentInterestTopics.length > 0 || signal.topics.size > 0 || signal.categories.size > 0 || hasFriendSignal;
  const sorted = [...pfActivities()];
  // subtracting two missing dates (Infinity) gives NaN, which would break the ordering
  const soonest = (a: any, b: any) => { const x = activityTimestamp(a), y = activityTimestamp(b); return x === y ? 0 : x - y; };
  const age = (a: any, b: any) => Number(ageFits(b)) - Number(ageFits(a));
  if (!hasSignal) sorted.sort((a, b) => age(a, b) || soonest(a, b));
  else sorted.sort((a, b) => age(a, b) || recommendationScore(b, signal, interests) - recommendationScore(a, signal, interests) || soonest(a, b));
  return sorted;
}
/**
 * What a notification may call "for you": a real match (interest, what was saved, or a friend's save), the right age,
 * still open and not saved yet. Search filters don't count: they are what someone is browsing now, not who they are.
 */
export function matchedActivities() {
  const signal = favoritedTopicsAndCategories();
  const interests = interestCategories(S.currentInterestTopics);
  const today = localISODate(new Date());
  const last = (a: any) => a.end_date || (a.schedule_type !== "recurring" ? a.start_date : null);
  return S.activities
    .filter(a => a.id && !S.favoriteIds.has(a.id) && (a.status || "open") === "open" && ageFits(a) && !(last(a) && last(a) < today))
    .map(a => ({ a, score: recommendationScore(a, signal, interests) }))
    .filter(x => x.score > 0).sort((x, y) => y.score - x.score).map(x => x.a);
}
/** What meets between today and Saturday and can still be joined. */
export function weekActivities() {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days: { dow: number; iso: string; at: number }[] = [];
  for (let d = new Date(today); d.getDay() !== 0 || days.length === 0; d.setDate(d.getDate() + 1)) {
    days.push({ dow: d.getDay(), iso: localISODate(d), at: d.getTime() });
    if (d.getDay() === 6) break;
  }
  const hits: { a: any; at: number }[] = [];
  for (const a of pfActivities()) {
    if ((a.status || "open") !== "open") continue;
    const hit = a.schedule_type === "recurring"
      ? days.find(d => (a.recurrence_days || []).includes(d.dow) && (!a.start_date || a.start_date <= d.iso) && (!a.end_date || a.end_date >= d.iso))
      : days.find(d => a.start_date === d.iso);
    if (hit) hits.push({ a, at: hit.at });
  }
  return hits.sort((x, y) => x.at - y.at || String(x.a.start_time || "").localeCompare(String(y.a.start_time || ""))).map(h => h.a);
}
export function newestActivities() {
  return [...pfActivities()].sort((a, b) => {
    if (a.created_at && b.created_at) return +new Date(b.created_at) - +new Date(a.created_at);
    return S.activities.indexOf(b) - S.activities.indexOf(a);
  });
}

// ---------------------------------------------------------------- achievements
// Definitions, levels, points and titles live in achDefs.ts; this part counts, awards and records.
export { ACHIEVEMENTS, ACH_BY_KEY, ACH_KEY_INDEX };

export function resetAchievementState() {
  S.earnedAchievements = new Map(); S.achievementsLoaded = false; S.myPrefs = null;
  S.myEventKinds = new Set(); S.myOpenDays = new Set(); S.socialFactsCache = null;
  S.achCounts = {}; S.myActions = new Map();
}
export async function loadAchievementState() {
  resetAchievementState();
  if (!S.currentUserId || S.isGuest) return;
  const [ach, ev, prefs, acts] = await Promise.all([
    sb.from("user_achievements").select("key, earned_at").eq("user_id", S.currentUserId),
    sb.from("user_events").select("kind, day").eq("user_id", S.currentUserId),
    sb.from("user_preferences").select("*").eq("user_id", S.currentUserId).maybeSingle(),
    sb.from("user_actions").select("kind, ref, at").eq("user_id", S.currentUserId)
  ]);
  // A schema without the table (the page can be newer than the database) simply has no achievements.
  if (ach.error) { console.warn("achievements unavailable:", ach.error.message); return; }
  (ach.data || []).forEach((row: any) => S.earnedAchievements.set(row.key, row.earned_at));
  (ev.data || []).forEach((row: any) => { S.myEventKinds.add(row.kind); if (row.kind === "open") S.myOpenDays.add(row.day); });
  // user_actions is newer than the rest: until its migration is applied, its achievements just don't count yet.
  if (acts.error) console.warn("user_actions unavailable:", acts.error.message);
  (acts.data || []).forEach((row: any) => { actionSet(row.kind).add(row.ref); if (row.kind === "going") S.goingAt.set(row.ref, row.at); });
  S.myPrefs = prefs.data || null;
  S.currentInterestTopics = S.myPrefs?.interest_topics || [];
  S.achievementsLoaded = true;
  notify();
}
/** App opens (once per day) and the first use of search / filter. */
export async function logUserEvent(kind: "open" | "search" | "filter") {
  if (!S.achievementsLoaded || !S.currentUserId) return;
  const day = localISODate(new Date());
  const known = kind === "open" ? S.myOpenDays.has(day) : S.myEventKinds.has(kind);
  S.myEventKinds.add(kind);
  if (kind === "open") {
    S.myOpenDays.add(day);
    const h = new Date().getHours();
    if (h < 4) awardAchievements(["night_owl"]);
    else if (h >= 5 && h < 7) awardAchievements(["early_bird"]);
  }
  if (!known) {
    const { error } = await sb.from("user_events")
      .upsert({ user_id: S.currentUserId, kind, day }, { onConflict: "user_id,kind,day", ignoreDuplicates: true });
    if (error) console.warn(error.message);
  }
  checkAchievements();
}
const actionSet = (kind: string) => { let v = S.myActions.get(kind); if (!v) { v = new Set(); S.myActions.set(kind, v); } return v; };
export const myActionRefs = (kind: string) => S.myActions.get(kind) || new Set<string>();
/** Records a counted action once per (kind, ref): a day the map was opened, an activity shared or gone to. */
export async function logAction(kind: "map" | "share" | "went" | "going" | "buddy", ref: string) {
  if (!S.achievementsLoaded || !S.currentUserId || myActionRefs(kind).has(ref)) return;
  actionSet(kind).add(ref); notify();
  const { error } = await sb.from("user_actions")
    .upsert({ user_id: S.currentUserId, kind, ref }, { onConflict: "user_id,kind,ref", ignoreDuplicates: true });
  if (error) console.warn("action not recorded:", error.message);
  checkAchievements();
  return !error;
}
const isActivity = (a: any) => !!a?.id && !["job", "volunteer"].includes(a.activity_type);
const meetsOnDay = (a: any, iso: string) => a.schedule_type === "recurring"
  ? (a.recurrence_days || []).includes(new Date(iso + "T12:00").getDay()) && (!a.start_date || a.start_date <= iso) && (!a.end_date || a.end_date >= iso)
  : a.start_date === iso;
const inDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return localISODate(d); };
/** Marks friends can see. Guests see the button too: it leads to signing up. */
export const isGoing = (id: string) => myActionRefs("going").has(id);
export function canMarkGoing(a: any) {
  if (!isActivity(a) || (a.status || "open") !== "open" || !(S.isGuest || S.attendanceReady)) return false;
  const last = a.end_date || (a.schedule_type !== "recurring" ? a.start_date : null);
  return !last || last >= localISODate(new Date());
}
/** Takes back a mark ("going", "I was there", "I want a friend"). Returns whether the server agreed. */
export async function unlogAction(kind: "went" | "going" | "buddy", id: string) {
  myActionRefs(kind).delete(id); notify();
  const { error } = await sb.from("user_actions").delete().eq("user_id", S.currentUserId).eq("kind", kind).eq("ref", id);
  if (error) { actionSet(kind).add(id); notify(); toast(L().sfFailed); }
  return !error;
}
export async function toggleGoing(id: string) {
  if (!S.currentUserId) return;
  if (isGoing(id)) { if (await unlogAction("going", id)) { S.goingAt.delete(id); toast(L().goOff); } return; }
  S.goingAt.set(id, new Date().toISOString());
  const ok = await logAction("going", id);
  if (ok) toast(L().goSaved);
  else if (ok === false) { myActionRefs("going").delete(id); S.goingAt.delete(id); notify(); toast(L().sfFailed); } // friends must not be promised what was not saved
}
/** "I was there" on trust: for an activity I saved or marked "going", once it has met since then. Tapping again takes it back. */
export const hasWent = (id: string) => myActionRefs("went").has(id);
export function canMarkWent(a: any) {
  if (!isActivity(a) || !S.currentUserId || S.isGuest) return false;
  if (hasWent(a.id)) return true;
  const marks = [S.goingAt.get(a.id), S.favoritedAt.get(a.id)].filter(Boolean) as string[];
  if (!marks.length) return false;
  const now = new Date(), begun = !a.start_time || now.toTimeString().slice(0, 5) >= String(a.start_time).slice(0, 5);
  const met = (iso: string) => meetsOnDay(a, iso) && (iso !== inDays(0) || begun);
  if (a.schedule_type !== "recurring") return !!a.start_date && (a.start_date < inDays(0) || met(inDays(0)));
  const since = localISODate(new Date(marks.sort()[0]));
  for (let n = 0; n > -90; n--) { const iso = inDays(n); if (iso < since) break; if (met(iso)) return true; }
  return false;
}
export async function toggleWent(id: string) {
  if (!S.currentUserId) return;
  if (hasWent(id)) { await unlogAction("went", id); return; }
  const ok = await logAction("went", id);
  if (ok) toast(L().wentSaved); else if (ok === false) { myActionRefs("went").delete(id); notify(); toast(L().sfFailed); }
}

/** "Name · Silver" for a stored key. */
export function achLabel(key: string, t: Dict = L()) {
  const hit = ACH_KEY_INDEX[key];
  if (!hit) return key;
  const name = t.achievements[hit.def.key][0];
  return hit.tier ? `${name} · ${t.tierNames[hit.tier]}` : name;
}
/** The condition for a stored key (a level's own number), or for an achievement at a level. */
export function achCond(def: AchDef, tier: number, t: Dict = L()) {
  const cond = t.achievements[def.key][1];
  return achCondText(cond, def.levels ? def.levels[Math.max(0, Math.min(2, tier - 1))] : 0);
}
export const myPoints = () => pointsOf(S.earnedAchievements.keys());
/** Opens an achievement in the sheet, popping in the same way as when it was earned. */
export function openAchievement(defKey: string, tier: number, other = false) {
  celebrate({ kind: "achView", title: "", achKey: defKey, tier, other });
}

export function awardAchievements(keys: string[]) {
  if (!S.achievementsLoaded || !S.currentUserId) return;
  const fresh = [...new Set(keys)].filter(k => ACH_KEY_INDEX[k] && !ACH_KEY_INDEX[k].def.retired && !S.earnedAchievements.has(k));
  if (!fresh.length) return;
  const rankBefore = rankOf(myPoints()).index;
  const now = new Date().toISOString();
  fresh.forEach(k => S.earnedAchievements.set(k, now));
  sb.from("user_achievements")
    .upsert(fresh.map(key => ({ user_id: S.currentUserId, key })), { onConflict: "user_id,key", ignoreDuplicates: true })
    .then(({ error }: any) => { if (error) console.warn("achievement not recorded:", error.message); });
  const t = L();
  // The most valuable one gets the sheet; a couple more come as notices, a flood (first sign-in after the update) as one.
  fresh.sort((a, b) => pointsOfKey(b) - pointsOfKey(a));
  const [top, ...rest] = fresh;
  const hit = ACH_KEY_INDEX[top];
  celebrate({ kind: "achievement", title: t.achievementEarned(achLabel(top, t)), body: t.achievements[hit.def.key][2], achKey: top, points: pointsOfKey(top) });
  if (rest.length <= 2) rest.forEach(k => { const h = ACH_KEY_INDEX[k]; showNotice({ title: t.achievementEarned(achLabel(k, t)), body: achCond(h.def, h.tier, t), achKey: k }); });
  else showNotice({ title: t.achMoreEarned(rest.length), achKey: rest[0] });
  const rankAfter = rankOf(myPoints()).index;
  if (rankAfter > rankBefore) celebrate({ kind: "rank", title: t.rankUpTitle(t.ranks[rankAfter][0]), body: t.ranks[rankAfter][1] });
  if (S.achSound) playAchievementSound();
  notify();
}

// Questionnaire topics map to categories by position (the four languages list them in the same order).
export const TOPIC_CATEGORIES = [["sport"], ["art"], ["tech"], ["music"], ["learning", "wellbeing"],
  ["tech", "learning"], ["art", "stage"], ["leadership", "learning"], ["volunteer", "leadership"]];
export function interestCategories(topics: string[]) {
  const out = new Set<string>();
  for (const lang of Object.keys(STRINGS) as Lang[]) {
    STRINGS[lang].topicOptions.forEach((opt: string, i: number) => {
      if (topics.includes(opt)) (TOPIC_CATEGORIES[i] || []).forEach(c => out.add(c));
    });
  }
  return out;
}
export function prefsComplete(p: any) {
  return !!(p && p.age_range && p.grade && p.area && (p.interest_topics || []).length);
}
function occursWithin(a: any, from: Date, days: number) {
  for (let i = 0; i < days; i++) {
    const d = new Date(from); d.setDate(from.getDate() + i);
    const iso = localISODate(d);
    if (a.schedule_type === "recurring") {
      if ((a.recurrence_days || []).includes(d.getDay()) && (!a.start_date || a.start_date <= iso) && (!a.end_date || a.end_date >= iso)) return true;
    } else if (a.start_date === iso) return true;
  }
  return false;
}
function threeInSameWeek(favs: any[]) {
  const sunday = new Date(); sunday.setHours(0, 0, 0, 0); sunday.setDate(sunday.getDate() - sunday.getDay());
  for (let w = 0; w < 8; w++) {
    const from = new Date(sunday); from.setDate(sunday.getDate() + w * 7);
    if (favs.filter(a => occursWithin(a, from, 7)).length >= 3) return true;
  }
  return false;
}
const sameLocalDay = (a: any, b: any) => !!(a && b) && localISODate(new Date(a)) === localISODate(new Date(b));
function savedOnLastDay(a: any) {
  const saved = S.favoritedAt.get(a.id);
  if (!saved) return false;
  const last = a.registration_deadline ? localISODate(new Date(a.registration_deadline)) : (a.schedule_type !== "recurring" ? a.start_date : null);
  return !!last && localISODate(new Date(saved)) === last;
}
async function socialAchievementFacts() {
  if (S.socialFactsCache) return S.socialFactsCache;
  const me = S.currentUserId!;
  const [out, inc, rev, inv] = await Promise.all([
    sb.from("follows").select("followee_id, status").eq("follower_id", me),
    sb.from("follows").select("follower_id").eq("followee_id", me).eq("status", "accepted"),
    sb.from("activity_reviews").select("activity_id").eq("user_id", me),
    sb.rpc("invite_count")
  ]);
  const outgoing = out.data || [];
  const acceptedOut = new Set(outgoing.filter((r: any) => r.status === "accepted").map((r: any) => r.followee_id));
  S.socialFactsCache = {
    following: outgoing.length,
    mutual: (inc.data || []).filter((r: any) => acceptedOut.has(r.follower_id)).length,
    reviews: (rev.data || []).length,
    reviewedIds: new Set((rev.data || []).map((r: any) => r.activity_id)),
    // invite_count() arrives with the level-up migration; before it, nobody has invited anyone.
    invites: inv.error ? 0 : Number(inv.data) || 0
  };
  return S.socialFactsCache;
}
/** Longest run of consecutive days in a set of ISO dates. */
function longestDayRun(days: Set<string>) {
  const ds = [...days].map(d => Math.round(Date.parse(d + "T12:00:00Z") / 864e5)).sort((a, b) => a - b);
  let best = 0, run = 0, prev = NaN;
  ds.forEach(d => { run = d === prev + 1 ? run + 1 : d === prev ? run : 1; prev = d; best = Math.max(best, run); });
  return best;
}
/** Longest run of consecutive weeks (Sunday to Saturday) with at least one of the days. */
function longestWeekRun(days: Set<string>) {
  const weeks = new Set([...days].map(d => Math.floor((Math.round(Date.parse(d + "T12:00:00Z") / 864e5) + 4) / 7)));
  return longestDayRun(new Set([...weeks].map(w => new Date(w * 864e5).toISOString().slice(0, 10))));
}
/** Saved on a Thursday or Friday, for something on that Friday or Saturday. */
function savedForWeekend(a: any) {
  const at = S.favoritedAt.get(a.id);
  if (!at) return false;
  const d = new Date(at); const dow = d.getDay();
  if (dow !== 4 && dow !== 5) return false;
  const fri = new Date(d); fri.setHours(0, 0, 0, 0); fri.setDate(d.getDate() + (5 - dow));
  return occursWithin(a, fri, 2);
}
/** Counts from what is kept on the phone: crews and chats (they are not on the server yet). */
function localSocialFacts(went: Set<string>) {
  try {
    const { myCrews, meId } = require("./crews") as typeof import("./crews");
    const { myChats } = require("./chats") as typeof import("./chats");
    const me = meId();
    const crews = myCrews();
    let messages = 0, planned = 0, wentTogether = false;
    myChats().forEach(c => { messages += c.messages.filter(m => m.from === me).length; });
    crews.forEach(c => {
      messages += c.chat.filter((m: any) => m.from === me).length;
      c.events.forEach(e => {
        planned++;
        messages += e.chat.filter((m: any) => m.type === "text" && m.from === me).length;
        if (e.activityId && went.has(e.activityId) && Object.values(e.rsvp).filter(v => v === "yes").length >= 3) wentTogether = true;
      });
    });
    return { messages, planned, founder: crews.some(c => c.adminId === me), wentTogether };
  } catch (err) { console.warn(err); return { messages: 0, planned: 0, founder: false, wentTogether: false }; }
}
let achCheckTimer: any = 0;
export function checkAchievements() { clearTimeout(achCheckTimer); achCheckTimer = setTimeout(runAchievementCheck, 350); }
export async function runAchievementCheck() {
  if (!S.achievementsLoaded || !S.currentUserId) return;
  const favs = S.activities.filter(a => a.id && S.favoriteIds.has(a.id));
  const went = myActionRefs("went");
  const c: Record<string, number> = {};
  const once: string[] = [];

  c.collector = S.favoriteIds.size;
  c.bargain = favs.filter(a => a.price !== null && a.price !== undefined && a.price !== "" && Number(a.price) === 0).length;
  if (threeInSameWeek(favs)) once.push("three_in_week");

  const perCategory = new Map<string, number>();
  favs.forEach(a => perCategory.set(a.category, (perCategory.get(a.category) || 0) + 1));
  c.curious = perCategory.size;
  c.city_walk = new Set(favs.map(a => (a.neighborhood || a.location_name || "").trim()).filter(Boolean)).size;
  c.map_explorer = myActionRefs("map").size;
  if ([...perCategory.values()].some(n => n >= 3)) once.push("deep_dive");
  const mine = interestCategories(S.currentInterestTopics);
  if (mine.size && favs.some(a => !mine.has(a.category))) once.push("outside_comfort");
  if (S.myEventKinds.has("search") && S.myEventKinds.has("filter")) once.push("know_place");

  c.streak = longestDayRun(S.myOpenDays);
  c.weekly = longestWeekRun(S.myOpenDays);
  if (favs.some(savedForWeekend)) once.push("weekend_plan");

  const local = localSocialFacts(went);
  c.chatter = local.messages;
  c.crew_plan = local.planned;
  if (local.founder) once.push("crew_founder");
  if (local.wentTogether) once.push("went_crew");
  c.sharer = myActionRefs("share").size;
  if (favs.some(a => followedFavoritesFor(a.id).length)) once.push("same_mind");

  c.went = went.size;
  const wentCats = new Set(S.activities.filter(a => went.has(a.id)).map(a => a.category));
  if (wentCats.size >= 3) once.push("went_variety");

  if (S.userProfile?.avatar_url && S.userProfile?.banner_url) once.push("face_to_name");
  if (prefsComplete(S.myPrefs)) once.push("full_picture");
  if (favs.some(savedOnLastDay)) once.push("last_minute");
  if (favs.some(a => sameLocalDay(S.favoritedAt.get(a.id), a.created_at))) once.push("quick");

  try {
    const social = await socialAchievementFacts();
    c.not_alone = social.following;
    c.crew = social.mutual;
    c.reviewer = social.reviews;
    c.inviter = social.invites;
    if ([...social.reviewedIds].some(id => went.has(id))) once.push("went_review");
  } catch (err) { console.warn(err); }

  S.achCounts = c;
  const keys = [...once];
  ACHIEVEMENTS.forEach(d => {
    if (d.levels && !d.retired) d.levels.forEach((n, i) => { if ((c[d.key] || 0) >= n) keys.push(levelKey(d, i + 1)); });
  });
  awardAchievements(keys);
  notify();
}
/** Following someone who shares none of your interests; only the count comes back from the server. */
export async function checkBeyondBubble(otherUserId: string) {
  if (!S.achievementsLoaded || S.earnedAchievements.has("beyond_bubble") || !S.currentInterestTopics.length) return;
  const { data, error } = await sb.rpc("shared_interest_counts", { p_users: [otherUserId] });
  if (error || !data || !(data as any)[0]) return;
  if ((data as any)[0].has_interests && (data as any)[0].shared === 0) awardAchievements(["beyond_bubble"]);
}

// ---------------------------------------------------------------- social (follows)
export async function getRelationship(otherUserId: string) {
  if (!S.currentUserId || otherUserId === S.currentUserId) return null;
  const { data } = await sb.from("follows").select("status").eq("follower_id", S.currentUserId).eq("followee_id", otherUserId).maybeSingle();
  return data ? (data as any).status as string : null;
}
export async function followUser(otherUserId: string, otherIsPrivate: boolean) {
  if (!S.currentUserId) return false;
  const { error } = await sb.from("follows").insert({
    follower_id: S.currentUserId, followee_id: otherUserId, status: otherIsPrivate ? "pending" : "accepted"
  });
  // 23505: the follow row already exists (double tap or a stale list), so the goal is already met
  if (error && error.code !== "23505") { console.error(error); return false; }
  if (!otherIsPrivate) await loadFollowedFavoritesMap();
  S.socialFactsCache = null; checkAchievements(); checkBeyondBubble(otherUserId);
  return true;
}
export async function unfollowOrCancel(otherUserId: string) {
  if (!S.currentUserId) return;
  const { error } = await sb.from("follows").delete().eq("follower_id", S.currentUserId).eq("followee_id", otherUserId);
  if (error) { console.error(error); return; }
  S.socialFactsCache = null; await loadFollowedFavoritesMap();
}
// approveRequest / denyOrRemove change who follows *you*, so they do not reload the friends' saves map.
export async function approveRequest(followerId: string) {
  if (!S.currentUserId) return;
  const { error } = await sb.from("follows").update({ status: "accepted" }).eq("follower_id", followerId).eq("followee_id", S.currentUserId);
  if (error) { console.error(error); return; }
  S.socialFactsCache = null; awardAchievements(["open_door"]); checkAchievements();
}
export async function denyOrRemove(followerId: string) {
  if (!S.currentUserId) return;
  const { error } = await sb.from("follows").delete().eq("follower_id", followerId).eq("followee_id", S.currentUserId);
  if (error) console.error(error);
  S.socialFactsCache = null;
}
/** The one visibility rule (the favorites RLS policy implements the same one). */
export function canViewProfile(targetUser: any, relationship: string | null) {
  if (!targetUser) return false;
  return targetUser.id === S.currentUserId || targetUser.is_private === false || relationship === "accepted";
}
export async function loadFavoritesFor(userId: string) {
  const { data } = await sb.from("favorites").select("activity_id").eq("user_id", userId);
  const ids = new Set((data || []).map((r: any) => r.activity_id));
  return S.activities.filter(a => a.id && ids.has(a.id));
}
// `follows` is readable only by its two participants, so counting for someone
// else from the client undercounts — other people's counts come from the profile_counts() RPC.
export async function loadSocialCounts(userId: string) {
  const [f, g, p] = await Promise.all([
    sb.from("follows").select("id", { count: "exact", head: true }).eq("followee_id", userId).eq("status", "accepted"),
    sb.from("follows").select("id", { count: "exact", head: true }).eq("follower_id", userId).eq("status", "accepted"),
    userId === S.currentUserId
      ? sb.from("follows").select("id", { count: "exact", head: true }).eq("followee_id", userId).eq("status", "pending")
      : Promise.resolve({ count: 0 } as any)
  ]);
  return { followers: f.count || 0, following: g.count || 0, pending: (p as any).count || 0 };
}
/** By username (from its start) or display name (anywhere). PostgREST's reserved characters are dropped. */
export async function searchUsers(query: string) {
  const q = (query || "").replace(/[,()*%"'\\]/g, "").trim();
  if (!q) return [];
  const { data } = await sb.from("users").select("id, username, display_name, avatar_url, is_private")
    .or(`username.ilike.${q}*,display_name.ilike.*${q}*`).neq("id", S.currentUserId!).limit(20);
  const rows: any[] = ((data || []) as any[]).filter(u => !S.blocked.has(u.id));
  if (!rows.length) return rows;
  const { data: rel } = await sb.from("follows").select("followee_id, status")
    .eq("follower_id", S.currentUserId!).in("followee_id", rows.map(r => r.id));
  const relMap = new Map((rel || []).map((r: any) => [r.followee_id, r.status]));
  return rows.map(r => ({ ...r, relationship: relMap.get(r.id) || null }));
}

// ---------------------------------------------------------------- profile / auth
export async function loadAndApplyProfile(userId: string) {
  S.currentUserId = userId;
  let { data, error } = await sb.from("users").select([PROFILE_BASE_COLS, ...PROFILE_NEW_COLS].join(", ")).eq("id", userId).maybeSingle();
  if (error) {
    console.warn("profile select fell back to base columns:", error.message);
    ({ data } = await sb.from("users").select(PROFILE_BASE_COLS).eq("id", userId).maybeSingle());
  }
  S.userProfile = data || null;
  if (S.userProfile) {
    setLanguage(S.userProfile.language || "he");
    S.theme = S.userProfile.theme_pref || "system"; applyTheme(S.theme);
    S.textSize = S.userProfile.text_size || "medium"; applyTextSize(S.textSize);
  }
  notify();
}
export const usernameProblem = (name: string) => {
  if (!/^[A-Za-z0-9_]*$/.test(name)) return L().errUsernameChars;
  if (name.length < 3) return L().errUsernameShort;
  return USERNAME_RE.test(name) ? "" : L().errUsernameChars;
};
export const PASSWORD_MAX = 20;
export const passwordProblem = (pw: string) => {
  if (!PASSWORD_CHARS_RE.test(pw)) return L().errPasswordChars;
  if (pw.length > PASSWORD_MAX) return L().errPasswordLong;
  return PASSWORD_RE.test(pw) ? "" : L().errPasswordRule;
};
/** Taken regardless of case (the hidden e-mail is lower-cased). _ and % are ilike wildcards, so escaped. */
export async function usernameTaken(name: string) {
  const asked = await withTimeout(sb.rpc("username_taken", { p_username: name })) as any;
  if (!asked.error) return !!asked.data;
  if (asked.error.code !== "PGRST202") throw asked.error;
  // a database from before username_taken()
  const pattern = name.replace(/[\\%_]/g, c => "\\" + c);
  const { data, error } = await withTimeout(sb.from("users").select("id").ilike("username", pattern).limit(1)) as any;
  if (error) throw error;
  return (data || []).length > 0;
}

function clearAccountState() {
  S.currentUserId = null; S.favoriteIds = new Set(); S.favoritedAt = new Map();
  S.followedFavoritesByActivity = new Map(); S.currentInterestTopics = [];
  S.friendMarks = new Map(); S.attendanceReady = false; S.goingAt = new Map(); S.blocked = new Map(); S.safety = null; marksAt = 0;
  resetAchievementState();
}

/** After login/signup: load the account, then the questionnaire (once) or Home. */
export async function proceedAfterAuth(userId: string, greetingName: string | null, via: "login" | "signup" | "restore" = "restore") {
  S.isGuest = false; S.greetingName = greetingName;
  await loadAndApplyProfile(userId);
  await loadFavorites();
  await loadFollowedFavoritesMap();
  await loadAchievementState();
  // Read the last visit before today's open is recorded: the account's open days, or this device's.
  const today = localISODate(new Date());
  const again = S.myOpenDays.has(today) || store.getItem("mb_last_open") === today; // opened today already: no "we missed you"
  const last = lastVisitDay([...S.myOpenDays]);
  logUserEvent("open");
  const { data: prefs } = await sb.from("user_preferences").select("user_id, interest_topics").eq("user_id", userId).maybeSingle();
  S.currentInterestTopics = (prefs as any)?.interest_topics || [];
  if (prefs) { goRoot("home"); if (via === "login" || !again) maybeWelcomeBack(last, via === "login"); }
  else { S.quizUserId = userId; goRoot("quiz"); }
}

// ---------------------------------------------------------------- welcome back (2026-12-11)
const AWAY_DAYS = 3;
/** The latest day before today the app was opened: from the account's open days, else this device's own note. */
function lastVisitDay(days: string[]) {
  const today = localISODate(new Date());
  const before = days.filter(d => d < today).sort();
  const device = store.getItem("mb_last_open");
  store.setItem("mb_last_open", today);
  const fromDevice = device && device < today ? device : null;
  const fromAccount = before.length ? before[before.length - 1] : null;
  return [fromAccount, fromDevice].filter(Boolean).sort().pop() || null;
}
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
/** "Hey, we missed you": after logging in, or when the app comes back after 3 or more days away. */
function maybeWelcomeBack(last: string | null, loggedIn: boolean) {
  const away = last ? daysBetween(last, localISODate(new Date())) : 0;
  if (!loggedIn && away < AWAY_DAYS) return;
  const t = L();
  const fresh = last ? S.activities.filter(a => a.created_at && localISODate(new Date(a.created_at)) > last).length : 0;
  const lines = [away >= AWAY_DAYS ? t.missedAway(away) : t.missedLogin, fresh ? t.missedNew(fresh) : t.missedNone];
  // First in line, ahead of any achievement this same open brings.
  S.celebrations.unshift({ kind: "welcomeBack", title: t.missedTitle, body: lines.join(" "), fresh });
  notify();
}
/** What Supabase Auth refused for a reason that is not the name or the password. */
function authRefusal(err: any): string | null {
  if (isNetworkFailure(err)) return L().errServerDown;
  if (err?.code === "captcha_failed" || /captcha/i.test(err?.message || "")) return L().errBotCheck;
  return err?.status === 429 ? L().errTooMany : null;
}
/** Sign up. Resolves to {field?, error?}. Caller shows messages. `captchaToken`: from the bot check, when it is on. */
export async function signUp(username: string, password: string, captchaToken?: string): Promise<{ ok: boolean; field?: "username" | "password"; msg?: string }> {
  try {
    if (await usernameTaken(username)) return { ok: false, field: "username", msg: L().errUsernameTaken };
    const { data, error } = await withTimeout(sb.auth.signUp({
      email: usernameToEmail(username), password, options: { data: { username, full_name: username }, captchaToken }
    })) as any;
    if (error && /already registered|already exists/i.test(error.message || "")) return { ok: false, field: "username", msg: L().errUsernameTaken };
    if (error) throw error;
    if (!data.session) return { ok: false, msg: L().errSignupNeedsVerification };
    store.removeItem("mb_guest");
    await claimInviter(username);
    await proceedAfterAuth(data.user.id, username, "signup");
    return { ok: true };
  } catch (err) {
    console.error(err);
    return { ok: false, msg: authRefusal(err) || L().errSignupFailed };
  }
}
/** The stored address behind a username, typed in any case. */
async function loginAddress(username: string): Promise<string | null> {
  const asked = await withTimeout(sb.rpc("login_address", { p_username: username })) as any;
  if (!asked.error) return asked.data || null;
  if (asked.error.code !== "PGRST202") throw asked.error;
  // a database from before login_address()
  const { data, error } = await withTimeout(sb.from("users").select("email").eq("username", username).maybeSingle()) as any;
  if (error) throw error;
  return data?.email || null;
}
/** Log in. Looks up the stored e-mail by username rather than re-deriving it (deliberate: see HANDOFF). */
export async function logIn(username: string, password: string, captchaToken?: string): Promise<{ ok: boolean; field?: "username"; msg?: string }> {
  try {
    const email = await loginAddress(username);
    if (!email) return { ok: false, field: "username", msg: L().errLoginFailed };
    const { data, error } = await withTimeout(sb.auth.signInWithPassword({ email, password, options: { captchaToken } })) as any;
    if (error) throw error;
    store.removeItem("mb_guest");
    claimInviter(username); // a new account whose credit did not get through; the database refuses older ones
    await proceedAfterAuth(data.user.id, data.user?.user_metadata?.username || username, "login");
    return { ok: true };
  } catch (err) {
    console.error(err);
    return { ok: false, msg: authRefusal(err) || L().errLoginFailed };
  }
}
export function enterAsGuest() {
  store.setItem("mb_guest", "1");
  S.isGuest = true; S.userProfile = null; S.greetingName = null;
  clearAccountState(); loadGuestSettings(); goRoot("home");
}
/** What has to happen while the session still works (this phone stops getting the account's pushes, unsent messages go out), and after. */
export const signOutHooks = { before: [] as (() => Promise<any>)[], after: [] as (() => void)[] };
export async function doSignOut() {
  if (S.currentUserId) await Promise.race([Promise.allSettled(signOutHooks.before.map(f => f())), new Promise(r => setTimeout(r, 3000))]);
  signOutHooks.after.forEach(f => f());
  store.removeItem("mb_guest");
  S.isGuest = false; S.userProfile = null; S.greetingName = null;
  clearAccountState(); S.detailId = null;
  const { data: { session } } = await sb.auth.getSession();
  if (session) await sb.auth.signOut();
  goRoot("welcome");
}

/** Start-up, once. Activities load first and are not awaited (the catalog needs no session). */
export async function boot() {
  await hydrateStorage();
  hydrateFromStorage();
  applyDocLang(); applyTheme(S.theme); applyTextSize(S.textSize);
  loadActivities();
  initLocation();
  try {
    if (S.isGuest) { S.booted = true; loadGuestSettings(); goRoot("home"); const again = store.getItem("mb_last_open") === localISODate(new Date()); const last = lastVisitDay([]); if (!again) maybeWelcomeBack(last, false); return; }
    const { data: { session } } = await withTimeout(sb.auth.getSession());
    if (session) {
      const name = session.user?.user_metadata?.username || session.user?.email || null;
      // A returning user holds a session even while the backend is down; bound this too.
      await withTimeout(proceedAfterAuth(session.user.id, name), NET_TIMEOUT_MS + 4000);
    } else goRoot("welcome");
  } catch (err) {
    console.error(err);
    goRoot("welcome");
    if (isNetworkFailure(err)) toast(L().errServerDown);
  } finally {
    S.booted = true; notify();
    rememberInvite();
    openSharedLink();
  }
}

/** Every link shared from the app names who shared it (?invite= on the plain invitation, &by= on an activity or a crew).
 *  Whoever opens it with no account is remembered with it until this device signs up, and then the sharer is credited, once. */
export const inviteLink = (username: string) => SHARE_BASE_URL + "?invite=" + encodeURIComponent(username);
export const withSharer = (url: string) => { const u = !S.isGuest && S.currentUserId ? S.userProfile?.username : null; return u ? url + (url.includes("?") ? "&" : "?") + "by=" + encodeURIComponent(u) : url; };
const SHARE_BASE_URL = "https://eitanosh2.github.io/ma-byam_1.0/";
export function rememberInviteFrom(url?: string | null) {
  if (!url || S.currentUserId) return;
  const m = /[?&](invite|by)=([^&#]+)/.exec(url); if (!m) return;
  let u = ""; try { u = decodeURIComponent(m[2]); } catch { return; }
  if (!USERNAME_RE.test(u)) return;
  store.setItem("mb_invite", u);
  store.setItem("mb_invite_via", m[1] === "invite" ? "app" : /[?&]crew=/.test(url) ? "crew" : "activity");
}
async function rememberInvite() {
  try { rememberInviteFrom(Platform.OS === "web" ? (typeof window !== "undefined" ? window.location.href : null) : await Linking.getInitialURL()); } catch { /* no invite */ }
}
async function claimInviter(myUsername: string) {
  const u = store.getItem("mb_invite"), via = store.getItem("mb_invite_via") || "app";
  if (!u) return;
  if (u.toLowerCase() !== myUsername.toLowerCase()) {
    let { error } = await sb.rpc("claim_inviter", { p_username: u, p_via: via });
    if (error?.code === "PGRST202") ({ error } = await sb.rpc("claim_inviter", { p_username: u })); // a database from before p_via
    if (error) { console.warn("invite not credited:", error.message); if (!error.code) return; } // the network, not a refusal: kept for the next sign-in
  }
  store.removeItem("mb_invite"); store.removeItem("mb_invite_via");
}

/** A shared link (?a=<activity id>) opens that activity once the app is up. A visitor with no account is let in as a guest first. */
async function openSharedLink() {
  try {
    let id: string | null = null;
    if (Platform.OS === "web") id = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("a") : null;
    else { const u = await Linking.getInitialURL(); const m = u && /[?&]a=([^&#]+)/.exec(u); id = m ? decodeURIComponent(m[1]) : null; }
    if (!id) return;
    if (S.screen === "welcome" || S.screen === "auth") enterAsGuest();
    for (let i = 0; i < 40 && !activityById(id); i++) await new Promise(r => setTimeout(r, 250));
    if (activityById(id)) openDetail(id);
  } catch { /* a bad link just opens the app */ }
}

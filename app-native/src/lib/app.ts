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
import {
  cleanActivity, hasCoords, placeOf, detailKind, activityTimestamp, haversineKm, localISODate,
  PASSWORD_RE, PASSWORD_CHARS_RE, USERNAME_RE, usernameToEmail
} from "./format";

export type Screen =
  | "welcome" | "auth" | "quiz" | "home" | "archive" | "favorites" | "social" | "profile"
  | "settings" | "otherProfile" | "followList" | "map" | "crew" | "chat";

export type Notice = { title: string; body?: string; achKey?: string; ms?: number };

const ACTIVITY_COLS = [
  "id", "item_kind", "schedule_type", "category", "topics", "title",
  "short_description", "description", "organization_name", "location_name",
  "neighborhood", "start_date", "end_date", "start_time", "end_time",
  "recurrence_freq", "recurrence_days", "sessions_count", "age_min", "age_max",
  "is_accessible", "price", "price_period", "registration_required",
  "registration_url", "registration_deadline", "capacity", "spots_left", "participants_count",
  "source_url", "source_name", "status", "image_url", "created_at", "lat", "lng",
  "activity_type", "subtype", "contact_name", "contact_note", "requirements", "employment_type",
  "hourly_wage", "pay_note", "youth_role", "school_year", "group_friendly"
].join(",");
const ACTIVITIES_CACHE_KEY = "mb_activities_v1";
const PROFILE_BASE_COLS = "username, avatar_url, theme_pref, text_size, language, is_private";
// Add new optional users columns here: a missing column degrades to "not set".
const PROFILE_NEW_COLS = ["banner_url", "display_name"];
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
  params: {} as any,            // per-screen params: archive {mode,q}, otherProfile {userId}, followList {kind,userId}, profile {mode}
  detailId: null as string | null,   // activity detail is an overlay over any screen
  filterSheetOpen: false,
  filtersOpen: false,
  mapSheetId: null as string | null, // full-screen map of one activity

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
  currentInterestTopics: [] as string[],
  myPrefs: null as any,
  earnedAchievements: new Map<string, string>(),
  achievementsLoaded: false,
  myEventKinds: new Set<string>(),
  myOpenDays: new Set<string>(),
  socialFactsCache: null as null | { followingAny: boolean; mutual: number },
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
  S.activities = readActivitiesCache();
  S.activitiesStatus = S.activities.length ? "ready" : "loading";
}
export function go(screen: Screen, params: any = {}, opts: { replace?: boolean } = {}) {
  if (!opts.replace && S.booted) S.stack.push({ screen: S.screen, params: S.params });
  S.screen = screen; S.params = params;
  notify();
}
export function back(fallback: Screen = "home") {
  const prev = S.stack.pop();
  S.screen = prev ? prev.screen : fallback;
  S.params = prev ? prev.params : {};
  notify();
}
/** Bottom-nav / root jump: clears the back stack. */
export function goRoot(screen: Screen, params: any = {}) {
  S.stack = []; S.screen = screen; S.params = params; S.detailId = null;
  notify();
}
export function openDetail(id: string) { S.detailId = id; notify(); }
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
export function passesPF(a: any) {
  const pf = S.pf;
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
export async function loadFollowedFavoritesMap() {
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
    if (!wasFav) checkAchievements();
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
function recommendationScore(a: any, signal: ReturnType<typeof favoritedTopicsAndCategories>) {
  let score = 0;
  (a.topics || []).forEach((t: string) => {
    if (S.currentInterestTopics.includes(t)) score += 2;
    if (signal.topics.has(t)) score += 1;
  });
  if (signal.categories.has(a.category)) score += 0.5;
  return score + friendSaveBoost(a);
}
export function recommendedActivities() {
  const signal = favoritedTopicsAndCategories();
  const hasFriendSignal = [...S.followedFavoritesByActivity.keys()].some(id => !S.favoriteIds.has(id));
  const hasSignal = S.currentInterestTopics.length > 0 || signal.topics.size > 0 || signal.categories.size > 0 || hasFriendSignal;
  const sorted = [...pfActivities()];
  if (!hasSignal) sorted.sort((a, b) => activityTimestamp(a) - activityTimestamp(b));
  else sorted.sort((a, b) => recommendationScore(b, signal) - recommendationScore(a, signal) || activityTimestamp(a) - activityTimestamp(b));
  return sorted;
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
export const ACHIEVEMENTS = [
  { key: "first_save", icon: "heart", ink: "--accent" },
  { key: "face_to_name", icon: "camera", ink: "--forest" },
  { key: "full_picture", icon: "clipboard", ink: "--forest" },
  { key: "changed", icon: "repeat", ink: "--forest" },
  { key: "curious", icon: "compass", ink: "--accent" },
  { key: "outside_comfort", icon: "exit", ink: "--accent" },
  { key: "deep_dive", icon: "layers", ink: "--accent" },
  { key: "city_walk", icon: "pin", ink: "--accent" },
  { key: "quick", icon: "bolt", ink: "--gold" },
  { key: "last_minute", icon: "hourglass", ink: "--gold" },
  { key: "three_in_week", icon: "calendar", ink: "--gold" },
  { key: "organized", icon: "sort", ink: "--cat-volunteer" },
  { key: "bargain", icon: "tag", ink: "--cat-music" },
  { key: "know_place", icon: "search", ink: "--cat-volunteer" },
  { key: "daily", icon: "sun", ink: "--cat-volunteer" },
  { key: "not_alone", icon: "userPlus", ink: "--cat-stage" },
  { key: "open_door", icon: "door", ink: "--cat-stage" },
  { key: "crew", icon: "users", ink: "--cat-stage" },
  { key: "widen_circle", icon: "orbit", ink: "--cat-stage" },
  { key: "same_mind", icon: "hearts", ink: "--cat-stage" },
  { key: "beyond_bubble", icon: "globe", ink: "--cat-stage" }
];
export const ACH_BY_KEY: Record<string, (typeof ACHIEVEMENTS)[number]> = Object.fromEntries(ACHIEVEMENTS.map(a => [a.key, a]));

export function resetAchievementState() {
  S.earnedAchievements = new Map(); S.achievementsLoaded = false; S.myPrefs = null;
  S.myEventKinds = new Set(); S.myOpenDays = new Set(); S.socialFactsCache = null;
}
export async function loadAchievementState() {
  resetAchievementState();
  if (!S.currentUserId || S.isGuest) return;
  const [ach, ev, prefs] = await Promise.all([
    sb.from("user_achievements").select("key, earned_at").eq("user_id", S.currentUserId),
    sb.from("user_events").select("kind, day").eq("user_id", S.currentUserId),
    sb.from("user_preferences").select("*").eq("user_id", S.currentUserId).maybeSingle()
  ]);
  // A schema without the table (the page can be newer than the database) simply has no achievements.
  if (ach.error) { console.warn("achievements unavailable:", ach.error.message); return; }
  (ach.data || []).forEach((row: any) => S.earnedAchievements.set(row.key, row.earned_at));
  (ev.data || []).forEach((row: any) => { S.myEventKinds.add(row.kind); if (row.kind === "open") S.myOpenDays.add(row.day); });
  S.myPrefs = prefs.data || null;
  S.achievementsLoaded = true;
  notify();
}
/** App opens (once per day) and the first use of search / filter. */
export async function logUserEvent(kind: "open" | "search" | "filter") {
  if (!S.achievementsLoaded || !S.currentUserId) return;
  const day = localISODate(new Date());
  const known = kind === "open" ? S.myOpenDays.has(day) : S.myEventKinds.has(kind);
  S.myEventKinds.add(kind);
  if (kind === "open") S.myOpenDays.add(day);
  if (!known) {
    const { error } = await sb.from("user_events")
      .upsert({ user_id: S.currentUserId, kind, day }, { onConflict: "user_id,kind,day", ignoreDuplicates: true });
    if (error) console.warn(error.message);
  }
  checkAchievements();
}
export function awardAchievements(keys: string[]) {
  if (!S.achievementsLoaded || !S.currentUserId) return;
  const fresh = keys.filter(k => ACH_BY_KEY[k] && !S.earnedAchievements.has(k));
  if (!fresh.length) return;
  const now = new Date().toISOString();
  fresh.forEach(k => S.earnedAchievements.set(k, now));
  sb.from("user_achievements")
    .upsert(fresh.map(key => ({ user_id: S.currentUserId, key })), { onConflict: "user_id,key", ignoreDuplicates: true })
    .then(({ error }: any) => { if (error) console.warn("achievement not recorded:", error.message); });
  const t = L();
  fresh.forEach(k => { const [name, desc] = t.achievements[k]; showNotice({ title: t.achievementEarned(name), body: desc, achKey: k }); });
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
  return !!(p && p.first_name && p.last_name && p.age_range && p.grade && p.area && (p.interest_topics || []).length);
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
  const [out, inc] = await Promise.all([
    sb.from("follows").select("followee_id, status").eq("follower_id", S.currentUserId!),
    sb.from("follows").select("follower_id").eq("followee_id", S.currentUserId!).eq("status", "accepted")
  ]);
  const outgoing = out.data || [];
  const acceptedOut = new Set(outgoing.filter((r: any) => r.status === "accepted").map((r: any) => r.followee_id));
  S.socialFactsCache = {
    followingAny: outgoing.length > 0,
    mutual: (inc.data || []).filter((r: any) => acceptedOut.has(r.follower_id)).length
  };
  return S.socialFactsCache;
}
let achCheckTimer: any = 0;
export function checkAchievements() { clearTimeout(achCheckTimer); achCheckTimer = setTimeout(runAchievementCheck, 350); }
export async function runAchievementCheck() {
  if (!S.achievementsLoaded || !S.currentUserId) return;
  const favs = S.activities.filter(a => a.id && S.favoriteIds.has(a.id));
  const earned: string[] = [];
  if (S.favoriteIds.size >= 1) earned.push("first_save");
  if (S.userProfile?.avatar_url && S.userProfile?.banner_url) earned.push("face_to_name");
  if (prefsComplete(S.myPrefs)) earned.push("full_picture");
  const perCategory = new Map<string, number>();
  favs.forEach(a => perCategory.set(a.category, (perCategory.get(a.category) || 0) + 1));
  if (perCategory.size >= 3) earned.push("curious");
  if ([...perCategory.values()].some(n => n >= 3)) earned.push("deep_dive");
  const mine = interestCategories(S.currentInterestTopics);
  if (mine.size && favs.some(a => !mine.has(a.category))) earned.push("outside_comfort");
  const places = new Set(favs.map(a => (a.neighborhood || a.location_name || "").trim()).filter(Boolean));
  if (places.size >= 3) earned.push("city_walk");
  if (favs.some(a => sameLocalDay(S.favoritedAt.get(a.id), a.created_at))) earned.push("quick");
  if (favs.some(savedOnLastDay)) earned.push("last_minute");
  if (threeInSameWeek(favs)) earned.push("three_in_week");
  if (favs.filter(a => Number(a.price) === 0).length >= 3) earned.push("bargain");
  if (S.myEventKinds.has("search") && S.myEventKinds.has("filter")) earned.push("know_place");
  if (S.myOpenDays.size >= 5) earned.push("daily");
  if (favs.some(a => followedFavoritesFor(a.id).length)) earned.push("same_mind");
  try {
    const social = await socialAchievementFacts();
    if (social.followingAny) earned.push("not_alone");
    if (social.mutual >= 5) earned.push("crew");
  } catch (err) { console.warn(err); }
  awardAchievements(earned);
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
  const rows: any[] = data || [];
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
export const passwordProblem = (pw: string) => {
  if (!PASSWORD_CHARS_RE.test(pw)) return L().errPasswordChars;
  return PASSWORD_RE.test(pw) ? "" : L().errPasswordRule;
};
/** Taken regardless of case (the hidden e-mail is lower-cased). _ and % are ilike wildcards, so escaped. */
export async function usernameTaken(name: string) {
  const pattern = name.replace(/[\\%_]/g, c => "\\" + c);
  const { data, error } = await withTimeout(sb.from("users").select("id").ilike("username", pattern).limit(1)) as any;
  if (error) throw error;
  return (data || []).length > 0;
}

function clearAccountState() {
  S.currentUserId = null; S.favoriteIds = new Set(); S.favoritedAt = new Map();
  S.followedFavoritesByActivity = new Map(); S.currentInterestTopics = [];
  resetAchievementState();
}

/** After login/signup: load the account, then the questionnaire (once) or Home. */
export async function proceedAfterAuth(userId: string, greetingName: string | null) {
  S.isGuest = false; S.greetingName = greetingName;
  await loadAndApplyProfile(userId);
  await loadFavorites();
  await loadFollowedFavoritesMap();
  await loadAchievementState();
  logUserEvent("open");
  const { data: prefs } = await sb.from("user_preferences").select("user_id, interest_topics").eq("user_id", userId).maybeSingle();
  S.currentInterestTopics = (prefs as any)?.interest_topics || [];
  if (prefs) goRoot("home");
  else { S.quizUserId = userId; goRoot("quiz"); }
}
/** Sign up. Resolves to {field?, error?}. Caller shows messages. */
export async function signUp(username: string, password: string): Promise<{ ok: boolean; field?: "username" | "password"; msg?: string }> {
  try {
    if (await usernameTaken(username)) return { ok: false, field: "username", msg: L().errUsernameTaken };
    const { data, error } = await withTimeout(sb.auth.signUp({
      email: usernameToEmail(username), password, options: { data: { username, full_name: username } }
    })) as any;
    if (error && /already registered|already exists/i.test(error.message || "")) return { ok: false, field: "username", msg: L().errUsernameTaken };
    if (error) throw error;
    if (!data.session) return { ok: false, msg: L().errSignupNeedsVerification };
    store.removeItem("mb_guest");
    await proceedAfterAuth(data.user.id, username);
    return { ok: true };
  } catch (err) {
    console.error(err);
    return { ok: false, msg: isNetworkFailure(err) ? L().errServerDown : L().errSignupFailed };
  }
}
/** Log in. Looks up the stored e-mail by username rather than re-deriving it (deliberate: see HANDOFF). */
export async function logIn(username: string, password: string): Promise<{ ok: boolean; field?: "username"; msg?: string }> {
  try {
    const { data: existing, error: lookupError } = await withTimeout(sb.from("users").select("email").eq("username", username).maybeSingle()) as any;
    if (lookupError) throw lookupError;
    if (!existing) return { ok: false, field: "username", msg: L().errLoginFailed };
    const { data, error } = await withTimeout(sb.auth.signInWithPassword({ email: existing.email, password })) as any;
    if (error) throw error;
    store.removeItem("mb_guest");
    await proceedAfterAuth(data.user.id, data.user?.user_metadata?.username || username);
    return { ok: true };
  } catch (err) {
    console.error(err);
    return { ok: false, msg: isNetworkFailure(err) ? L().errServerDown : L().errLoginFailed };
  }
}
export function enterAsGuest() {
  store.setItem("mb_guest", "1");
  S.isGuest = true; S.userProfile = null; S.greetingName = null;
  clearAccountState(); loadGuestSettings(); goRoot("home");
}
export async function doSignOut() {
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
    if (S.isGuest) { S.booted = true; loadGuestSettings(); goRoot("home"); return; }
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
    openSharedLink();
  }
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

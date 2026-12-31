// What is used, for the dashboard: which filters are chosen, which pages are opened and for how long, and invitations sent.
// The same rules as button presses (track.ts): signed-in accounts only, sent in batches, and a failed write is dropped.
// The help sheet is never recorded.
import { AppState } from "react-native";
import { S } from "./app";
import { sb } from "./supabase";
import { currentScreen } from "./track";

type Usage = { user_id: string; kind: "filter" | "view" | "invite"; name: string; value: string | null; seconds: number | null; at: string };
const queue: Usage[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let missing = false; // the database is older than the app

export function trackUsage(kind: Usage["kind"], name: string, value: string | null = null, seconds: number | null = null) {
  if (!S.currentUserId || S.isGuest || missing || !name) return;
  queue.push({ user_id: S.currentUserId, kind, name: name.slice(0, 40), value: value ? value.slice(0, 80) : null, seconds, at: new Date().toISOString() });
  if (queue.length >= 20) void flush();
  else if (!timer) timer = setTimeout(() => void flush(), 8000);
}
async function flush() {
  if (timer) { clearTimeout(timer); timer = null; }
  const batch = queue.splice(0, queue.length);
  if (!batch.length) return;
  try {
    const { error } = await sb.from("usage_events").insert(batch);
    if (error?.code === "PGRST205" || error?.code === "42P01") missing = true;
    if (error) console.warn("usage_events:", error.message);
  } catch (e: any) { console.warn("usage_events:", e?.message || e); }
}

// ---- pages ----
let page: { key: string; name: string; value: string | null; user: string | null; since: number } | null = null;
const MIN_MS = 1000, MAX_S = 1800; // passing through is not a visit; a page left open is not reading
function closePage() {
  if (page && page.user && page.user === S.currentUserId) {
    const ms = Date.now() - page.since;
    if (ms >= MIN_MS) trackUsage("view", page.name, page.value, Math.min(MAX_S, Math.round(ms / 1000)));
  }
  page = null;
}

// ---- filters: whatever is chosen now and was not a moment ago ----
let chosen = new Set<string>();
function filtersNow() {
  const pf = S.pf, now = new Set<string>();
  pf.cats.forEach(c => now.add("category|" + c));
  pf.kinds.forEach(k => now.add("type|" + k));
  pf.places.forEach(p => now.add("place|" + p));
  pf.days.forEach(d => now.add("day|" + d));
  if (pf.free) now.add("price|free"); else if (pf.priceMax != null) now.add("price|up_to_" + pf.priceMax);
  if (pf.radius != null) now.add("near_me|" + pf.radius);
  return now;
}

/** Called after every render. */
export function watchUsage() {
  const now = filtersNow();
  now.forEach(k => { if (!chosen.has(k)) { const i = k.indexOf("|"); trackUsage("filter", k.slice(0, i), k.slice(i + 1)); } });
  chosen = now;
  if (!S.booted || AppState.currentState === "background") return;
  const name = currentScreen(), value = name === "archive" ? String(S.params?.mode || "all") : null, key = name + "|" + (value || "") + "|" + (S.currentUserId || "");
  if (page?.key === key) return;
  closePage();
  page = { key, name, value, user: S.isGuest ? null : S.currentUserId, since: Date.now() };
}
AppState.addEventListener("change", s => { if (s === "active") watchUsage(); else { closePage(); void flush(); } });

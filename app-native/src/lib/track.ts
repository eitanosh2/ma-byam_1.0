// Button-press tracking (2026-12-13, owner's request: every button press shows on the admin dashboard).
// components/ui/pressable.tsx calls trackPress() on every press. Presses are queued and written to
// public.button_presses in batches. Guests are never recorded, like the rest of guest mode, and a failed
// write is dropped rather than retried, so a paused project never piles presses up on the device.
import { AppState } from "react-native";
import { S } from "./app";
import { sb } from "./supabase";

type Press = { user_id: string; label: string; source: string; screen: string; button: string; pressed_at: string };

const FLUSH_MS = 8000;
const FLUSH_AT = 20;
const queue: Press[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

/** The screen the press happened on. Sheets and the activity detail open over any screen, so they come first. */
export function currentScreen(): string {
  if (S.sendActivityId) return "send";
  if (S.mapSheetId) return "activity_map";
  if (S.filtersOpen) return "filters";
  if (S.filterSheetOpen) return "search";
  if (S.detailId) return "activity";
  return String(S.screen || "");
}
const snake = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();

/** The action part of a button's name. A button with no action name falls back to its file's name. */
export function actionName(trackAs: string | undefined, source: string) {
  return snake(trackAs || source || "button");
}
/** The button's name: <screen>_<action>, e.g. welcome_login. */
export function buttonName(trackAs: string | undefined, source: string) {
  return snake(currentScreen()) + "_" + actionName(trackAs, source);
}
// On web, tools/screen-map.mjs reads the current screen from here to name the buttons in its screenshots
// (a button's own data-track-as attribute holds only the action, since the screen changes without a re-render).
if (typeof window !== "undefined") (window as any).__mbScreen = () => snake(currentScreen());

export function trackPress(label: string, source: string, trackAs?: string) {
  if (!S.currentUserId) return;
  queue.push({
    user_id: S.currentUserId,
    label: label.slice(0, 80),
    source: source.slice(0, 60),
    screen: currentScreen().slice(0, 40),
    button: buttonName(trackAs, source).slice(0, 80),
    pressed_at: new Date().toISOString(),
  });
  if (queue.length >= FLUSH_AT) void flushPresses();
  else if (!timer) timer = setTimeout(() => void flushPresses(), FLUSH_MS);
}

export async function flushPresses() {
  if (timer) { clearTimeout(timer); timer = null; }
  if (!queue.length) return;
  const batch = queue.splice(0, queue.length);
  try {
    const { error } = await sb.from("button_presses").insert(batch);
    if (error) console.warn("button_presses:", error.message);
  } catch (e: any) {
    console.warn("button_presses:", e?.message || e);
  }
}

// Activity events (2026-12-14): per-activity counts for the admin dashboard — opened, saved, shared to an
// outside app, sent to a chat, sent to a crew, sign-up button pressed. Only the action is recorded, never
// who an activity was sent to. Same rules as presses: signed-in accounts only, batched, a failed write dropped.
export type ActivityEventKind = "open" | "favorite" | "share_external" | "send_chat" | "send_crew" | "register";
type ActivityEvent = { user_id: string; activity_id: string; kind: ActivityEventKind; at: string };
const events: ActivityEvent[] = [];
let eventTimer: ReturnType<typeof setTimeout> | null = null;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function trackActivity(kind: ActivityEventKind, activityId: string | null | undefined) {
  if (!S.currentUserId || !activityId || !UUID_RE.test(activityId)) return;
  events.push({ user_id: S.currentUserId, activity_id: activityId, kind, at: new Date().toISOString() });
  if (events.length >= FLUSH_AT) void flushActivityEvents();
  else if (!eventTimer) eventTimer = setTimeout(() => void flushActivityEvents(), FLUSH_MS);
}

export async function flushActivityEvents() {
  if (eventTimer) { clearTimeout(eventTimer); eventTimer = null; }
  if (!events.length) return;
  const batch = events.splice(0, events.length);
  try {
    const { error } = await sb.from("activity_events").insert(batch);
    if (error) console.warn("activity_events:", error.message);
  } catch (e: any) {
    console.warn("activity_events:", e?.message || e);
  }
}

// Leaving the app (or hiding the tab on web) sends what is queued.
AppState.addEventListener("change", state => { if (state !== "active") { void flushPresses(); void flushActivityEvents(); } });

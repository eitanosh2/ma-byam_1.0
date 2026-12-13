// Button-press tracking (2026-12-13, owner's request: every button press shows on the admin dashboard).
// components/ui/pressable.tsx calls trackPress() on every press. Presses are queued and written to
// public.button_presses in batches. Guests are never recorded, like the rest of guest mode, and a failed
// write is dropped rather than retried, so a paused project never piles presses up on the device.
import { AppState } from "react-native";
import { S } from "./app";
import { sb } from "./supabase";

type Press = { user_id: string; label: string; source: string; screen: string; pressed_at: string };

const FLUSH_MS = 8000;
const FLUSH_AT = 20;
const queue: Press[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

/** The screen the press happened on: the activity detail is an overlay over any screen. */
function currentScreen(): string {
  if (S.detailId) return "detail";
  return String(S.screen || "");
}

export function trackPress(label: string, source: string) {
  if (!S.currentUserId) return;
  queue.push({
    user_id: S.currentUserId,
    label: label.slice(0, 80),
    source: source.slice(0, 60),
    screen: currentScreen().slice(0, 40),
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

// Leaving the app (or hiding the tab on web) sends what is queued.
AppState.addEventListener("change", state => { if (state !== "active") void flushPresses(); });

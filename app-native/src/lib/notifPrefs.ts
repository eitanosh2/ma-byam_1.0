// What each person lets the app disturb them with. Kept on the device and in notification_prefs, where the server reads it before a push.
import { S, notify } from "./app";
import { sb } from "./supabase";
import { store } from "./storage";
import type { NGroup } from "./notifTexts";

/** off: groups switched off. muted: crews and chats. quiet: 22:00–7:00. previews: message text and meeting places outside the app. */
export type NotifPrefs = { off: NGroup[]; muted: string[]; quiet: boolean; shabbat: boolean; previews: boolean };
const DEFAULTS: NotifPrefs = { off: [], muted: [], quiet: true, shabbat: false, previews: false };
let prefs: NotifPrefs = DEFAULTS;
let loadedFor: string | null = null;
const key = () => "mb_notif_prefs_" + S.currentUserId;

export function notifPrefs(): NotifPrefs {
  if (loadedFor !== S.currentUserId) {
    loadedFor = S.currentUserId;
    try { prefs = { ...DEFAULTS, ...JSON.parse(store.getItem(key()) || "{}") }; } catch { prefs = DEFAULTS; }
  }
  return prefs;
}
let edits = 0;
export async function loadNotifPrefs() {
  const user = S.currentUserId, at = edits; if (!user) return;
  const { data, error } = await sb.from("notification_prefs").select("off, muted, quiet, shabbat, previews").eq("user_id", user).maybeSingle();
  if (error || !data || S.currentUserId !== user || at !== edits) return;
  notifPrefs(); prefs = { ...DEFAULTS, ...(data as any) }; store.setItem(key(), JSON.stringify(prefs)); notify();
}
export async function setNotifPrefs(patch: Partial<NotifPrefs>) {
  if (!S.currentUserId) return;
  edits++; prefs = { ...notifPrefs(), ...patch }; store.setItem(key(), JSON.stringify(prefs)); notify();
  const { error } = await sb.from("notification_prefs").upsert({ user_id: S.currentUserId, ...prefs }, { onConflict: "user_id" });
  if (error) console.warn("notification settings kept on this device only:", error.message);
}
export const groupOn = (g: NGroup) => !notifPrefs().off.includes(g);
export const setGroup = (g: NGroup, on: boolean) => setNotifPrefs({ off: on ? notifPrefs().off.filter(x => x !== g) : [...new Set([...notifPrefs().off, g])] });
export const isMuted = (room: string) => notifPrefs().muted.includes(room);
export const toggleMute = (room: string) => setNotifPrefs({ muted: isMuted(room) ? notifPrefs().muted.filter(x => x !== room) : [...notifPrefs().muted, room] });
/** The same hours as is_quiet() in the database. */
export function isQuietNow(d = new Date()) {
  const p = notifPrefs(), t = d.getHours() + d.getMinutes() / 60, day = d.getDay();
  return (p.quiet && (t >= 22 || t < 7)) || (p.shabbat && ((day === 5 && t >= 15.5) || (day === 6 && t < 20.5)));
}

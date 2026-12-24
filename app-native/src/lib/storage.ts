// A synchronous localStorage-like store that works on web and native.
// Native storage (AsyncStorage) is async, so everything is read once into
// memory by `hydrateStorage()` (awaited at the start of boot()) and writes go
// through to AsyncStorage in the background. The Supabase session uses
// AsyncStorage directly (see supabase.ts), not this store.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const cache = new Map<string, string>();
let hydrated = false;
const PREFIX = "mb:";
const KEYS = ["mb_lang", "mb_theme", "mb_text_size", "mb_guest", "mb_activities_v1", "mb_loc_dismissed", "mb_loc_off", "mb_invite_via", "mb_crews_v1", "mb_chats_v1", "mb_crews_v2", "mb_chats_v2", "mb_outbox_v1", "mb_cloud", "mb_ach_sound", "mb_last_open", "mb_invite"];

export async function hydrateStorage() {
  if (hydrated) return;
  try {
    if (Platform.OS === "web" && typeof localStorage !== "undefined") {
      KEYS.forEach(k => { const v = localStorage.getItem(k); if (v != null) cache.set(k, v); });
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith("mb_notif_")) cache.set(k, localStorage.getItem(k)!); }
    } else {
      const pairs = await AsyncStorage.multiGet(KEYS.map(k => PREFIX + k));
      pairs.forEach(([k, v]) => { if (v != null) cache.set(k.slice(PREFIX.length), v); });
      const extra = (await AsyncStorage.getAllKeys()).filter(k => k.startsWith(PREFIX + "mb_notif_"));
      (await AsyncStorage.multiGet(extra)).forEach(([k, v]) => { if (v != null) cache.set(k.slice(PREFIX.length), v); });
    }
  } catch { /* storage unavailable: run with defaults */ }
  hydrated = true;
}

export const store = {
  getItem(k: string): string | null { return cache.has(k) ? cache.get(k)! : null; },
  setItem(k: string, v: string) {
    cache.set(k, v);
    if (Platform.OS === "web" && typeof localStorage !== "undefined") { try { localStorage.setItem(k, v); } catch {} }
    else AsyncStorage.setItem(PREFIX + k, v).catch(() => {});
  },
  /** Forgets every key that fits. */
  removeWhere(fits: (k: string) => boolean) { [...cache.keys()].filter(fits).forEach(k => this.removeItem(k)); },
  removeItem(k: string) {
    cache.delete(k);
    if (Platform.OS === "web" && typeof localStorage !== "undefined") { try { localStorage.removeItem(k); } catch {} }
    else AsyncStorage.removeItem(PREFIX + k).catch(() => {});
  },
};

import { createClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

// Public client key — safe in the frontend (see CLAUDE.md "Notes").
const LIVE = { url: "https://soncpzmasqcjxcawhqqw.supabase.co", key: "sb_publishable_Js1OgoSr1x7INhSfR_hfwQ_0aTH1vIW" };
// The test database, only when the build asks for it (tools/test-db, `npm run app`). Without the setting it is always the live
// one; with it, a missing or live address stops the app rather than quietly using real people's data.
const TEST = { url: process.env.EXPO_PUBLIC_TEST_SUPABASE_URL || "", key: process.env.EXPO_PUBLIC_TEST_SUPABASE_ANON_KEY || "" };
const useTest = process.env.EXPO_PUBLIC_DB === "test";
if (useTest && (!TEST.url || !TEST.key || TEST.url === LIVE.url || TEST.key === LIVE.key)) throw new Error("EXPO_PUBLIC_DB=test needs the test database's own address and key");
export const SUPABASE_URL = useTest ? TEST.url : LIVE.url;
export const SUPABASE_ANON_KEY = useTest ? TEST.key : LIVE.key;
export const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  // Session storage: AsyncStorage on native (the web client keeps using localStorage).
  auth: { storage: Platform.OS === "web" ? undefined : AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

// A paused free-tier project stops resolving, so a request never settles.
// Every call that gates a button is bounded, and an unreachable server is
// reported as an outage rather than as a wrong password.
export const NET_TIMEOUT_MS = 12000;

export function withTimeout<T>(thenable: PromiseLike<T> | T, ms = NET_TIMEOUT_MS): Promise<T> {
  let timer: any;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err: any = new Error("network timeout");
      err.isNetworkFailure = true;
      reject(err);
    }, ms);
  });
  return Promise.race([Promise.resolve(thenable), limit]).finally(() => clearTimeout(timer));
}

export function isNetworkFailure(err: any): boolean {
  if (!err) return false;
  if (err.isNetworkFailure) return true;
  const text = `${err.message || ""} ${err.name || ""}`.toLowerCase();
  return text.includes("failed to fetch") || text.includes("networkerror") ||
    text.includes("network timeout") || text.includes("load failed") ||
    text.includes("err_name_not_resolved") || text.includes("typeerror");
}

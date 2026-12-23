// Push: notifications that arrive while the app is closed.
// Phones: Expo's push service (needs a development or production build with an EAS projectId; Expo Go and simulators cannot).
// Browsers: Web Push through public/sw.js, which does nothing but show and open notifications.
// Either way the phone or browser is saved in public.push_tokens, and the database sends through the send-push function.
// Nothing here asks for permission by itself: askPush() runs only from a button (iPhone gives one chance to ask).
import { AppState, Linking, Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { S, notify } from "./app";
import { sb, SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase";

/** "install": an iPhone browser, which allows notifications only once the app is on the Home Screen. */
export type PushState = "unsupported" | "install" | "default" | "denied" | "granted";
let state: PushState = "unsupported";
let registered = false; // this phone or browser is saved, so the server's pushes reach it
export const pushState = () => state;
export const pushOn = () => registered;
const web = Platform.OS === "web";
const set = (s: PushState) => { if (s !== state) { state = s; notify(); } };

if (!web) {
  // only asked while the app is open, where the app's own banner shows the same thing
  Notifications.setNotificationHandler({
    handleNotification: async () => { const away = AppState.currentState !== "active"; return { shouldShowBanner: away, shouldShowList: away, shouldPlaySound: away, shouldSetBadge: false }; },
  });
}

// ---- browser ----
const canWeb = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && typeof Notification !== "undefined";
const webBase = () => window.location.pathname.replace(/[^/]*$/, "");
const worker = () => navigator.serviceWorker.register(webBase() + "sw.js", { scope: webBase() });
function webState(): PushState {
  if (canWeb()) return Notification.permission as PushState;
  const ios = typeof navigator !== "undefined" && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
  return ios && !(navigator as any).standalone ? "install" : "unsupported";
}
const bytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function webSubscription() {
  const { data: { session } } = await sb.auth.getSession();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/send-push?vapid=1`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${session?.access_token || SUPABASE_ANON_KEY}` } });
  const key = res.ok ? bytes((await res.json()).key) : null;
  if (!key) return null;
  await worker(); const reg = await navigator.serviceWorker.ready;
  const have = await reg.pushManager.getSubscription();
  const old = have?.options.applicationServerKey && new Uint8Array(have.options.applicationServerKey);
  if (have && old && old.length === key.length && old.every((x, i) => x === key[i])) return have;
  if (have) await have.unsubscribe();
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}
/** Shows a notification from the app itself while it is in the background (kinds the server does not push). */
export async function showLocal(title: string, body: string | undefined, to: any, tag: string) {
  if (!web || webState() !== "granted") return;
  try { await worker(); const reg = await navigator.serviceWorker.ready; await reg.showNotification(title, { body, icon: "icons/icon-192.png", tag, data: to }); } catch { /* not allowed in this browser */ }
}

// ---- phone ----
const projectId = () => (Constants.expoConfig as any)?.extra?.eas?.projectId ?? (Constants as any).easConfig?.projectId;
async function phoneState(): Promise<PushState> {
  if (!Device.isDevice || !projectId()) return "unsupported";
  const p = await Notifications.getPermissionsAsync();
  return p.status === "granted" ? "granted" : p.canAskAgain ? "default" : "denied";
}
const phoneToken = async () => (await Notifications.getExpoPushTokenAsync({ projectId: projectId() })).data;

// ---- both ----
async function save(token: string, platform: string, subscription: any = null) {
  const { error } = await sb.rpc("register_push_token", { p_token: token, p_platform: platform, p_subscription: subscription });
  registered = !error;
  if (error) console.warn("push not registered:", error.message);
}
/** Reads the permission without asking and, when it was given, saves this phone or browser for the signed-in account. */
export async function refreshPush() {
  try {
    const now = web ? webState() : await phoneState();
    set(now);
    if (now !== "granted" || !S.currentUserId) return;
    const user = S.currentUserId;
    if (web) { const s = await webSubscription(); if (s && S.currentUserId === user) await save(s.endpoint, "web", s.toJSON()); }
    else {
      if (Platform.OS === "android") await Notifications.setNotificationChannelAsync("default", { name: "מה בי״ם", importance: Notifications.AndroidImportance.HIGH });
      const t = await phoneToken(); if (S.currentUserId === user) await save(t, Platform.OS);
    }
  } catch (e) { console.warn("push:", e); }
}
/** The system's question. Only from a tap. Once refused, a phone can only be changed in its settings. */
export async function askPush() {
  try {
    if (state === "denied" && !web) { await Linking.openSettings(); return; }
    if (web) { if (canWeb()) await Notification.requestPermission(); } else await Notifications.requestPermissionsAsync();
  } catch { /* closed without an answer */ }
  await refreshPush();
}
/** Before signing out: this phone or browser stops belonging to the account. */
export async function unregisterPush() {
  if (!registered) return;
  registered = false;
  try {
    let token: string | undefined;
    if (web) { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); token = s?.endpoint; await s?.unsubscribe(); }
    else token = await phoneToken();
    if (token) await sb.from("push_tokens").delete().eq("token", token);
  } catch { /* offline: whoever signs in here next takes the token over */ }
}

/** Calls `open` with the {screen, params} of a notification that was tapped, also when the tap started the app. */
export function listenPushTaps(open: (to: any) => void) {
  if (web) {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return () => {};
    const m = /#open=([^&]+)/.exec(window.location.hash);
    if (m) { try { open(JSON.parse(decodeURIComponent(m[1]))); } catch { /* not ours */ } window.history.replaceState(null, "", window.location.pathname + window.location.search); }
    const heard = (e: MessageEvent) => { if (e.data?.mbOpen) open(e.data.mbOpen); };
    navigator.serviceWorker.addEventListener("message", heard);
    return () => navigator.serviceWorker.removeEventListener("message", heard);
  }
  const take = (r: any) => { const d = r?.notification?.request?.content?.data; if (d?.screen) open(d); };
  try { take(Notifications.getLastNotificationResponse()); Notifications.clearLastNotificationResponse(); } catch { /* none */ }
  const sub = Notifications.addNotificationResponseReceivedListener(take);
  return () => sub.remove();
}

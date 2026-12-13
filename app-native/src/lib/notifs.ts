// Notification inbox (the bell): what happened that the person has not seen yet, with the unread count on the bell.
//
// Kept on this device, per account (key mb_notifs_v1_<user>), like crews. Sources:
//  - activities: new ones appear, and the ones that suit this person ("recommended for you")
//  - crews: an invitation, a new poll, a place and time set or changed, event day, rating open (things other people did)
//  - follows: someone wants to follow, someone started following, a follow request was approved
// A notification has a `key`, so the same thing never shows twice. The first scan on a device only records what already exists.
// External notifications: on the web an operating-system notification is shown while the app is in the background and
// permission was given. Phones need a push service (expo-notifications plus a server), which does not exist yet.
import { Platform } from "react-native";
import { S, notify, showNotice, go, recommendedActivities } from "./app";
import { sb } from "./supabase";
import { store } from "./storage";
import { displayNameOf } from "./format";
import { myCrews, myCrewInvites, meId, meetLine, eventTitle, stageMsgs, type Crew } from "./crews";

export type NotifKind = "activities" | "recommended" | "crewInvite" | "crewPoll" | "crewMeet" | "crewGo" | "crewRate" | "followRequest" | "followNew" | "followApproved";
export type Notif = { id: string; key: string; kind: NotifKind; title: string; body?: string; at: number; read: boolean; to?: { screen: string; params?: any } };

const MAX = 80;
let list: Notif[] = [];
let loadedFor: string | null = null;
const k = (name: string) => `mb_notif_${name}_${S.currentUserId || "guest"}`;

function load() {
  if (loadedFor === S.currentUserId) return;
  loadedFor = S.currentUserId;
  try { const v = JSON.parse(store.getItem(k("list")) || "[]"); list = Array.isArray(v) ? v : []; } catch { list = []; }
}
const persist = () => { try { store.setItem(k("list"), JSON.stringify(list.slice(0, MAX))); } catch { /* storage full */ } };
const getSet = (name: string) => { try { return new Set<string>(JSON.parse(store.getItem(k(name)) || "[]")); } catch { return new Set<string>(); } };
const putSet = (name: string, s: Set<string>) => { try { store.setItem(k(name), JSON.stringify([...s].slice(-600))); } catch { /* storage full */ } };

export function notifications(): Notif[] { load(); return list; }
export const unreadCount = () => notifications().filter(n => !n.read).length;

/** Adds a notification once per key. `quiet` records it as already read, with no banner or system notification. */
export function addNotif(key: string, n: Omit<Notif, "id" | "key" | "at" | "read"> & { at?: number }, quiet = false) {
  load();
  if (!S.currentUserId || list.some(x => x.key === key)) return false;
  const item: Notif = { id: "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), key, at: n.at || Date.now(), read: quiet, kind: n.kind, title: n.title, body: n.body, to: n.to };
  list = [item, ...list].sort((a, b) => b.at - a.at).slice(0, MAX);
  persist(); notify();
  if (!quiet) { showNotice({ title: item.title, body: item.body }); externalNotify(item.title, item.body); }
  return true;
}
export function markRead(id: string) { const n = notifications().find(x => x.id === id); if (n && !n.read) { n.read = true; persist(); notify(); } }
export function markAllRead() { notifications().forEach(n => { n.read = true; }); persist(); notify(); }
export function clearNotifs() { list = []; persist(); notify(); }
/** Opens what a notification is about, and marks it read. */
export function openNotif(n: Notif) { markRead(n.id); if (n.to) go(n.to.screen as any, n.to.params || {}); }

// ---- external (system) notifications ----
export const externalSupported = () => Platform.OS === "web" && typeof Notification !== "undefined";
export const externalState = (): "granted" | "denied" | "default" | "unsupported" => (externalSupported() ? (Notification.permission as any) : "unsupported");
export async function enableExternal() {
  if (!externalSupported()) return "unsupported";
  const r = await Notification.requestPermission();
  notify();
  return r;
}
function externalNotify(title: string, body?: string) {
  try {
    if (externalState() !== "granted" || typeof document === "undefined" || !document.hidden) return;
    new Notification(title, { body, icon: "icons/icon-192.png", tag: title });
  } catch { /* not allowed in this browser */ }
}

// ---- sources ----
/** New activities since the last time this device looked, and the ones that suit this person. */
export function scanActivities() {
  if (!S.currentUserId || !S.activities.length) return;
  const seenKey = "acts"; const had = store.getItem(k(seenKey)) != null;
  const seen = getSet(seenKey);
  const fresh = S.activities.filter(a => !seen.has(a.id));
  if (!fresh.length) return;
  S.activities.forEach(a => seen.add(a.id)); putSet(seenKey, seen);
  if (!had) return; // first time on this device: just remember what exists
  const ids = new Set(fresh.map(a => a.id));
  const mine = recommendedActivities().filter(a => ids.has(a.id)).slice(0, 3);
  mine.forEach(a => addNotif(`rec:${a.id}`, { kind: "recommended", title: "פעילות מומלצת חדשה בשבילך", body: a.title, to: { screen: "home" } }));
  const rest = fresh.length - mine.length;
  if (rest > 0) addNotif(`acts:${fresh[0].id}:${fresh.length}`, { kind: "activities", title: rest === 1 ? "נוספה פעילות חדשה" : `נוספו ${rest} פעילויות חדשות`, body: fresh.filter(a => !mine.includes(a)).slice(0, 2).map(a => a.title).join(" · "), to: { screen: "archive", params: { mode: "new" } } });
}

/** Invitations, and what other members did in my crews. */
export function scanCrews() {
  if (!S.currentUserId) return;
  const startKey = "crews_from";
  let from = Number(store.getItem(k(startKey)) || 0);
  if (!from) { from = Date.now(); store.setItem(k(startKey), String(from)); }
  myCrewInvites().forEach(c => addNotif(`invite:${c.id}`, { kind: "crewInvite", title: "הוזמנת לחבורה", body: c.name, to: { screen: "social" } }));
  const who = (c: Crew, id?: string) => c.members.find(m => m.id === id)?.name || "מישהו";
  myCrews().forEach(c => {
    c.events.forEach(ev => {
      stageMsgs(c, ev.id).filter(m => m.from !== meId() && m.at >= from).forEach(m => {
        const key = `stage:${c.id}:${ev.id}:${m.at}`;
        const to = { screen: "crew", params: { crewId: c.id } };
        if (m.stage === "poll") addNotif(key, { kind: "crewPoll", title: `${who(c, m.from)} שלח פעילות ל"${c.name}"`, body: `${eventTitle(ev)}: מגיעים?`, at: m.at, to });
        else if (m.stage === "meet" && m.meet) addNotif(key, { kind: "crewMeet", title: (m.version || 0) > 1 ? `המקום או הזמן שונו ב"${c.name}"` : `נקבעו מקום ושעה ב"${c.name}"`, body: `${eventTitle(ev)} · ${meetLine({ ...ev, meet: m.meet })}`, at: m.at, to });
        else if (m.stage === "go") addNotif(key, { kind: "crewGo", title: `היום נפגשים ב"${c.name}"`, body: eventTitle(ev), at: m.at, to });
        else if (m.stage === "rate") addNotif(key, { kind: "crewRate", title: "אפשר לדרג", body: eventTitle(ev), at: m.at, to });
      });
    });
  });
}

/** Follow requests, new followers, and approvals of my requests. Read from the server. */
export async function scanFollows() {
  const me = S.currentUserId; if (!me) return;
  try {
    const [{ data: reqs }, { data: followers }, { data: mine }] = await Promise.all([
      sb.from("follows").select("follower_id, created_at").eq("followee_id", me).eq("status", "pending"),
      sb.from("follows").select("follower_id, created_at").eq("followee_id", me).eq("status", "accepted"),
      sb.from("follows").select("followee_id, created_at").eq("follower_id", me).eq("status", "accepted"),
    ]);
    const ids = [...new Set([...(reqs || []).map((r: any) => r.follower_id), ...(followers || []).map((r: any) => r.follower_id), ...(mine || []).map((r: any) => r.followee_id)])];
    const names = new Map<string, string>();
    if (ids.length) {
      const { data: us } = await sb.from("users").select("id, username, display_name").in("id", ids);
      (us || []).forEach((u: any) => names.set(u.id, displayNameOf(u)));
    }
    // already-existing followers and approvals are only remembered the first time; requests are always news
    const had = store.getItem(k("follows")) != null;
    const seen = getSet("follows");
    (reqs || []).forEach((r: any) => addNotif(`freq:${r.follower_id}`, { kind: "followRequest", title: `${names.get(r.follower_id) || "מישהו"} רוצה לעקוב אחריך`, to: { screen: "social" }, at: Date.parse(r.created_at) || Date.now() }));
    (followers || []).forEach((r: any) => {
      const key = `fnew:${r.follower_id}`;
      if (seen.has(key)) return; seen.add(key);
      if (had) addNotif(key, { kind: "followNew", title: `${names.get(r.follower_id) || "מישהו"} התחיל לעקוב אחריך`, to: { screen: "otherProfile", params: { userId: r.follower_id } } });
    });
    (mine || []).forEach((r: any) => {
      const key = `fok:${r.followee_id}`;
      if (seen.has(key)) return; seen.add(key);
      if (had) addNotif(key, { kind: "followApproved", title: `${names.get(r.followee_id) || "מישהו"} אישר את בקשת המעקב שלך`, to: { screen: "otherProfile", params: { userId: r.followee_id } } });
    });
    putSet("follows", seen);
  } catch { /* offline: try again next round */ }
}

let engine: any = null;
let lastFollows = 0;
/** Runs the scans: activities and crews every few seconds (cheap, on this device), follows about every minute. */
export function startNotifEngine() {
  if (engine) return;
  const tick = () => {
    if (!S.currentUserId) return;
    scanActivities(); scanCrews();
    if (Date.now() - lastFollows > 60_000) { lastFollows = Date.now(); scanFollows(); }
  };
  engine = setInterval(tick, 5000); setTimeout(tick, 1500);
}

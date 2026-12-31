// Notification inbox (the bell): what happened that the person has not seen yet, with the unread count on the bell.
//
// Kept on this device, per account (key mb_notif_list_<user>). Sources:
//  - crews: an invitation, being added, a new vote, a place and time set or changed, rating open; for whoever sent the activity:
//    everyone answered, someone cancelled, the time or place doesn't suit someone
//  - crew reminders: answer the vote or the plan, the day before, and two hours before a meeting I'm coming to
//  - chats: one line per chat with a count, however many messages came
//  - follows: a request, a new follower, a request of mine approved
//  - saved: a saved activity is tomorrow, or was cancelled or filled up
//  - picks, one a day at most between all of them: a friend saved something, new activities, a suggestion, the questionnaire
// A notification has a `key`, remembered apart from the list, so the same thing never shows twice even after it was
// cleared or pushed out by newer ones. The first scan on a device only records what already exists.
//
// This runs while the app is open. When it is closed, the database pushes the crew, chat and follow kinds (push.ts,
// migration 20261223160000). What each kind says is in notifTexts.ts, shared with the server; what may disturb is in notifPrefs.ts.
import { AppState } from "react-native";
import { S, notify, showNotice, go, goRoot, openDetail, matchedActivities, prefsComplete, activityById, canMarkWent, hasWent, isGoing, L, type Notice } from "./app";
import { sb } from "./supabase";
import { store } from "./storage";
import { displayNameOf, localISODate } from "./format";
import { myCrews, myCrewInvites, meId, eventTitle, stageMsgs, isActive, stageOf, status, meetSet, isoDay, syncStages, type Meet } from "./crews";
import { myChats, chatTitle } from "./chats";
import { NOTIF_TEXTS, notifText, outsideText, type NParams, type NotifKind } from "./notifTexts";
import { groupOn, isMuted, isQuietNow, notifPrefs } from "./notifPrefs";
import { pushOn, showLocal } from "./push";
import { listening } from "./cloud";
import { allBuddyMatches, signupQuestions } from "./tasks";

export type { NotifKind };
/** title and body only on ones saved before the texts were translated. */
export type Notif = { id: string; key: string; kind: NotifKind; p?: NParams; title?: string; body?: string; at: number; read: boolean; to?: Target };
export type Target = { screen: string; params?: any };

const MAX = 80;
let list: Notif[] = [];
let keys = new Set<string>(); // every key ever shown to this account on this device
let loadedFor: string | null = null;
const k = (name: string) => `mb_notif_${name}_${S.currentUserId || "guest"}`;

function load() {
  if (loadedFor === S.currentUserId) return;
  loadedFor = S.currentUserId; fresh = [];
  try { const v = JSON.parse(store.getItem(k("list")) || "[]"); list = Array.isArray(v) ? v : []; } catch { list = []; }
  keys = getSet("keys"); list.forEach(n => keys.add(n.key));
}
const persist = () => { try { store.setItem(k("list"), JSON.stringify(list.slice(0, MAX))); } catch { /* storage full */ } };
const getSet = (name: string) => { try { return new Set<string>(JSON.parse(store.getItem(k(name)) || "[]")); } catch { return new Set<string>(); } };
const putSet = (name: string, s: Set<string>) => { try { store.setItem(k(name), JSON.stringify([...s].slice(-3000))); } catch { /* storage full */ } };
const newId = () => "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

export function notifications(): Notif[] { load(); return list; }
export const unreadCount = () => notifications().filter(n => !n.read).length;
export const textOf = (n: Notif) => (n.p ? notifText(n.kind, n.p, S.lang) : { title: n.title || "", body: n.body });
/** The person is looking at the app now. */
const looking = () => AppState.currentState === "active" && !(typeof document !== "undefined" && document.hidden);

let fresh: Notif[] = []; // added in this round, to be announced together
const put = (n: Notif) => { list = [n, ...list.filter(x => x !== n)].sort((a, b) => b.at - a.at).slice(0, MAX); if (!n.read) fresh.push(n); persist(); notify(); };

/** Adds a notification once per key. `quiet` records it as already read, with no banner. Switched-off groups are only remembered. */
export function addNotif(key: string, n: { kind: NotifKind; p?: NParams; to?: Target; at?: number }, quiet = false) {
  load();
  if (!S.currentUserId || keys.has(key)) return false;
  keys.add(key); putSet("keys", keys);
  if (!groupOn(NOTIF_TEXTS[n.kind].group)) return false;
  put({ id: newId(), key, kind: n.kind, p: n.p || {}, to: n.to, at: n.at || Date.now(), read: quiet || isHere(n.to) });
  return true;
}
/** Messages: one line per chat, counting up until it is read. */
function addMessages(room: string, n: { kind: NotifKind; p: NParams; to: Target; at: number }, count: number) {
  load();
  if (!groupOn("chats")) return;
  const key = "chat:" + room, old = list.find(x => x.key === key && !x.read);
  const item: Notif = { id: old?.id || newId(), key, kind: n.kind, p: { ...n.p, n: (old?.p?.n || 0) + count }, to: n.to, at: n.at, read: isMuted(room) || isHere(n.to) };
  list = list.filter(x => x.key !== key); fresh = fresh.filter(x => x.key !== key);
  put(item);
}
export function markRead(id: string) { const n = notifications().find(x => x.id === id); if (n && !n.read) { n.read = true; persist(); notify(); } }
export function markAllRead() { notifications().forEach(n => { n.read = true; }); persist(); notify(); }
export function clearNotifs() { list = []; persist(); notify(); }

/** Is this what the person has on screen right now? */
function isHere(to?: Target) {
  if (!to || !looking()) return false;
  const p = to.params || {};
  if (to.screen === "detail") return S.detailId === p.id;
  return S.screen === to.screen && !S.detailId && Object.keys(p).every(x => S.params?.[x] === p[x]);
}
/** Opening a chat, a crew or a profile reads the notifications about it. */
export function markSeen() {
  let any = false;
  notifications().forEach(n => { if (!n.read && isHere(n.to)) { n.read = true; any = true; } });
  if (any) { persist(); notify(); }
}

// ---- opening ----
let waitingFor: Target | null = null;
const OPENABLE = new Set(["chat", "crew", "social", "otherProfile", "detail", "archive", "quiz", "notifications", "home"]);
/** Opens a screen named by a notification. A tap that started the app waits until the account is loaded. */
export function openTarget(to?: Target | null) {
  if (!to || !OPENABLE.has(to.screen)) return;
  if (!S.booted || !S.currentUserId) { waitingFor = to; return; }
  waitingFor = null;
  // the questionnaire is a root screen of its own, entered for the signed-in account
  if (to.screen === "quiz") { S.quizUserId = S.currentUserId; goRoot("quiz"); return; }
  if (to.screen === "detail") { if (activityById(to.params?.id)) openDetail(to.params.id); return; }
  S.detailId = null; go(to.screen as any, to.params || {});
}
export function openWaiting() { if (waitingFor && S.screen !== "quiz") openTarget(waitingFor); }
export function openNotif(n: Notif) { markRead(n.id); openTarget(n.to); }

// ---- telling ----
/** Kinds the database pushes to this account's phones and browsers. */
const PUSHED = new Set<NotifKind>(["chatMessage", "crewMessage", "crewInvite", "crewAdded", "crewPoll", "crewMeet", "crewMeetChanged", "crewGo", "crewRate", "crewAllVoted", "crewBad", "crewCancel",
  "remindVote", "remindMeet", "meetTomorrow", "meetToday", "meetSoon", "followRequest", "followNew", "followApproved", "inviteJoined", "savedSoon", "wentAsk", "buddyMatch", "signupAsk"]);
/** One banner for everything a round brought. In the background, one system notification, unless the server already sent it. */
function announce() {
  const items = fresh.filter(n => !n.read); fresh = [];
  if (!items.length) return;
  const newest = items.reduce((a, b) => (b.at > a.at ? b : a));
  if (looking()) {
    const one = items.length === 1;
    // one that has not been shown yet gives way to the newer one
    S.notices = S.notices.filter((x: Notice, i) => i === 0 || !x.notif);
    showNotice(one ? { ...textOf(newest), notif: true, onPress: () => openNotif(newest) } : { title: L().ntMany(items.length), body: textOf(newest).title, notif: true, onPress: () => go("notifications") });
    return;
  }
  if (isQuietNow()) return;
  const mine = items.filter(n => !(pushOn() && PUSHED.has(n.kind)));
  if (!mine.length) return;
  const n = mine[mine.length - 1];
  const t = mine.length === 1 ? outsideText(n.kind, n.p || {}, S.lang, notifPrefs().previews) : { title: L().ntMany(mine.length), body: undefined };
  showLocal(t.title, t.body, mine.length === 1 ? n.to : { screen: "notifications" }, mine.length === 1 ? n.key : "many");
}

// ---- picks: at most one a day, and never at night ----
const pickOk = () => store.getItem(k("pick_day")) !== localISODate(new Date()) && !isQuietNow();
const pick = (key: string, n: Parameters<typeof addNotif>[1]) => { if (addNotif(key, n)) store.setItem(k("pick_day"), localISODate(new Date())); };

/** Someone I follow saved an activity since the last time this device looked. */
export function scanFriendSaves() {
  if (!S.achievementsLoaded || !S.followedFavoritesByActivity.size) return;
  const had = store.getItem(k("fsaves")) != null, seen = getSet("fsaves"), known = getSet("fsaves_who");
  const news: { u: any; a: any }[] = []; let changed = false;
  const people = new Set<string>();
  S.followedFavoritesByActivity.forEach((us, id) => us.forEach(u => {
    people.add(u.id);
    const key = u.id + ":" + id;
    if (seen.has(key)) return;
    const a = activityById(id);
    if (had && known.has(u.id) && a && !S.favoriteIds.has(id) && (a.status || "open") === "open") news.push({ u, a });
    else { seen.add(key); changed = true; }
  }));
  people.forEach(id => { if (!known.has(id)) { known.add(id); changed = true; } });
  if (news.length && pickOk()) {
    news.forEach(x => seen.add(x.u.id + ":" + x.a.id)); changed = true;
    const { u, a } = news[news.length - 1];
    pick(`fsave:${u.id}:${a.id}`, { kind: "friendSave", p: { who: displayNameOf(u), title: a.title }, to: { screen: "detail", params: { id: a.id } } });
  }
  if (changed) { putSet("fsaves", seen); putSet("fsaves_who", known); }
}
/** New activities since the last time this device looked: the ones that suit this person, or how many there are. */
export function scanActivities() {
  if (!S.activities.length || !S.achievementsLoaded) return; // interests and age come with the account state
  const had = store.getItem(k("acts")) != null, seen = getSet("acts");
  const news = S.activities.filter(a => !seen.has(a.id));
  if (!news.length || (had && !pickOk())) return; // left unseen, so another day brings them
  S.activities.forEach(a => seen.add(a.id)); putSet("acts", seen);
  if (!had) return; // first time on this device: just remember what exists
  const ids = new Set(news.map(a => a.id));
  const mine = matchedActivities().filter(a => ids.has(a.id));
  if (mine.length) {
    const suggested = getSet("sugg"); mine.slice(0, 2).forEach(a => suggested.add(a.id)); putSet("sugg", suggested); // named here, so not suggested again
    pick(`rec:${mine[0].id}`, { kind: "recommended", p: { n: mine.length, title: mine.slice(0, 2).map(a => a.title).join(" · ") }, to: mine.length === 1 ? { screen: "detail", params: { id: mine[0].id } } : { screen: "archive", params: { mode: "new" } } });
  } else pick(`acts:${news[0].id}:${news.length}`, { kind: "activities", p: { n: news.length, title: news.slice(0, 2).map(a => a.title).join(" · ") }, to: { screen: "archive", params: { mode: "new" } } });
}
const DAY = 86_400_000;
/** After school: one activity that suits this person, not saved and not suggested before. */
export function scanSuggestion() {
  if (!S.activities.length || !S.achievementsLoaded || !pickOk()) return;
  const h = new Date().getHours(); if (h < 16 || h >= 20) return;
  const last = Number(store.getItem(k("sugg_at")) || 0);
  if (!last) { store.setItem(k("sugg_at"), String(Date.now())); return; } // the first day on a device: nothing yet
  if (Date.now() - last < DAY * 0.8) return;
  const done = getSet("sugg");
  const a = matchedActivities().find(x => !done.has(x.id)); // nothing that really matches: no suggestion today
  store.setItem(k("sugg_at"), String(Date.now()));
  if (!a) return;
  done.add(a.id); putSet("sugg", done);
  pick(`sugg:${a.id}`, { kind: "suggestion", p: { title: a.title }, to: { screen: "detail", params: { id: a.id } } });
}
const QUIZ_GAPS = [1, 3, 7].map(d => d * DAY); // after the questionnaire was left, then after each reminder
/** Reminds an account that has not finished the questionnaire. */
export function scanQuiz() {
  if (!S.achievementsLoaded || S.screen === "quiz") return;
  if (prefsComplete(S.myPrefs)) { store.removeItem(k("quiz_from")); store.removeItem(k("quiz_sent")); return; }
  const from = Number(store.getItem(k("quiz_from")) || 0); // when it was left, or when the last reminder went out
  if (!from) { store.setItem(k("quiz_from"), String(Date.now())); return; }
  const sent = Number(store.getItem(k("quiz_sent")) || 0);
  if (sent >= QUIZ_GAPS.length || Date.now() - from < QUIZ_GAPS[sent] || !pickOk()) return;
  // measured from now, so coming back after a long time away brings one reminder and not all of them
  store.setItem(k("quiz_from"), String(Date.now())); store.setItem(k("quiz_sent"), String(sent + 1));
  pick(`quiz:${sent}`, { kind: "quizReminder", to: { screen: "quiz" } });
}

// ---- saved activities ----
const meetsOn = (a: any, iso: string) => a.schedule_type === "recurring"
  ? (a.recurrence_days || []).includes(new Date(iso + "T12:00").getDay()) && (!a.start_date || a.start_date <= iso) && (!a.end_date || a.end_date >= iso) : a.start_date === iso;
/** The day before a saved activity (a weekly one: only the first time after saving), and when one is cancelled or full. */
export function scanSaved() {
  if (!S.achievementsLoaded || !S.activities.length) return;
  const favs = S.activities.filter(a => S.favoriteIds.has(a.id) || isGoing(a.id));
  const init = store.getItem(k("saved_init")) != null;
  favs.forEach(a => {
    const st = a.status || "open";
    if (["cancelled", "full", "ended"].includes(st)) { const t: any = L(); const key = `savedst:${a.id}:${st}`; addNotif(key, { kind: "savedClosed", p: { title: a.title, text: t.ntStatus[st] }, to: { screen: "detail", params: { id: a.id } } }, !init); }
  });
  store.setItem(k("saved_init"), "1");
  // marked "going", and it has met since: were you there? Asked once.
  if (S.attendanceReady) S.activities.filter(a => isGoing(a.id) && !hasWent(a.id) && canMarkWent(a)).forEach(a => addNotif(`wentq:${a.id}`, { kind: "wentAsk", p: { title: a.title }, to: { screen: "detail", params: { id: a.id } } }));
  if (new Date().getHours() < 16 || isQuietNow()) return;
  const iso = isoDay(1), soonKey = (a: any, day: string) => "soon:" + a.id + (isGoing(a.id) ? ":" + day : ""); // "going" is reminded every time
  const soon = favs.filter(a => (a.status || "open") === "open" && !["job", "volunteer"].includes(a.activity_type) && meetsOn(a, iso) && !keys.has(soonKey(a, iso)));
  if (!soon.length) return;
  soon.slice(1).forEach(a => keys.add(soonKey(a, iso)));
  addNotif(soonKey(soon[0], iso), { kind: "savedSoon", p: { title: soon.slice(0, 3).map(a => a.title).join(" · ") }, to: soon.length === 1 ? { screen: "detail", params: { id: soon[0].id } } : { screen: "favorites" } });
}

/** A friend and I both want company for the same activity, and "did you sign up?". Both are read by tasks.ts. */
export function scanTasks() {
  allBuddyMatches().forEach(({ id, u }) => { const a = activityById(id); if (a) addNotif(`buddy:${u.id}:${id}`, { kind: "buddyMatch", p: { who: displayNameOf(u), title: a.title }, to: { screen: "detail", params: { id } } }); });
  signupQuestions().forEach(q => addNotif(`signup:${q.activity_id}`, { kind: "signupAsk", p: { title: q.title }, to: { screen: "home" } }));
}

// ---- crews ----
const LOCALE = { he: "he-IL", ar: "ar", en: "en-GB", ru: "ru-RU" } as const;
const planLine = (m: Meet) => { let d = m.date; try { d = new Date(m.date + "T12:00").toLocaleDateString(LOCALE[S.lang], { weekday: "long", day: "numeric", month: "numeric" }); } catch { /* the date as it is */ } return [d, m.time, m.place].filter(Boolean).join(" · "); };
const since = (name: string) => { let v = Number(store.getItem(k(name)) || 0); if (!v) { v = Date.now(); store.setItem(k(name), String(v)); } return v; };
const arrived = (m: any) => m.got ?? m.at;

/** Invitations, what other members did in my crews, and answers to what I sent. */
export function scanCrews() {
  const from = since("crews_from"), me = meId();
  myCrewInvites().forEach(c => addNotif(`invite:${c.id}`, { kind: "crewInvite", p: { crew: c.name }, to: { screen: "social" } }));
  const first = store.getItem(k("crews_known")) == null, known = getSet("crews_known"), size = known.size;
  const firstAnswers = store.getItem(k("answers_known")) == null;
  myCrews().forEach(c => {
    syncStages(c);
    const to = { screen: "crew", params: { crewId: c.id } }, quiet = isMuted(c.id);
    if (!known.has(c.id)) { known.add(c.id); if (!first && c.adminId !== me) addNotif(`added:${c.id}`, { kind: "crewAdded", p: { crew: c.name }, to }); }
    c.events.forEach(ev => {
      const p = { crew: c.name, title: eventTitle(ev) };
      stageMsgs(c, ev.id).filter(m => m.from !== me && arrived(m) >= from).forEach(m => {
        const key = `stage:${c.id}:${ev.id}:${m.id || m.at}`, at = arrived(m);
        const n = (kind: NotifKind, more: NParams = {}) => addNotif(key, { kind, p: { ...p, ...more }, at, to }, quiet);
        if (m.stage === "poll") n("crewPoll");
        else if (m.stage === "meet" && m.meet) n((m.version || 0) > 1 ? "crewMeetChanged" : "crewMeet", { line: `${p.title} · ${planLine(m.meet)}` });
        else if (m.stage === "go" && m.from) n("crewGo"); // moved on by the clock: the reminders say it already
        else if (m.stage === "rate") n("crewRate");
      });
      if (ev.senderId !== me || !ev.activityId) return;
      const rest = c.members.filter(m => m.id !== me);
      if (stageOf(ev) === "poll" && rest.length && c.members.every(m => ev.rsvp[m.id] != null)) addNotif(`voted:${ev.id}`, { kind: "crewAllVoted", p, to }, quiet || firstAnswers);
      if (stageOf(ev) === "meet" || stageOf(ev) === "go") rest.forEach(m => {
        const v = ev.meetRsvp?.[m.id];
        if (v === "bad" || v === "cancel") addNotif(`ans:${ev.id}:${m.id}:${ev.meetVersion}:${v}`, { kind: v === "bad" ? "crewBad" : "crewCancel", p: { ...p, who: m.name }, to }, quiet || firstAnswers);
      });
    });
  });
  if (first || known.size !== size) putSet("crews_known", known);
  if (firstAnswers) store.setItem(k("answers_known"), "[]");
}

/** Reminders for the live activities in my crews: answers still missing, and the meeting itself. */
export function scanCrewReminders() {
  const me = meId(), now = Date.now();
  myCrews().forEach(c => c.events.forEach(ev => {
    if (!ev.activityId || !isActive(ev)) return;
    const to = { screen: "crew", params: { crewId: c.id } }, quiet = isMuted(c.id);
    const title = eventTitle(ev), st = stageOf(ev), v = ev.meetVersion || 0;
    const p = { crew: c.name, title };
    const card = stageMsgs(c, ev.id).filter(m => m.stage === st).slice(-1)[0];
    const opened = card?.at || ev.createdAt;
    // the vote: no answer 12 hours after it opened
    if (st === "poll" && ev.senderId !== me && !ev.rsvp[me] && now - opened > 12 * 3600_000) addNotif(`rem:poll:${c.id}:${ev.id}`, { kind: "remindVote", p, to }, quiet);
    if ((st !== "meet" && st !== "go") || !v || !meetSet(ev) || status(ev) === "cancelled") return;
    const line = `${title} · ${planLine(ev.meet)}`;
    // the plan: said yes or maybe, and has not answered the published place and time after 6 hours
    if (st === "meet" && ev.senderId !== me && (ev.rsvp[me] === "yes" || ev.rsvp[me] === "maybe") && !ev.meetRsvp?.[me] && now - opened > 6 * 3600_000)
      addNotif(`rem:meet:${c.id}:${ev.id}:${v}`, { kind: "remindMeet", p: { ...p, line }, to }, quiet);
    // the meeting: up to a day before and two hours before, for whoever is coming (not for "הזמן או המקום לא נוח")
    const coming = ev.rsvp[me] === "yes" && (ev.senderId === me || !ev.meetRsvp?.[me] || ev.meetRsvp[me] === "ok");
    const at = new Date(`${ev.meet.date}T${ev.meet.time || "19:00"}`).getTime();
    if (!coming || isNaN(at) || now > at) return;
    if (at - now <= 2 * 3600_000) addNotif(`rem:soon:${c.id}:${ev.id}:${v}`, { kind: "meetSoon", p: { ...p, line }, to }, quiet);
    else if (at - now <= DAY) addNotif(`rem:day:${c.id}:${ev.id}:${v}`, { kind: ev.meet.date === isoDay(0) ? "meetToday" : "meetTomorrow", p: { ...p, line }, to }, quiet);
  }));
}

/** Messages other people wrote in my personal chats and in my crews' general chats. */
export function scanChats() {
  const from = since("chats_from"), me = meId();
  // Up to where each chat was already announced. A chat can outgrow any list of keys, a time per chat cannot.
  let upTo: Record<string, number> = {};
  try { upTo = JSON.parse(store.getItem(k("chats_upto")) || "{}") || {}; } catch { /* start from chats_from */ }
  let moved = false;
  const news = (id: string, all: any[]) => {
    const out = all.filter(m => m.from && m.from !== me && !S.blocked.has(m.from) && arrived(m) >= from && arrived(m) > (upTo[id] || 0));
    if (out.length) { upTo[id] = Math.max(...out.map(arrived)); moved = true; }
    return out;
  };
  const said = (m: any) => m.text || activityById(m.activityId)?.title || "";
  myChats().forEach(c => {
    const ms = news(c.id, c.messages); if (!ms.length) return;
    const m = ms[ms.length - 1], who = c.members.find(x => x.id === m.from)?.name || "?";
    addMessages(c.id, { kind: c.members.length > 2 ? "crewMessage" : "chatMessage", p: { who, crew: chatTitle(c), text: said(m) }, at: arrived(m), to: { screen: "chat", params: { chatId: c.id } } }, ms.length);
  });
  myCrews().forEach(c => {
    // an activity sent without a note comes with its vote, which has a notification of its own
    const vote = (m: any) => m.activityId && !m.text && c.chat.some(x => "kind" in x && x.stage === "poll" && x.from === m.from && Math.abs(x.at - m.at) < 60_000);
    const ms = news(c.id, c.chat.filter((m: any) => m.kind !== "stage" && !m.system && !vote(m))); if (!ms.length) return;
    const m = ms[ms.length - 1], who = c.members.find(x => x.id === m.from)?.name || "?";
    addMessages(c.id, { kind: "crewMessage", p: { who, crew: c.name, text: said(m) }, at: arrived(m), to: { screen: "crew", params: { crewId: c.id } } }, ms.length);
  });
  if (moved) store.setItem(k("chats_upto"), JSON.stringify(upTo));
}

/** Someone new signed up through a link of mine. */
async function scanInvited() {
  const me = S.currentUserId; if (!me) return;
  try {
    const { data, error } = await sb.rpc("my_invited");
    if (error || S.currentUserId !== me) return;
    const had = store.getItem(k("invited")) != null, seen = getSet("invited"); let any = !had;
    ((data || []) as any[]).filter(u => !seen.has(u.id)).forEach(u => { seen.add(u.id); any = true;
      if (had) addNotif(`joined:${u.id}`, { kind: "inviteJoined", p: { who: displayNameOf(u) }, to: { screen: "otherProfile", params: { userId: u.id } } }); });
    if (any) { putSet("invited", seen); S.socialFactsCache = null; announce(); }
  } catch { /* offline: next round */ }
}

/** Follow requests, new followers, and approvals of my requests. Read from the server. */
export async function scanFollows() {
  scanInvited();
  const me = S.currentUserId; if (!me) return;
  lastFollows = Date.now();
  try {
    const { data: rows, error } = await sb.from("follows").select("follower_id, followee_id, status, created_at").or(`follower_id.eq.${me},followee_id.eq.${me}`);
    if (error || S.currentUserId !== me) return;
    const all = (rows || []) as any[];
    const reqs = all.filter(r => r.followee_id === me && r.status === "pending"), followers = all.filter(r => r.followee_id === me && r.status === "accepted"), mine = all.filter(r => r.follower_id === me && r.status === "accepted");
    // already-existing followers and approvals are only remembered the first time; requests are always news
    const had = store.getItem(k("follows")) != null, seen = getSet("follows");
    const newReqs = reqs.filter(r => !keys.has(`freq:${r.follower_id}`));
    const newF = followers.filter(r => !seen.has(`fnew:${r.follower_id}`)), newOk = mine.filter(r => !seen.has(`fok:${r.followee_id}`));
    if (!newReqs.length && !newF.length && !newOk.length) return;
    const ids = [...new Set([...newReqs.map(r => r.follower_id), ...(had ? [...newF.map(r => r.follower_id), ...newOk.map(r => r.followee_id)] : [])])];
    const names = new Map<string, string>();
    if (ids.length) {
      const { data: us } = await sb.from("users").select("id, username, display_name").in("id", ids);
      (us || []).forEach((u: any) => names.set(u.id, displayNameOf(u)));
      if (S.currentUserId !== me) return;
    }
    const profile = (id: string) => ({ screen: "otherProfile", params: { userId: id } });
    newReqs.forEach(r => addNotif(`freq:${r.follower_id}`, { kind: "followRequest", p: { who: names.get(r.follower_id) || "?" }, to: { screen: "social" }, at: Date.parse(r.created_at) || Date.now() }));
    newF.forEach(r => { seen.add(`fnew:${r.follower_id}`); if (had) addNotif(`fnew:${r.follower_id}`, { kind: "followNew", p: { who: names.get(r.follower_id) || "?" }, to: profile(r.follower_id) }); });
    newOk.forEach(r => { seen.add(`fok:${r.followee_id}`); if (had) addNotif(`fok:${r.followee_id}`, { kind: "followApproved", p: { who: names.get(r.followee_id) || "?" }, to: profile(r.followee_id) }); });
    putSet("follows", seen); announce();
  } catch { /* offline: try again next round */ }
}

let engine: any = null;
let lastFollows = 0;
/** The scans read what is on the device, every few seconds. Follows are heard live; the server is asked again rarely, and never from the background. */
export function startNotifEngine() {
  if (engine) return;
  const tick = () => {
    if (!S.currentUserId || !S.booted) return;
    markSeen();
    [scanCrews, scanChats, scanCrewReminders, scanSaved, scanTasks, scanFriendSaves, scanActivities, scanSuggestion, scanQuiz].forEach(f => { try { f(); } catch (e) { console.warn(e); } });
    announce();
    if (looking() && Date.now() - lastFollows > (listening() ? 15 : 3) * 60_000) scanFollows();
  };
  engine = setInterval(tick, 5000); setTimeout(tick, 1500);
}

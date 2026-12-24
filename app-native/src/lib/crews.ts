// Crews (חבורות), ported from the sandbox prototype (ma-byam_sandbox/index.html, "SANDBOX PROTOTYPE — groups").
//
// A crew has members (mutual friends only) and activities ("events"). Each event has four steps that can be
// visited in any order: the activity, who's coming, time and meeting point, and chat.
// Status rule (owner's): once answers come in, an event with nobody on "yes" or "maybe" is cancelled;
// one yes or maybe keeps it open, and reopens a cancelled one.
//
// Storage: the database (crews, crew_members, crew_events, crew_answers, crew_messages, behind RLS), with a copy on the
// device. Everything here changes the copy at once; save() works out which rows changed and cloud.ts sends them. Rows are
// only ever my own (my events, answers, messages); membership goes through the crew_* functions.
// Crews made before that, kept only on this device (store key mb_crews_v1), wait in localCrews() until their maker shares them.
// Live location is the exception: it stays on the device.
import { S, L, notify, showNotice, activityById, checkAchievements, go, withSharer } from "./app";
import { sb } from "./supabase";
import { store } from "./storage";
import { displayNameOf, bidiIsolate, LOCALE_TAG } from "./format";
import { inCloud, newId, queue, pull, type Op } from "./cloud";

export type Rsvp = "yes" | "maybe" | "no" | null;
export type Member = { id: string; name: string; username: string; avatar_url: string | null };
/** id: the message's row in the database; got: when it reached the server; own: a system line this device wrote. */
type Saved = { id?: string; got?: number; own?: boolean };
export type ChatMsg = Saved & (
  | { type: "system"; text: string; at: number }
  | { type: "text"; from: string; text: string; at: number }
  | { type: "rsvp"; from: string; value: Exclude<Rsvp, null>; at: number }
  | { type: "activity"; from: string; activityId: string; at: number }
  | { type: "meet"; from: string; line: string; lat: number | null; lng: number | null; sig: string; at: number });
type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type NewMsg = DistOmit<ChatMsg, "at" | keyof Saved>;
/** The crew's general chat, separate from each activity's chat. */
/** The four stages of an activity in a crew. Each one posts its own new message in the crew chat; older ones shrink. */
export type Stage = "poll" | "meet" | "go" | "rate";
export type MeetAns = "ok" | "cancel" | "bad";
export type StageSnap = { rsvp?: Record<string, Rsvp>; meetRsvp?: Record<string, MeetAns | null>; attendees?: string[]; reviews?: Record<string, { stars: number; text: string; at: number }> };
export type StageMsg = Saved & { kind: "stage"; eventId: string; stage: Stage; from?: string; at: number; version?: number; meet?: Meet; snap?: StageSnap };
export type CrewChatMsg = StageMsg | (Saved & { from: string; text: string; at: number; activityId?: string }) | (Saved & { from?: undefined; text: string; at: number; system: true });
export type Meet = { date: string; time: string; place: string; lat: number | null; lng: number | null };
/** senderId sent the activity and drives the stages; meetVersion counts published meeting plans (a change resets everyone's answer). */
export type CrewEvent = { id: string; activityId: string | null; meet: Meet; rsvp: Record<string, Rsvp>; chat: ChatMsg[]; createdAt: number;
  senderId?: string; stage?: Stage; meetVersion?: number; meetRsvp?: Record<string, MeetAns | null>;
  /** The sender stepped back: the clock no longer moves this event on; only the sender does, by hand. */
  held?: boolean;
  /** meetSig of the plan last sent to the gang: re-sending it unchanged keeps everyone's answers. */
  sentSig?: string;
  locs?: Record<string, { lat: number; lng: number; at: number }>; reviews?: Record<string, { stars: number; text: string; at: number }> };
/** adminId is the creator (cannot be removed or demoted); admins is everyone who may manage the crew; invite is the link code. */
/** invited: people added who chose to be asked first (users.crew_join_ask); they join only when they accept. */
export type Crew = { id: string; name: string; adminId: string; admins: string[]; invite: string; pic?: string | null; picSig?: string | null; chat: CrewChatMsg[]; members: Member[]; invited?: Member[]; events: CrewEvent[]; createdAt: number };
export type Step = "activity" | "who" | "meet" | "chat";
export type Status = "open" | "cancelled" | "waiting";

const KEY = "mb_crews_v1";
/** In order. Their names, like every label here, are in crewStrings.ts. */
export const STAGES: Stage[] = ["poll", "meet", "go", "rate"];

let crews: Crew[] | null = null;
let loadedAs = ""; // which copy `crews` holds: this device's own, or one account's
const CLOUD_KEY = "mb_crews_v2";
const readList = (key: string): Crew[] => {
  let list: Crew[] = [];
  try { const v = JSON.parse(store.getItem(key) || "[]"); list = Array.isArray(v) ? v : v?.user === S.currentUserId && Array.isArray(v?.rows) ? v.rows : []; } catch { /* unreadable: start empty */ }
  // crews saved before admins and invite links existed
  list.forEach(c => { if (!c.admins) c.admins = [c.adminId]; if (!c.invite && key === KEY) c.invite = makeCode(); if (!c.chat) c.chat = []; });
  return list;
};
export function myCrews(): Crew[] {
  const as = inCloud() ? "cloud:" + S.currentUserId : "device";
  if (!crews || loadedAs !== as) { loadedAs = as; crews = readList(inCloud() ? CLOUD_KEY : KEY); sent = rowsOf(); }
  // Crews are per account on a shared device.
  return crews!.filter(c => c.members.some(m => m.id === meId()));
}
const persist = () => store.setItem(inCloud() ? CLOUD_KEY : KEY, JSON.stringify(inCloud() ? { user: S.currentUserId, rows: crews || [] } : crews || []));
function save() {
  if (inCloud()) { stamp(); queue(changedRows()); }
  persist(); notify(); checkAchievements();
}

// ---- my rows, and which of them changed ----
/** The app's own lines in an activity's chat; crew_messages_add in the migration lists the same ones. */
const FIXED_LINES = /^(פעילות חדשה נפתחה בחבורה|ההצבעה נפתחה|תיאום פגישה|היום נפגשים|הפעילות הסתיימה, אפשר לדרג|הפעילות בוטלה, אף אחד לא מגיע|הפעילות נפתחה מחדש|חזרה לשלב "(הצבעה|תיאום|היפגשות|דירוג)")$/;
const STORED_STAGE: Record<Stage, string> = { poll: "הצבעה", meet: "תיאום", go: "היפגשות", rate: "דירוג" };
const backLine = (st: Stage) => `חזרה לשלב "${STORED_STAGE[st]}"`;
/** Those lines, and the ones the server writes (crew_say in the migration), as they are stored: always in Hebrew. */
const SYS_LINES = new Map([
  ["החבורה נוצרה", "crSysMade"], ["פעילות חדשה נפתחה בחבורה", "crSysNewEvent"], ["ההצבעה נפתחה", "crSysPoll"], ["תיאום פגישה", "crSysMeet"], ["היום נפגשים", "crSysGo"],
  ["הפעילות הסתיימה, אפשר לדרג", "crSysRate"], ["הפעילות בוטלה, אף אחד לא מגיע", "crSysCancelled"], ["הפעילות נפתחה מחדש", "crSysReopened"],
]);
const SYS_NAMED: [string, string][] = [["נשלחה הזמנה ל", "crSysInvited"], ["חבר חדש בחבורה: ", "crSysJoined"], ["חבר הוסר מהחבורה: ", "crSysRemoved"], ["עזיבה: ", "crSysLeft"]];
/** A stored system line in the current language. Only for showing it: the stored text never changes. Unknown text comes back as it is. */
export function sysLine(text: string): string {
  const t = L();
  const fixed = SYS_LINES.get(text);
  if (fixed) return t[fixed];
  const back = STAGES.find(k => text === backLine(k));
  if (back) return t.crSysBack(t.crStage[back]);
  const named = SYS_NAMED.find(([start]) => text.startsWith(start) && text.length > start.length);
  return named ? t[named[1]](bidiIsolate(text.slice(named[0].length))) : text;
}
const iso = (at: number) => new Date(at).toISOString();
const stageId = (c: Crew, m: StageMsg) => {
  const id = [m.eventId, m.stage, ...(m.stage === "meet" ? [m.version || 1] : [])].join(":");
  return c.chat.some(x => x.id === id) ? `${id}:${Date.now().toString(36)}` : id;
};
/** Gives an id to every message this device should send. The rest of the system lines are written by the server. */
function stamp() {
  const me = meId();
  (crews || []).forEach(c => {
    c.chat.forEach(m => { if (!m.id && m.from === me) m.id = "kind" in m ? stageId(c, m) : newId("m"); });
    c.events.forEach(ev => ev.chat.forEach(m => {
      if (m.id) return;
      if (m.type === "system" ? FIXED_LINES.test(m.text) : m.from === me) { m.id = newId("m"); if (m.type === "system") m.own = true; }
    }));
  });
}
type Row = { table: string; row: any };
let sent = new Map<string, string>(); // each of my rows as last saved
function rowMap(): Map<string, Row> {
  const me = meId(); const out = new Map<string, Row>(); const talk: [string, Row][] = [];
  if (!inCloud()) return out;
  (crews || []).forEach(c => {
    if (!c.members.some(m => m.id === me)) return;
    const mine = new Set<string>();
    [...c.events].reverse().forEach(ev => {
      if (!ev.activityId) return; // still choosing: nobody else needs to see it
      if (ev.senderId === me) {
        mine.add(ev.id);
        out.set("event:" + ev.id, { table: "crew_events", row: { id: ev.id, crew_id: c.id, sender_id: me, activity_id: ev.activityId, meet: ev.meet, stage: stageOf(ev), meet_version: ev.meetVersion || 0, held: !!ev.held, sent_sig: ev.sentSig ?? null, created_at: iso(ev.createdAt) } });
      }
      const a = { rsvp: ev.rsvp[me] ?? null, meet_rsvp: ev.meetRsvp?.[me] ?? null, review: ev.reviews?.[me] ?? null };
      if (a.rsvp || a.meet_rsvp || a.review) out.set("answer:" + ev.id, { table: "crew_answers", row: { event_id: ev.id, crew_id: c.id, user_id: me, ...a, meet_version: ev.meetVersion || 0 } });
      ev.chat.forEach(m => {
        if (!m.id || (m.type === "system" ? !m.own : m.from !== me)) return;
        const { type, at, id: _i, got: _g, own: _o, from: _f, text, ...data } = m as any;
        talk.push(["msg:" + m.id, { table: "crew_messages", row: { id: m.id, crew_id: c.id, event_id: ev.id, author: me, kind: type, body: text || "", data, at: iso(at) } }]);
      });
    });
    c.chat.forEach(m => {
      if (!m.id) return;
      if ("kind" in m) {
        if (!mine.has(m.eventId)) return;
        const { kind, at, id: _i, got: _g, own: _o, from: _f, ...data } = m as any;
        out.set("stage:" + m.id, { table: "crew_messages", row: { id: m.id, crew_id: c.id, event_id: null, author: me, kind, body: "", data, at: iso(at) } });
      } else if (m.from === me) talk.push(["msg:" + m.id, { table: "crew_messages", row: { id: m.id, crew_id: c.id, event_id: null, author: me, kind: m.activityId ? "activity" : "text", body: m.text, data: m.activityId ? { activityId: m.activityId } : {}, at: iso(m.at) } }]);
    });
  });
  // events first, then the vote and plan cards, then talk: each needs the one before it to exist
  talk.forEach(([key, r]) => out.set(key, r));
  return out;
}
const rowsOf = () => new Map([...rowMap()].map(([key, r]) => [key, JSON.stringify(r.row)]));
const EVENT_COLS = ["activity_id", "meet", "stage", "meet_version", "held", "sent_sig"];
function changedRows(): Op[] {
  const now = rowMap(); const ops: Op[] = []; const json = new Map<string, string>();
  now.forEach(({ table, row }, key) => {
    const j = JSON.stringify(row); json.set(key, j);
    const before = sent.get(key);
    if (before === j) return;
    if (table === "crew_answers") ops.push({ key, do: "upsert", table, row, on: "event_id,user_id" });
    else if (!before) ops.push(table === "crew_events" ? { key, do: "insert", table, row, fix: EVENT_COLS } : { key, do: "insert", table, row });
    else if (table === "crew_events") ops.push({ key, do: "update", table, id: row.id, set: Object.fromEntries(EVENT_COLS.map(x => [x, row[x]])) });
    else if (row.kind === "stage") ops.push({ key, do: "update", table, id: row.id, set: { data: row.data } });
  });
  // a card taken out by stepping back; not cards that went because I left the crew
  sent.forEach((j, key) => {
    if (now.has(key) || !key.startsWith("stage:")) return;
    const row = JSON.parse(j);
    if (now.has("event:" + row.data.eventId)) ops.unshift({ key, do: "delete", table: "crew_messages", id: row.id });
  });
  sent = json;
  return ops;
}

// ---- what the server says ----
const ms = (t: any) => Date.parse(t) || Date.now();
const saved = (r: any) => ({ id: r.id as string, at: ms(r.at), got: ms(r.created_at) });
const crewMsg = (r: any): CrewChatMsg => r.kind === "stage" ? { ...r.data, kind: "stage", from: r.author || undefined, ...saved(r) }
  : r.kind === "system" ? { text: r.body, system: true, ...saved(r) } : { from: r.author, text: r.body, ...(r.data?.activityId ? { activityId: r.data.activityId } : {}), ...saved(r) };
const eventMsg = (r: any): ChatMsg => r.kind === "system" ? { type: "system", text: r.body, ...saved(r) }
  : { ...(r.data || {}), type: r.kind, from: r.author, ...(r.kind === "text" ? { text: r.body } : {}), ...saved(r) }; // data first: it must not rename the author
/** Replaces my crews with the server's. Objects are kept, so a screen holding one goes on showing the live crew. */
export function applyCrews(list: any[]) {
  myCrews();
  const old = new Map((crews || []).map(c => [c.id, c]));
  crews = list.map(r => {
    const person = (m: any): Member => ({ id: m.id, name: m.name, username: m.username || "", avatar_url: m.avatar_url || null });
    const members = (r.members || []).filter((m: any) => m.state === "in");
    const msgs: any[] = r.messages || []; const before = old.get(r.id);
    const oldEvents = new Map((before?.events || []).map(e => [e.id, e]));
    const events: CrewEvent[] = (r.events || []).map((e: any) => {
      const ans = (r.answers || []).filter((a: any) => a.event_id === e.id);
      const pick = (f: (a: any) => any) => Object.fromEntries(ans.map((a: any) => [a.user_id, f(a)]).filter((x: any) => x[1] != null));
      const was = oldEvents.get(e.id);
      return Object.assign(was || {}, {
        id: e.id, activityId: e.activity_id, meet: e.meet, createdAt: ms(e.created_at), senderId: e.sender_id, stage: e.stage, meetVersion: e.meet_version, held: e.held, sentSig: e.sent_sig ?? undefined,
        rsvp: { ...Object.fromEntries(members.map((m: any) => [m.id, null])), ...pick(a => a.rsvp) },
        meetRsvp: pick(a => (a.meet_version === e.meet_version ? a.meet_rsvp : null)), reviews: pick(a => a.review),
        chat: msgs.filter(m => m.event_id === e.id).map(eventMsg), locs: was?.locs,
      }) as CrewEvent;
    });
    const drafts = (before?.events || []).filter(e => !e.activityId && e.senderId === meId());
    const next: Crew = {
      id: r.id, name: r.name, adminId: r.adminId, admins: members.filter((m: any) => m.admin).map((m: any) => m.id), invite: r.invite || "", pic: r.picSig ? before?.pic : null, picSig: r.picSig ? before?.picSig ?? null : null,
      createdAt: ms(r.createdAt), members: members.map(person), invited: (r.members || []).filter((m: any) => m.state === "invited").map(person),
      chat: msgs.filter(m => !m.event_id).map(crewMsg), events: [...drafts, ...events],
    };
    const c = Object.assign(before || {}, next) as Crew;
    if (r.picSig && (r.picSig !== c.picSig || !c.pic)) loadPic(c, r.picSig);
    return c;
  });
  sent = rowsOf(); persist(); checkAchievements();
}
async function loadPic(c: Crew, sig: string) {
  const { data, error } = await sb.rpc("crew_pic", { p_crew: c.id });
  if (error) return;
  c.pic = (data as any) || null; c.picSig = sig; persist(); notify();
}
/** A new message heard live. False when it needs a full read. */
export function insertCrewMessage(r: any): boolean {
  const c = crewById(r.crew_id);
  if (!c || r.kind === "stage" || r.kind === "system") return false;
  if (r.event_id) {
    const ev = c.events.find(e => e.id === r.event_id); if (!ev) return false;
    ev.chat.push(eventMsg(r)); ev.chat.sort((a, b) => a.at - b.at);
  } else { c.chat.push(crewMsg(r)); c.chat.sort((a, b) => a.at - b.at); }
  persist(); return true;
}
/** Is this row what the device already shows (usually my own change coming back)? */
export function sameCrewRow(table: string, r: any): boolean {
  const c = crewById(r.crew_id); if (!c) return false;
  if (table === "crew_messages") {
    const m = [...c.chat, ...c.events.flatMap(e => e.chat)].find(x => x.id === r.id);
    return !!m && (r.kind !== "stage" || r.author === meId());
  }
  const ev = c.events.find(e => e.id === (r.event_id || r.id)); if (!ev) return false;
  if (table === "crew_events") return r.sender_id === meId() && ev.stage === r.stage && (ev.meetVersion || 0) === r.meet_version && ev.activityId === r.activity_id && !!ev.held === r.held;
  if (table === "crew_answers") return (ev.rsvp[r.user_id] ?? null) === r.rsvp && (ev.meetRsvp?.[r.user_id] ?? null) === (r.meet_version === (ev.meetVersion || 0) ? r.meet_rsvp : null) && !!ev.reviews?.[r.user_id] === !!r.review;
  return false;
}
/** The database does not know crews: what was made meanwhile joins this device's own list. */
export function crewsFallBack() {
  const mine = loadedAs.startsWith("cloud:") ? crews || [] : [];
  const list = [...mine, ...readList(KEY)]; store.setItem(KEY, JSON.stringify(list)); store.removeItem(CLOUD_KEY); crews = null;
}
export function forgetCrews() { crews = null; loadedAs = ""; sent = new Map(); store.removeItem(CLOUD_KEY); }

// ---- crews from before the database, still only on this device ----
/** Made by me on this device and never shared. */
export const localCrews = (): Crew[] => (inCloud() ? readList(KEY).filter(c => c.adminId === meId()) : []);
export const dropLocalCrews = () => { const mine = meId(); store.setItem(KEY, JSON.stringify(readList(KEY).filter(c => c.adminId !== mine))); };
/** Sends them to the friends in them: the crew, the activities I sent with my vote, and what I wrote. */
export function shareLocalCrews() {
  const me = meId();
  localCrews().forEach(old => {
    const c = createCrew(old.name, [...old.members, ...(old.invited || [])].filter(m => m.id !== me));
    if (old.pic) setCrewPic(c, old.pic);
    old.chat.forEach(m => { if (!("kind" in m) && m.from === me) c.chat.push({ from: me, text: m.text, at: m.at, ...(m.activityId ? { activityId: m.activityId } : {}) }); });
    old.events.filter(e => e.activityId && e.senderId === me && isActive(e)).reverse().forEach(e => {
      const ev = newEvent(c); updateEvent(ev, { activityId: e.activityId, meet: e.meet });
    });
  });
  save(); dropLocalCrews(); notify();
}
export const crewById = (id: string) => myCrews().find(c => c.id === id) || null;
export const meId = () => S.currentUserId || "me";
export const isAdminId = (c: Crew, id: string) => c.admins.includes(id);
export const isAdmin = (c: Crew) => isAdminId(c, meId());

/** Mutual accepted follows: I follow them and they follow me. */
export async function loadFriends(): Promise<any[]> {
  if (!S.currentUserId) return [];
  const [{ data: out }, { data: inc }] = await Promise.all([
    sb.from("follows").select("followee_id").eq("follower_id", S.currentUserId).eq("status", "accepted"),
    sb.from("follows").select("follower_id").eq("followee_id", S.currentUserId).eq("status", "accepted"),
  ]);
  const followsMe = new Set(((inc || []) as any[]).map(r => r.follower_id));
  const ids = ((out || []) as any[]).map(r => r.followee_id).filter(id => followsMe.has(id));
  let users: any[] = [];
  if (ids.length) {
    let { data, error }: { data: any[] | null; error: any } = await sb.from("users").select("id, username, display_name, avatar_url, is_private, crew_join_ask").in("id", ids);
    // the column may not be migrated yet: then nobody asks first
    if (error) ({ data } = await sb.from("users").select("id, username, display_name, avatar_url, is_private").in("id", ids));
    users = (data || []) as any[];
  }
  return users;
}

export function memberFrom(u: any): Member {
  return { id: u.id, name: displayNameOf(u) || u.username || "?", username: u.username || "",
    avatar_url: u.is_private ? null : (u.avatar_url || null) };
}

export function createCrew(name: string, friends: any[]): Crew {
  myCrews();
  const me = memberFrom({ ...(S.userProfile || {}), id: meId(), username: S.userProfile?.username || "" });
  const direct = friends.filter(u => !u.crew_join_ask), ask = friends.filter(u => u.crew_join_ask);
  const c: Crew = { id: newId("g"), name: name.trim(), adminId: me.id, admins: [me.id], invite: inCloud() ? "" : makeCode(), chat: [{ text: "החבורה נוצרה", at: Date.now(), system: true }], members: [me, ...direct.map(memberFrom)], invited: ask.map(memberFrom), events: [], createdAt: Date.now() };
  ask.forEach(u => c.chat.push({ text: `נשלחה הזמנה ל${memberFrom(u).name}`, at: Date.now(), system: true }));
  crews!.unshift(c); rpc("create:" + c.id, "crew_create", { p_id: c.id, p_name: c.name, p_users: friends.map(u => u.id) }); save();
  return c;
}
/** Membership is changed by the server's own functions, never by writing rows. */
const rpc = (key: string, fn: string, args: any) => queue([{ key, do: "rpc", fn, args }]);

export function leaveCrew(c: Crew) {
  // Only I leave. If no admin is left, the next member takes over; the last member leaving removes the crew.
  const me = meId();
  rpc("leave:" + c.id, "crew_remove", { p_crew: c.id, p_user: me });
  c.members = c.members.filter(m => m.id !== me);
  c.admins = c.admins.filter(x => x !== me);
  c.events.forEach(ev => { delete ev.rsvp[me]; });
  if (!c.members.length || inCloud()) crews = (crews || []).filter(x => x.id !== c.id);
  else if (!c.admins.length) { c.admins = [c.members[0].id]; c.adminId = c.members[0].id; }
  else if (c.adminId === me) c.adminId = c.admins[0];
  save();
  showNotice({ title: L().crLeft(bidiIsolate(c.name)) });
}

export function newEvent(c: Crew): CrewEvent {
  const rsvp: Record<string, Rsvp> = {};
  c.members.forEach(m => { rsvp[m.id] = null; });
  const ev: CrewEvent = { id: newId("e"), activityId: null,
    meet: { date: isoDay(0), time: "19:00", place: "", lat: null, lng: null }, rsvp,
    chat: [{ type: "system", text: "פעילות חדשה נפתחה בחבורה", at: Date.now() }], createdAt: Date.now(), senderId: meId(), stage: "poll", meetRsvp: {} };
  c.events.unshift(ev); save();
  return ev;
}

export function updateEvent(ev: CrewEvent, patch: { activityId?: string | null; meet?: Partial<Meet> }) {
  if (patch.meet) ev.meet = { ...ev.meet, ...patch.meet };
  if ("activityId" in patch) ev.activityId = patch.activityId ?? null;
  const c = crewOf(ev);
  // the first time an activity is chosen, its poll lands in the crew chat
  if (c && ev.activityId && !c.chat.some(m => "kind" in m && m.kind === "stage" && m.eventId === ev.id)) {
    ev.senderId = ev.senderId || meId(); ev.rsvp[meId()] = "yes";
    postStage(c, ev, "poll");
  }
  save();
}

export function counts(ev: CrewEvent) {
  const v = Object.values(ev.rsvp);
  return { yes: v.filter(x => x === "yes").length, maybe: v.filter(x => x === "maybe").length,
    no: v.filter(x => x === "no").length, none: v.filter(x => x == null).length };
}
export function status(ev: CrewEvent): Status {
  const c = counts(ev);
  if (c.yes + c.maybe > 0) return "open";
  if (c.no > 0) return "cancelled";
  return "waiting";
}

export function post(ev: CrewEvent, msg: NewMsg) {
  ev.chat.push({ at: Date.now(), ...msg } as ChatMsg); save();
}

/** My answer to "מגיעים?". Posts it to the chat and announces a cancel or a reopen. */
export function answer(ev: CrewEvent, v: Exclude<Rsvp, null>) {
  const before = status(ev);
  ev.rsvp[meId()] = v;
  post(ev, { type: "rsvp", from: meId(), value: v });
  const after = status(ev);
  if (before !== after && after === "cancelled") {
    post(ev, { type: "system", text: "הפעילות בוטלה, אף אחד לא מגיע" });
    showNotice({ title: L().crCancelled, body: L().crNobodyAnswered });
  } else if (before === "cancelled" && after === "open") {
    post(ev, { type: "system", text: "הפעילות נפתחה מחדש" });
    showNotice({ title: L().crReopened });
  }
  // everyone said yes: the sender is told it's time to set a place and time. The vote stays open until they send one.
  const c = crewOf(ev);
  if (c && stageOf(ev) === "poll" && isSender(ev) && c.members.every(m => ev.rsvp[m.id] === "yes"))
    showNotice({ title: L().crAllIn, body: L().crAllInBody });
}

// ---- stages ----
export const stageOf = (ev: CrewEvent): Stage => ev.stage || "poll";
export const crewOf = (ev: CrewEvent): Crew | null => (crews || []).find(c => c.events.includes(ev)) || null;
export const isSender = (ev: CrewEvent) => (ev.senderId || "") === meId();
export const stageMsgs = (c: Crew, eventId: string) => c.chat.filter((m): m is StageMsg => "kind" in m && m.kind === "stage" && m.eventId === eventId);
/** The newest stage message of an event: the only one shown in full. */
export const latestStageMsg = (c: Crew, ev: CrewEvent) => stageMsgs(c, ev.id).slice(-1)[0] || null;

/** Who is coming: said yes and, once a plan is published, approved it. */
export function attendees(c: Crew, ev: CrewEvent): Member[] {
  return c.members.filter(m => ev.rsvp[m.id] === "yes" && (!(ev.meetVersion || 0) || ev.meetRsvp?.[m.id] === "ok" || m.id === ev.senderId));
}
const eventStart = (ev: CrewEvent) => new Date(`${ev.meet.date}T${ev.meet.time || "19:00"}`).getTime();
/** An event is over three hours after it starts. */
export const eventOver = (ev: CrewEvent) => meetSet(ev) && (ev.meetVersion || 0) > 0 && Date.now() > eventStart(ev) + 3 * 3600_000;
/** Still moving through the stages (rating and past events are not). */
export const isActive = (ev: CrewEvent) => status(ev) !== "cancelled" && stageOf(ev) !== "rate" && !eventOver(ev);

function freezeSnap(ev: CrewEvent, st: Stage, c: Crew): StageSnap {
  if (st === "poll") return { rsvp: { ...ev.rsvp } };
  if (st === "meet") return { rsvp: { ...ev.rsvp }, meetRsvp: { ...(ev.meetRsvp || {}) } };
  if (st === "go") return { attendees: attendees(c, ev).map(m => m.id) };
  return { reviews: { ...(ev.reviews || {}) } };
}
/** Every stage posts a NEW message; the one before it is frozen with what had been collected. */
function postStage(c: Crew, ev: CrewEvent, stage: Stage, extra: Partial<StageMsg> = {}, byClock = false) {
  const prev = stageMsgs(c, ev.id).slice(-1)[0];
  if (prev && !prev.snap) prev.snap = freezeSnap(ev, prev.stage, c);
  c.chat.push({ kind: "stage", eventId: ev.id, stage, from: byClock ? undefined : meId(), at: Date.now(), ...extra });
  ev.stage = stage;
  ev.chat.push({ type: "system", text: stage === "poll" ? "ההצבעה נפתחה" : stage === "meet" ? "תיאום פגישה" : stage === "go" ? "היום נפגשים" : "הפעילות הסתיימה, אפשר לדרג", at: Date.now() });
}

/**
 * The vote moves on to meeting arrangement only when the sender sends a place and time (publishMeet).
 * Events saved before that rule may sit on an empty meeting stage: put them back on the vote.
 */
function unstickEmptyMeet(c: Crew, ev: CrewEvent): boolean {
  if (stageOf(ev) !== "meet" || (ev.meetVersion || 0) > 0) return false;
  const msgs = stageMsgs(c, ev.id);
  const last = msgs[msgs.length - 1];
  if (last && last.stage === "meet" && !last.meet) c.chat.splice(c.chat.indexOf(last), 1);
  const prev = stageMsgs(c, ev.id).slice(-1)[0];
  if (prev && prev.stage === "poll") delete prev.snap;
  ev.stage = "poll";
  return true;
}
/**
 * Going back reopens the stage's own card where it is in the chat instead of posting a new one:
 * the cards of the stages after it are taken out (they'll come again when the event moves on), and the card is live again.
 */
function reopenStage(c: Crew, ev: CrewEvent, st: Stage, extra: Partial<StageMsg> = {}) {
  const msgs = stageMsgs(c, ev.id);
  const target = msgs.filter(m => m.stage === st).slice(-1)[0];
  if (!target) { postStage(c, ev, st, extra); return; }
  msgs.slice(msgs.indexOf(target) + 1).forEach(m => c.chat.splice(c.chat.indexOf(m), 1));
  delete target.snap;
  Object.assign(target, extra);
  ev.stage = st;
  ev.chat.push({ type: "system", text: backLine(st), at: Date.now() });
}
/** The sender publishes (or changes) the place and time: a new message, and everyone answers again. */
export function publishMeet(ev: CrewEvent) {
  const c = crewOf(ev);
  const returning = canGoBackTo(ev, "meet");
  if (!c || !isSender(ev) || !meetSet(ev) || (stageOf(ev) !== "poll" && stageOf(ev) !== "meet" && !returning)) return;
  // re-sending the same plan (after stepping back to the vote) keeps everyone's answers; a changed plan asks again
  const lastPlan = stageMsgs(c, ev.id).filter(m => m.stage === "meet" && m.meet).slice(-1)[0];
  const sentSig = ev.sentSig ?? (lastPlan ? [lastPlan.meet!.date, lastPlan.meet!.time, lastPlan.meet!.place, lastPlan.meet!.lat, lastPlan.meet!.lng].join("|") : null);
  const same = sentSig === meetSig(ev);
  ev.sentSig = meetSig(ev);
  // sent from a later stage, the gang goes back to תיאום and stays there until the sender moves on
  ev.held = returning;
  if (!same || !(ev.meetVersion || 0)) {
    ev.meetVersion = (ev.meetVersion || 0) + 1;
    ev.meetRsvp = { [meId()]: "ok" };
  }
  if (returning) reopenStage(c, ev, "meet", { version: ev.meetVersion, meet: { ...ev.meet } });
  else postStage(c, ev, "meet", { version: ev.meetVersion, meet: { ...ev.meet } });
  showNotice({ title: !same && (ev.meetVersion || 0) > 1 ? L().crPlanChanged : L().crPlanSet, body: meetLine(ev) });
  save();
}
/** My answer on the published plan. Cancelling counts as "not coming". */
export function answerMeet(ev: CrewEvent, v: MeetAns) {
  const before = status(ev);
  ev.meetRsvp = { ...(ev.meetRsvp || {}), [meId()]: v };
  if (v === "cancel") ev.rsvp[meId()] = "no";
  if (v === "ok" && ev.rsvp[meId()] !== "yes") ev.rsvp[meId()] = "yes";
  const after = status(ev);
  if (before !== after && after === "cancelled") showNotice({ title: L().crCancelled, body: L().crNobodyComing });
  save();
  // the last approval on event day moves it on to meeting up
  const c = crewOf(ev);
  if (c && after !== "cancelled" && readyToGo(c, ev)) syncStages(c);
}
/**
 * The published plan is approved when everyone still coming (said yes or maybe on the vote) has answered it
 * with "אישור הגעה" or "ביטול הגעה". "הזמן או המקום לא נוח" is not an approval: the sender should change the plan.
 */
export function meetApproved(c: Crew, ev: CrewEvent) {
  if (!(ev.meetVersion || 0)) return false;
  const ans = ev.meetRsvp || {};
  const coming = c.members.filter(m => ev.rsvp[m.id] === "yes" || ev.rsvp[m.id] === "maybe" || ans[m.id] != null);
  return coming.every(m => ans[m.id] === "ok" || ans[m.id] === "cancel");
}
/** Event day moves on to meeting up once the plan is approved, or anyway when the meeting time comes, so it never sticks. */
function readyToGo(c: Crew, ev: CrewEvent) {
  return !ev.held && stageOf(ev) === "meet" && (ev.meetVersion || 0) > 0 && ev.meet.date === isoDay(0) && (meetApproved(c, ev) || Date.now() >= eventStart(ev));
}
/** Event day: on to meeting up (also by hand from the sender). */
export function startGo(c: Crew, ev: CrewEvent, byClock = false) {
  if (stageOf(ev) === "go" || stageOf(ev) === "rate") return;
  ev.held = false;
  postStage(c, ev, "go", {}, byClock);
  if (!byClock) showNotice({ title: L().crStageName.go, body: eventTitle(ev) });
  save();
}
/** After the event: rating (also by hand from the sender). */
export function startRate(c: Crew, ev: CrewEvent, byClock = false) {
  if (stageOf(ev) === "rate") return;
  ev.held = false;
  postStage(c, ev, "rate", {}, byClock);
  if (!byClock) showNotice({ title: L().crCanRate, body: eventTitle(ev) });
  save();
}
/** Steps a stage the event has passed that the sender can reopen (a plan must exist to reopen תיאום). */
export function canGoBackTo(ev: CrewEvent, st: Stage) {
  return isSender(ev) && status(ev) !== "cancelled" && STAGES.indexOf(st) < STAGES.indexOf(stageOf(ev)) && (st !== "meet" || (ev.meetVersion || 0) > 0);
}
/** The sender reopens an earlier stage: its card in the chat is live again, every answer kept, and the clock holds off until the sender moves on. */
export function goBackTo(c: Crew, ev: CrewEvent, st: Stage) {
  if (!canGoBackTo(ev, st)) return;
  reopenStage(c, ev, st, st === "meet" ? { version: ev.meetVersion, meet: { ...ev.meet } } : {});
  ev.held = true;
  showNotice({ title: L().crSysBack(L().crStage[st]), body: eventTitle(ev) });
  save();
}
/**
 * Steps ahead the sender can jump to. Leaving the vote still needs a sent plan: תיאום itself opens the editor,
 * and היפגשות / דירוג are open only once a plan has been sent.
 */
export function canSkipTo(ev: CrewEvent, st: Stage) {
  return isSender(ev) && status(ev) !== "cancelled" && STAGES.indexOf(st) > STAGES.indexOf(stageOf(ev)) && (st === "meet" || (ev.meetVersion || 0) > 0);
}
/** The sender jumps ahead to a later stage at once, passing through the ones between so each has its card. */
export function skipTo(c: Crew, ev: CrewEvent, st: Stage) {
  if (st === "meet" || !canSkipTo(ev, st)) return;
  if (stageOf(ev) === "poll") publishMeet(ev);
  if (st === "go" || st === "rate") startGo(c, ev);
  if (st === "rate") startRate(c, ev);
}
/** Moves events along by the clock: event day starts meeting up, three hours after the start opens rating. */
export function syncStages(c: Crew) {
  if (inCloud()) { advanceCloud(c); return; }
  if (c.events.map(ev => unstickEmptyMeet(c, ev)).some(Boolean)) save();
  c.events.forEach(ev => {
    if (!ev.activityId || status(ev) === "cancelled" || ev.held) return;
    const st = stageOf(ev);
    if (eventOver(ev) && st !== "rate") { if (st === "poll" || st === "meet") startGo(c, ev, true); startRate(c, ev, true); }
    else if (readyToGo(c, ev)) startGo(c, ev, true);
  });
}
const asked = new Map<string, number>();
/** Shared crews: any member's app may notice the time has come; the server checks it and moves the event on, once for everyone. */
function advanceCloud(c: Crew) {
  c.events.forEach(ev => {
    if (!ev.activityId || status(ev) === "cancelled" || ev.held || !(ev.meetVersion || 0)) return;
    const next: Stage | null = eventOver(ev) && stageOf(ev) === "go" ? "rate" : readyToGo(c, ev) || (eventOver(ev) && stageOf(ev) === "meet") ? "go" : null;
    if (!next) return;
    const key = `advance:${ev.id}:${next}`;
    if (Date.now() - (asked.get(key) || 0) < 60_000) return;
    asked.set(key, Date.now()); rpc(key, "crew_advance", { p_event: ev.id, p_stage: next });
  });
}
/** Live location while meeting up. It stays on this device: nobody else sees it, so only my own point is on the map. */
export function shareLoc(ev: CrewEvent, loc: { lat: number; lng: number } | null) {
  ev.locs = { ...(ev.locs || {}) };
  if (loc) ev.locs[meId()] = { lat: loc.lat, lng: loc.lng, at: Date.now() }; else delete ev.locs[meId()];
  save();
}
/** A rating from someone who came. It lands on the activity's own page (activity_reviews), not in the crew. */
export async function submitReview(ev: CrewEvent, stars: number, text: string) {
  const body = text.trim().slice(0, 100);
  ev.reviews = { ...(ev.reviews || {}), [meId()]: { stars, text: body, at: Date.now() } };
  save();
  if (S.currentUserId && ev.activityId) {
    try {
      const { error } = await sb.from("activity_reviews").upsert({ activity_id: ev.activityId, user_id: S.currentUserId, rating: stars, body: body || null, is_anonymous: false }, { onConflict: "activity_id,user_id" });
      if (error) throw error;
      S.socialFactsCache = null;
      showNotice({ title: L().crRateAdded });
    } catch { showNotice({ title: L().crRateOnlyCrew }); }
  }
}

// ---- display helpers ----
export const eventActivity = (ev: CrewEvent) => (ev.activityId ? activityById(ev.activityId) : null);
export const eventTitle = (ev: CrewEvent) => eventActivity(ev)?.title || L().crNewActivity;
export const meetSet = (ev: CrewEvent) => !!(ev.meet.place || ev.meet.lat != null);
export const meetSig = (ev: CrewEvent) => [ev.meet.date, ev.meet.time, ev.meet.place, ev.meet.lat, ev.meet.lng].join("|");
export function isoDay(offset: number) {
  const d = new Date(); d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
/** For dates and times here. Arabic keeps 0-9, like the meeting times and counts beside them. */
const localeTag = () => (S.lang === "ar" ? "ar-IL-u-nu-latn" : LOCALE_TAG[S.lang]);
/** When a message was sent: "19:05". */
export const clockText = (at: number) => new Date(at).toLocaleTimeString(localeTag(), { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const shortDate = (at: number) => new Date(at).toLocaleDateString(localeTag(), { day: "numeric", month: "numeric" });
export const monthTitle = (d: Date) => d.toLocaleDateString(localeTag(), { month: "long", year: "numeric" });
/** The day's name alone, on a chip; Russian writes it in lower case. */
export function weekdayText(iso: string) {
  const d = new Date(iso + "T12:00").toLocaleDateString(localeTag(), { weekday: "long" });
  return d.charAt(0).toUpperCase() + d.slice(1);
}
export function dayText(iso: string) {
  try { return new Date(iso + "T12:00").toLocaleDateString(localeTag(), { weekday: "long", day: "numeric", month: "numeric" }); }
  catch { return iso; }
}
const planText = (m: Pick<Meet, "date" | "time" | "place">) => [dayText(m.date), m.time ? L().crAt(m.time) : "", m.place].filter(Boolean).join(" · ");
export const meetLine = (ev: CrewEvent) => planText(ev.meet);
/** An old "meet" message keeps its line as it was written; its sig (meetSig) has the same facts, so it can follow the language. */
export function meetMsgLine(m: { line: string; sig: string }) {
  const [date, time, ...rest] = (m.sig || "").split("|");
  return /^\d{4}-\d\d-\d\d$/.test(date) && rest.length >= 3 ? planText({ date, time, place: rest.slice(0, -2).join("|") }) : m.line;
}
export function stepDone(ev: CrewEvent, k: Step) {
  if (k === "activity") return !!ev.activityId;
  if (k === "meet") return meetSet(ev);
  if (k === "who") return ev.rsvp[meId()] != null;
  return ev.chat.some(m => m.type === "text" && m.from === meId());
}
export function meetCenter(ev: CrewEvent): { lat: number; lng: number } {
  if (ev.meet.lat != null && ev.meet.lng != null) return { lat: ev.meet.lat, lng: ev.meet.lng };
  const a = eventActivity(ev);
  if (a && a.lat != null && a.lng != null) return { lat: a.lat, lng: a.lng };
  return { lat: 31.7784, lng: 35.2066 };
}


// ---- crew search (Social screen) ----
export function searchCrews(q: string): Crew[] {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  return myCrews().filter(c => c.name.toLowerCase().includes(t) || c.members.some(m => m.name.toLowerCase().includes(t)));
}

// ---- admins: add, remove, promote, and the invite link ----
function makeCode() {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 8; i++) out += abc[Math.floor(Math.random() * abc.length)];
  return out;
}
const sysAll = (c: Crew, text: string) => {
  c.chat.push({ text, at: Date.now(), system: true });
  c.events.forEach(ev => ev.chat.push({ type: "system", text, at: Date.now() }));
};

/** Mutual friends who are not in the crew yet. */
export async function friendsToAdd(c: Crew) {
  const users = await loadFriends();
  return users.filter(u => !c.members.some(m => m.id === u.id));
}
export function addMembers(c: Crew, users: any[]) {
  if (!isAdmin(c) || !users.length) return;
  rpc("add:" + c.id + ":" + users.map(u => u.id).join(), "crew_add", { p_crew: c.id, p_users: users.map(u => u.id) });
  users.forEach(u => {
    const m = memberFrom(u);
    if (c.members.some(x => x.id === m.id)) return;
    if (u.crew_join_ask) {
      if (!(c.invited || []).some(x => x.id === m.id)) { c.invited = [...(c.invited || []), m]; sysAll(c, `נשלחה הזמנה ל${m.name}`); }
      return;
    }
    c.members.push(m);
    c.events.forEach(ev => { ev.rsvp[m.id] = null; });
    sysAll(c, `חבר חדש בחבורה: ${m.name}`);
  });
  save();
}
export function removeMember(c: Crew, id: string) {
  if (!isAdmin(c) || id === c.adminId || id === meId()) return;
  const m = c.members.find(x => x.id === id);
  if (!m) return;
  rpc(`remove:${c.id}:${id}`, "crew_remove", { p_crew: c.id, p_user: id });
  c.members = c.members.filter(x => x.id !== id);
  c.admins = c.admins.filter(x => x !== id);
  c.events.forEach(ev => { delete ev.rsvp[id]; });
  sysAll(c, `חבר הוסר מהחבורה: ${m.name}`);
  save();
}
export function setAdmin(c: Crew, id: string, on: boolean) {
  if (!isAdmin(c) || id === c.adminId) return;
  rpc(`admin:${c.id}:${id}`, "crew_set_admin", { p_crew: c.id, p_user: id, p_on: on });
  c.admins = on ? [...new Set([...c.admins, id])] : c.admins.filter(x => x !== id);
  save();
}
export function renameCrew(c: Crew, name: string) {
  if (!isAdmin(c) || !name.trim()) return;
  c.name = name.trim(); edited(c); save();
}
const edited = (c: Crew) => rpc("edit:" + c.id, "crew_edit", { p_crew: c.id, p_name: c.name, p_pic: c.pic || null });

export const INVITE_BASE = "https://eitanosh2.github.io/ma-byam_1.0/";
export const inviteLink = (c: Crew) => withSharer(`${INVITE_BASE}?crew=${c.invite}`);
export const inviteMessage = (c: Crew) => L().crInviteMsg(bidiIsolate(c.name), inviteLink(c)) as string;
/** A new code: the old link stops working. */
export function resetInvite(c: Crew) {
  if (!isAdmin(c)) return;
  c.invite = inCloud() ? "" : makeCode(); // shared crews get theirs from the server
  rpc("invite:" + c.id, "crew_new_invite", { p_crew: c.id }); save();
}

// ---- asked first: invites waiting for my answer ----
/** Crews that added me while I asked to be asked first. */
export function myCrewInvites(): Crew[] { myCrews(); return (crews || []).filter(c => (c.invited || []).some(m => m.id === meId())); }
export function answerCrewInvite(c: Crew, accept: boolean) {
  const me = (c.invited || []).find(m => m.id === meId());
  if (!me) return;
  if (accept) rpc("accept:" + c.id, "crew_accept", { p_crew: c.id }); else rpc("leave:" + c.id, "crew_remove", { p_crew: c.id, p_user: me.id });
  c.invited = (c.invited || []).filter(m => m.id !== me.id);
  if (accept) {
    c.members.push(me);
    c.events.forEach(ev => { ev.rsvp[me.id] = null; });
    sysAll(c, `חבר חדש בחבורה: ${me.name}`);
  }
  save();
  if (accept) go("crew", { crewId: c.id }); else showNotice({ title: L().crDeclined(bidiIsolate(c.name)) });
}
/** An admin takes back an invite nobody answered. */
export function cancelCrewInvite(c: Crew, id: string) {
  if (!isAdmin(c)) return;
  rpc(`remove:${c.id}:${id}`, "crew_remove", { p_crew: c.id, p_user: id });
  c.invited = (c.invited || []).filter(m => m.id !== id); save();
}

// ---- joining by link ----
let pending: string | null = null;
export const pendingInvite = () => pending;
export function setPendingInvite(code: string | null) { pending = code; notify(); }
export type CrewPeek = { id: string; name: string; pic: string | null; members: number; mine: boolean };
/** The crew behind a link code: name, picture and size, and nothing else until joining. Null when the link is no good. */
export async function crewByInvite(code: string): Promise<CrewPeek | null> {
  if (inCloud()) {
    const { data, error } = await sb.rpc("crew_peek", { p_code: code });
    if (!error) return (data as any) || null;
    if (error.code !== "PGRST202") throw error;
  }
  const c = readList(KEY).find(x => x.invite === code);
  return c ? { id: c.id, name: c.name, pic: c.pic || null, members: c.members.length, mine: c.members.some(m => m.id === meId()) } : null;
}
/** Joins by link; resolves to the crew's id. */
export async function joinByCode(code: string): Promise<string | null> {
  if (inCloud()) {
    const { data, error } = await sb.rpc("crew_join", { p_code: code });
    if (error) throw error;
    await pull();
    return (data as any) || null;
  }
  myCrews();
  const c = (crews || []).find(x => x.invite === code);
  if (!c) return null;
  if (!c.members.some(m => m.id === meId())) {
    c.invited = (c.invited || []).filter(m => m.id !== meId());
    const me = memberFrom({ ...(S.userProfile || {}), id: meId(), username: S.userProfile?.username || "" });
    c.members.push(me);
    c.events.forEach(ev => { ev.rsvp[me.id] = null; });
    sysAll(c, `חבר חדש בחבורה: ${me.name}`);
    save();
  }
  return c.id;
}

/** Sends an activity into the crew's general chat, with an optional note. */
export function sendActivityToCrew(c: Crew, activityId: string, note = "") {
  c.chat.push({ from: meId(), text: note.trim(), at: Date.now(), activityId });
  // a live event of this activity in the crew is reused; otherwise a new one opens with its poll right away
  if (!c.events.some(e => e.activityId === activityId && isActive(e))) {
    const ev = newEvent(c);
    ev.activityId = activityId; ev.senderId = meId(); ev.rsvp[meId()] = "yes";
    postStage(c, ev, "poll");
  }
  save();
}

/** A message in the crew's general chat. */
export function postCrewChat(c: Crew, text: string) {
  const t = text.trim();
  if (!t) return;
  c.chat.push({ from: meId(), text: t, at: Date.now() }); save();
}

/** Admins only: the crew's picture (a small data URL kept with the crew), or null to remove it. */
export function setCrewPic(c: Crew, pic: string | null) {
  if (!isAdmin(c)) return;
  if (pic && pic.length > 600_000) { showNotice({ title: L().crPicTooBig }); return; }
  c.pic = pic; c.picSig = null; edited(c); save();
}

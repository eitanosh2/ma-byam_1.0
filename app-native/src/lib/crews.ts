// Crews (חבורות), ported from the sandbox prototype (ma-byam_sandbox/index.html, "SANDBOX PROTOTYPE — groups").
//
// A crew has members (mutual friends only) and activities ("events"). Each event has four steps that can be
// visited in any order: the activity, who's coming, time and meeting point, and chat.
// Status rule (owner's): once answers come in, an event with nobody on "yes" or "maybe" is cancelled;
// one yes or maybe keeps it open, and reopens a cancelled one.
//
// Storage: this device only (store key mb_crews_v1). Nothing reaches the database yet; with a backend this
// becomes crews / crew_members / crew_events / crew_rsvps / crew_messages tables behind RLS.
// Map bubbles stand around the meeting point, never anyone's real location.
import { S, notify, showNotice, activityById, checkAchievements, go } from "./app";
import { sb } from "./supabase";
import { store } from "./storage";
import { displayNameOf } from "./format";

export type Rsvp = "yes" | "maybe" | "no" | null;
export type Member = { id: string; name: string; username: string; avatar_url: string | null };
export type ChatMsg =
  | { type: "system"; text: string; at: number }
  | { type: "text"; from: string; text: string; at: number }
  | { type: "rsvp"; from: string; value: Exclude<Rsvp, null>; at: number }
  | { type: "activity"; from: string; activityId: string; at: number }
  | { type: "meet"; from: string; line: string; lat: number | null; lng: number | null; sig: string; at: number };
type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type NewMsg = DistOmit<ChatMsg, "at">;
/** The crew's general chat, separate from each activity's chat. */
/** The four stages of an activity in a crew. Each one posts its own new message in the crew chat; older ones shrink. */
export type Stage = "poll" | "meet" | "go" | "rate";
export type MeetAns = "ok" | "cancel" | "bad";
export type StageSnap = { rsvp?: Record<string, Rsvp>; meetRsvp?: Record<string, MeetAns | null>; attendees?: string[]; reviews?: Record<string, { stars: number; text: string; at: number }> };
export type StageMsg = { kind: "stage"; eventId: string; stage: Stage; from?: string; at: number; version?: number; meet?: Meet; snap?: StageSnap };
export type CrewChatMsg = StageMsg | { from: string; text: string; at: number; activityId?: string } | { from?: undefined; text: string; at: number; system: true };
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
export type Crew = { id: string; name: string; adminId: string; admins: string[]; invite: string; pic?: string | null; chat: CrewChatMsg[]; members: Member[]; invited?: Member[]; events: CrewEvent[]; createdAt: number };
export type Step = "activity" | "who" | "meet" | "chat";
export type Status = "open" | "cancelled" | "waiting";

const KEY = "mb_crews_v1";
export const STAGES: [Stage, string][] = [["poll", "הצבעה"], ["meet", "תיאום"], ["go", "היפגשות"], ["rate", "דירוג"]];
export const MEET_LABEL = { ok: "אישור הגעה", cancel: "ביטול הגעה", bad: "הזמן או המקום לא נוח" } as const;
export const STEPS: [Step, string][] = [["activity", "הפעילות"], ["who", "מי מגיע"], ["meet", "מתי ואיפה"], ["chat", "צ׳אט"]];
export const RSVP_LABEL = { yes: "אגיע", maybe: "אולי", no: "לא אגיע" } as const;
export const STATUS_LABEL: Record<Status, string> = { open: "פתוח", cancelled: "בוטל", waiting: "מחכים לתשובות" };

let crews: Crew[] | null = null;
export function myCrews(): Crew[] {
  if (!crews) {
    try { const v = JSON.parse(store.getItem(KEY) || "[]"); crews = Array.isArray(v) ? v : []; } catch { crews = []; }
    // crews saved before admins and invite links existed
    crews!.forEach(c => { if (!c.admins) c.admins = [c.adminId]; if (!c.invite) c.invite = makeCode(); if (!c.chat) c.chat = []; });
  }
  // Crews are per account on a shared device.
  return crews!.filter(c => c.members.some(m => m.id === meId()));
}
function save() { store.setItem(KEY, JSON.stringify(crews || [])); notify(); checkAchievements(); }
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
  const c: Crew = { id: "g" + Date.now().toString(36), name: name.trim(), adminId: me.id, admins: [me.id], invite: makeCode(), chat: [{ text: "החבורה נוצרה", at: Date.now(), system: true }], members: [me, ...direct.map(memberFrom)], invited: ask.map(memberFrom), events: [], createdAt: Date.now() };
  ask.forEach(u => c.chat.push({ text: `נשלחה הזמנה ל${memberFrom(u).name}`, at: Date.now(), system: true }));
  crews!.unshift(c); save();
  return c;
}

export function leaveCrew(c: Crew) {
  // Only I leave. If no admin is left, the next member takes over; the last member leaving removes the crew.
  // With a backend: delete my membership row and tell the others in the chat.
  const me = meId();
  c.members = c.members.filter(m => m.id !== me);
  c.admins = c.admins.filter(x => x !== me);
  c.events.forEach(ev => { delete ev.rsvp[me]; });
  if (!c.members.length) crews = (crews || []).filter(x => x.id !== c.id);
  else if (!c.admins.length) { c.admins = [c.members[0].id]; c.adminId = c.members[0].id; }
  else if (c.adminId === me) c.adminId = c.admins[0];
  save();
  showNotice({ title: `עזבת את "${c.name}"` });
}

export function newEvent(c: Crew): CrewEvent {
  const rsvp: Record<string, Rsvp> = {};
  c.members.forEach(m => { rsvp[m.id] = null; });
  const ev: CrewEvent = { id: "e" + Date.now().toString(36), activityId: null,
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
    showNotice({ title: "הפעילות בוטלה", body: "אף אחד לא ענה \"אגיע\" או \"אולי\"." });
  } else if (before === "cancelled" && after === "open") {
    post(ev, { type: "system", text: "הפעילות נפתחה מחדש" });
    showNotice({ title: "הפעילות נפתחה מחדש" });
  }
  // everyone said yes: the sender is told it's time to set a place and time. The vote stays open until they send one.
  const c = crewOf(ev);
  if (c && stageOf(ev) === "poll" && isSender(ev) && c.members.every(m => ev.rsvp[m.id] === "yes"))
    showNotice({ title: "כולם מגיעים!", body: "אפשר לקבוע מקום ושעה." });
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
function postStage(c: Crew, ev: CrewEvent, stage: Stage, extra: Partial<StageMsg> = {}) {
  const prev = stageMsgs(c, ev.id).slice(-1)[0];
  if (prev && !prev.snap) prev.snap = freezeSnap(ev, prev.stage, c);
  c.chat.push({ kind: "stage", eventId: ev.id, stage, from: meId(), at: Date.now(), ...extra });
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
  ev.chat.push({ type: "system", text: `חזרה לשלב "${STAGES.find(x => x[0] === st)![1]}"`, at: Date.now() });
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
  showNotice({ title: !same && (ev.meetVersion || 0) > 1 ? "המקום או הזמן שונו" : "נקבעו מקום ושעה", body: meetLine(ev) });
  save();
}
/** My answer on the published plan. Cancelling counts as "not coming". */
export function answerMeet(ev: CrewEvent, v: MeetAns) {
  const before = status(ev);
  ev.meetRsvp = { ...(ev.meetRsvp || {}), [meId()]: v };
  if (v === "cancel") ev.rsvp[meId()] = "no";
  if (v === "ok" && ev.rsvp[meId()] !== "yes") ev.rsvp[meId()] = "yes";
  const after = status(ev);
  if (before !== after && after === "cancelled") showNotice({ title: "הפעילות בוטלה", body: "אף אחד לא מגיע." });
  save();
  // the last approval on event day moves it on to meeting up
  const c = crewOf(ev);
  if (c && after !== "cancelled" && readyToGo(c, ev)) startGo(c, ev);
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
export function startGo(c: Crew, ev: CrewEvent) {
  if (stageOf(ev) === "go" || stageOf(ev) === "rate") return;
  ev.held = false;
  postStage(c, ev, "go", {});
  showNotice({ title: "היום נפגשים", body: eventTitle(ev) });
  save();
}
/** After the event: rating (also by hand from the sender). */
export function startRate(c: Crew, ev: CrewEvent) {
  if (stageOf(ev) === "rate") return;
  ev.held = false;
  postStage(c, ev, "rate", {});
  showNotice({ title: "אפשר לדרג", body: eventTitle(ev) });
  save();
}
/** Steps a stage the event has passed that the sender can reopen (a plan must exist to reopen תיאום). */
export function canGoBackTo(ev: CrewEvent, st: Stage) {
  const order = STAGES.map(x => x[0]);
  return isSender(ev) && status(ev) !== "cancelled" && order.indexOf(st) < order.indexOf(stageOf(ev)) && (st !== "meet" || (ev.meetVersion || 0) > 0);
}
/** The sender reopens an earlier stage: its card in the chat is live again, every answer kept, and the clock holds off until the sender moves on. */
export function goBackTo(c: Crew, ev: CrewEvent, st: Stage) {
  if (!canGoBackTo(ev, st)) return;
  reopenStage(c, ev, st, st === "meet" ? { version: ev.meetVersion, meet: { ...ev.meet } } : {});
  ev.held = true;
  showNotice({ title: `חזרה לשלב "${STAGES.find(x => x[0] === st)![1]}"`, body: eventTitle(ev) });
  save();
}
/**
 * Steps ahead the sender can jump to. Leaving the vote still needs a sent plan: תיאום itself opens the editor,
 * and היפגשות / דירוג are open only once a plan has been sent.
 */
export function canSkipTo(ev: CrewEvent, st: Stage) {
  const order = STAGES.map(x => x[0]);
  return isSender(ev) && status(ev) !== "cancelled" && order.indexOf(st) > order.indexOf(stageOf(ev)) && (st === "meet" || (ev.meetVersion || 0) > 0);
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
  if (c.events.map(ev => unstickEmptyMeet(c, ev)).some(Boolean)) save();
  c.events.forEach(ev => {
    if (!ev.activityId || status(ev) === "cancelled" || ev.held) return;
    const st = stageOf(ev);
    if (eventOver(ev) && st !== "rate") { if (st === "poll" || st === "meet") startGo(c, ev); startRate(c, ev); }
    else if (readyToGo(c, ev)) startGo(c, ev);
  });
}
/** Live location while meeting up. On this device only until crews have a backend, so others appear when their device shares. */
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
      showNotice({ title: "הדירוג נוסף לדף הפעילות" });
    } catch { showNotice({ title: "הדירוג נשמר בחבורה, אבל לא עלה לדף הפעילות" }); }
  }
}

// ---- display helpers ----
export const eventActivity = (ev: CrewEvent) => (ev.activityId ? activityById(ev.activityId) : null);
export const eventTitle = (ev: CrewEvent) => eventActivity(ev)?.title || "פעילות חדשה";
export const meetSet = (ev: CrewEvent) => !!(ev.meet.place || ev.meet.lat != null);
export const meetSig = (ev: CrewEvent) => [ev.meet.date, ev.meet.time, ev.meet.place, ev.meet.lat, ev.meet.lng].join("|");
export function isoDay(offset: number) {
  const d = new Date(); d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function dayText(iso: string) {
  try { return new Date(iso + "T12:00").toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "numeric" }); }
  catch { return iso; }
}
/** "פעילות אחת" / "3 פעילויות" */
export const actsText = (n: number, tail = "") => (n === 1 ? `פעילות אחת${tail}` : `${n} פעילויות${tail ? tail.replace("ת", "ות") : ""}`);
export function meetLine(ev: CrewEvent) {
  return [dayText(ev.meet.date), ev.meet.time ? `ב־${ev.meet.time}` : "", ev.meet.place].filter(Boolean).join(" · ");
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
  if (!isAdmin(c)) return;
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
  c.members = c.members.filter(x => x.id !== id);
  c.admins = c.admins.filter(x => x !== id);
  c.events.forEach(ev => { delete ev.rsvp[id]; });
  sysAll(c, `חבר הוסר מהחבורה: ${m.name}`);
  save();
}
export function setAdmin(c: Crew, id: string, on: boolean) {
  if (!isAdmin(c) || id === c.adminId) return;
  c.admins = on ? [...new Set([...c.admins, id])] : c.admins.filter(x => x !== id);
  save();
}
export function renameCrew(c: Crew, name: string) {
  if (!isAdmin(c) || !name.trim()) return;
  c.name = name.trim(); save();
}

export const INVITE_BASE = "https://noarappproject.github.io/ma-byam_1.0/";
export const inviteLink = (c: Crew) => `${INVITE_BASE}?crew=${c.invite}`;
export const inviteMessage = (c: Crew) => `הזמנה לחבורה "${c.name}" במה בי״ם:
${inviteLink(c)}`;
/** A new code: the old link stops working. */
export function resetInvite(c: Crew) { if (isAdmin(c)) { c.invite = makeCode(); save(); } }

// ---- asked first: invites waiting for my answer ----
/** Crews that added me while I asked to be asked first. */
export function myCrewInvites(): Crew[] { myCrews(); return (crews || []).filter(c => (c.invited || []).some(m => m.id === meId())); }
export function answerCrewInvite(c: Crew, accept: boolean) {
  const me = (c.invited || []).find(m => m.id === meId());
  if (!me) return;
  c.invited = (c.invited || []).filter(m => m.id !== me.id);
  if (accept) {
    c.members.push(me);
    c.events.forEach(ev => { ev.rsvp[me.id] = null; });
    sysAll(c, `חבר חדש בחבורה: ${me.name}`);
  }
  save();
  if (accept) go("crew", { crewId: c.id }); else showNotice({ title: `ההזמנה ל"${c.name}" נדחתה` });
}
/** An admin takes back an invite nobody answered. */
export function cancelCrewInvite(c: Crew, id: string) {
  if (!isAdmin(c)) return;
  c.invited = (c.invited || []).filter(m => m.id !== id); save();
}

// ---- joining by link ----
let pending: string | null = null;
export const pendingInvite = () => pending;
export function setPendingInvite(code: string | null) { pending = code; notify(); }
/** The crew behind a link code, if this device knows it. */
export function crewByInvite(code: string): Crew | null { myCrews(); return (crews || []).find(c => c.invite === code) || null; }
export function joinByCode(code: string): "joined" | "already" | "unknown" {
  const c = crewByInvite(code);
  if (!c) return "unknown";
  if (c.members.some(m => m.id === meId())) return "already";
  c.invited = (c.invited || []).filter(m => m.id !== meId());
  const me = memberFrom({ ...(S.userProfile || {}), id: meId(), username: S.userProfile?.username || "" });
  c.members.push(me);
  c.events.forEach(ev => { ev.rsvp[me.id] = null; });
  sysAll(c, `חבר חדש בחבורה: ${me.name}`);
  save();
  return "joined";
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
  c.pic = pic; save();
}

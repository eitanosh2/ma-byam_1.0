// Keeps crews and chats on this device and in the database in step.
//
// The app edits its local copy at once (crews.ts, chats.ts); what changed goes into an outbox kept on the device, sent in
// order. The server's state (crew_state()) replaces the local copy only while the outbox is empty, so a read can never undo
// an unsent change. A change the server refuses is dropped, and the next read shows the truth.
// News arrives over Realtime; a slow read backs it up, and none run while the app is in the background.
//
// When the database has no crew_state() yet (the app can be newer than the database) everything stays on this device, as before.
import { AppState } from "react-native";
import { S, notify, showNotice, L } from "./app";
import { sb } from "./supabase";
import { store } from "./storage";

export type Op = { key: string } & (
  | { do: "rpc"; fn: string; args: any }
  | { do: "insert"; table: string; row: any; fix?: string[] } // fix: columns to write when the row is already there
  | { do: "upsert"; table: string; row: any; on: string }
  | { do: "update"; table: string; id: string; set: any }
  | { do: "delete"; table: string; id: string });

const OUTBOX = "mb_outbox_v1", MODE = "mb_cloud";
let outbox: Op[] | null = null;
let outboxUser: string | null = null;
let changes = 0;      // counts local changes, so a read that began before one is thrown away
let sending = false;
let wantRead = false; // read as soon as the outbox is empty
let channel: any = null, live = false;
let timers: any[] = [];

/** Realtime is connected. */
export const listening = () => live;
/** Crews and chats live in the database. Assumed until the database says it does not know them. */
export const inCloud = () => !!S.currentUserId && store.getItem(MODE) !== "0";
export const newId = (prefix: string) => {
  const abc = "abcdefghijklmnopqrstuvwxyz0123456789"; let out = "";
  for (let i = 0; i < 16; i++) out += abc[Math.floor(Math.random() * abc.length)];
  return prefix + Date.now().toString(36) + out;
};

type Handlers = { apply: (state: any) => void; insert: (table: string, row: any) => boolean; same: (table: string, row: any) => boolean; fallBack: () => void; forget: () => void };
let on: Handlers | null = null;
export const setCloudHandlers = (h: Handlers) => { on = h; };
let onFollows: (() => void) | null = null;
export const setFollowsHandler = (f: () => void) => { onFollows = f; };

function box(): Op[] {
  if (!outbox || outboxUser !== S.currentUserId) {
    outboxUser = S.currentUserId;
    try { const v = JSON.parse(store.getItem(OUTBOX) || "null"); outbox = v?.user === outboxUser && Array.isArray(v.ops) ? v.ops : []; } catch { outbox = []; }
  }
  return outbox!;
}
const keep = () => store.setItem(OUTBOX, JSON.stringify({ user: outboxUser, ops: outbox || [] }));

/** Adds changes to the outbox. A newer version of a row that is still waiting replaces the older one. */
export function queue(ops: Op[]) {
  if (!ops.length || !inCloud()) return;
  const b = box();
  ops.forEach(op => {
    const i = b.map(x => x.key).lastIndexOf(op.key);
    const old = i > (sending ? 0 : -1) ? b[i] : null; // the first one may be on its way already
    if (old && old.do === op.do && op.do !== "delete") b[i] = op;
    else if (old && old.do === "insert" && op.do === "update") b[i] = { ...old, row: { ...old.row, ...op.set } };
    else b.push(op);
  });
  changes++; keep(); soon(flush, 250);
}

const waiting = new Map<any, any>();
function soon(f: () => any, ms: number) { clearTimeout(waiting.get(f)); waiting.set(f, setTimeout(() => { waiting.delete(f); f(); }, ms)); }

const run = (op: Op): PromiseLike<any> => op.do === "rpc" ? sb.rpc(op.fn, op.args)
  : op.do === "insert" ? sb.from(op.table).insert(op.row)
  : op.do === "upsert" ? sb.from(op.table).upsert(op.row, { onConflict: op.on })
  : op.do === "update" ? sb.from(op.table).update(op.set).eq("id", op.id)
  : sb.from(op.table).delete().eq("id", op.id);

/** Sends the outbox in order. Stops at the first network failure and tries again later. */
export async function flush(): Promise<boolean> {
  if (sending || !inCloud()) return false;
  sending = true;
  const user = S.currentUserId; let refused = false, read = false;
  try {
    while (S.currentUserId === user && box().length) {
      const op = box()[0];
      let { error, status } = (await run(op)) as any;
      if (error?.code === "23505" && op.do === "insert") { // it had arrived, and only the answer was lost
        error = null;
        if (op.fix) ({ error, status } = (await sb.from(op.table).update(Object.fromEntries(op.fix.map(c => [c, op.row[c]]))).eq("id", op.row.id)) as any);
      }
      if (S.currentUserId !== user) return false;
      if (error) {
        if (error.code === "PGRST202" || error.code === "PGRST205") { goLocal(); return false; }
        const final = status >= 400 && status < 500 && ![401, 408, 429].includes(status);
        if (!final) { soon(flush, 15_000); return false; }
        console.warn("not saved:", op.key, error.message); refused = true;
      }
      if (op.do === "rpc") read = true;
      box().shift(); keep();
    }
  } catch { soon(flush, 15_000); return false; } finally { sending = false; }
  if (refused) showNotice({ title: L().cloudRefused });
  if (refused || read || wantRead) await pull();
  return true;
}

/** Reads everything of mine and replaces the local copy, unless something changed here meanwhile. */
export async function pull(probe = false) {
  const user = S.currentUserId;
  if (!user || !(probe || inCloud())) return;
  if (inCloud() && box().length) { wantRead = true; flush(); return; }
  wantRead = false;
  const at = changes;
  const { data, error } = await sb.rpc("crew_state");
  if (S.currentUserId !== user) return;
  if (error) { if (error.code === "PGRST202") goLocal(); return; }
  if (at !== changes || box().length) { soon(pull, 500); return; }
  store.setItem(MODE, "1");
  on?.apply(data); notify();
}
function goLocal() {
  if (store.getItem(MODE) === "0") return;
  on?.fallBack(); store.setItem(MODE, "0"); outbox = []; keep(); notify();
}

/** After signing in: read, listen, and read again now and then. */
export function startCloud() {
  stopCloud();
  const user = S.currentUserId; if (!user) return;
  pull(true); // also where crews were not in the database last time: it may have been updated since
  const heard = (table: string) => (p: any) => {
    if (S.currentUserId !== user) return;
    if (table === "follows") { onFollows?.(); return; }
    if (on?.same(table, p.new)) return;
    if (p.eventType === "INSERT" && on?.insert(table, p.new)) { notify(); return; }
    soon(pull, 700);
  };
  channel = sb.channel("mine-" + newId(""));
  ["crew_messages", "crew_events", "crew_answers", "crew_members", "chat_messages", "chat_members", "follows"].forEach(table =>
    channel.on("postgres_changes", { event: "*", schema: "public", table }, heard(table)));
  channel.subscribe((st: string) => { const was = live; live = st === "SUBSCRIBED"; if (live && !was) soon(pull, 700); }); // what happened while it was down
  let last = Date.now();
  const active = () => AppState.currentState !== "background" && AppState.currentState !== "inactive";
  timers.push(setInterval(() => {
    if (!active() || Date.now() - last < (live ? 5 : 1) * 60_000) return;
    last = Date.now(); pull();
  }, 15_000));
  const sub = AppState.addEventListener("change", s => { if (s === "active" && Date.now() - last > 5000) { last = Date.now(); pull(); onFollows?.(); } });
  timers.push({ remove: () => sub.remove() });
}
export function stopCloud() {
  timers.forEach(t => (t?.remove && typeof t.remove === "function" ? t.remove() : clearInterval(t))); timers = [];
  if (channel) { sb.removeChannel(channel); channel = null; live = false; }
}
/** Before signing out: send what is left, then take this account's crews and chats off the device. */
export async function closeCloud() {
  stopCloud();
  if (inCloud()) { try { await flush(); } catch { /* offline */ } }
}
export function forgetCloud() { outbox = null; outboxUser = null; store.removeItem(OUTBOX); on?.forget(); }

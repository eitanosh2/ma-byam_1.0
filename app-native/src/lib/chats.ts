// Personal chats: one friend, or several (for example Noa, Itay and Yoav). They are not tied to a crew or an
// activity, anyone in the chat can write, and only the people in it see it.
// Storage: the database (chats, chat_members, chat_messages; RLS lets only the people in a chat read it), with a copy on the
// device. A chat's id is its members' ids, sorted and joined by "_", so the same people always share one chat.
// Chats from before that, kept only on this device (store key mb_chats_v1), wait in localChats() until they are shared.
import { notify, checkAchievements, L } from "./app";
import { store } from "./storage";
import { memberFrom, meId, applyCrews, crewsFallBack, forgetCrews, insertCrewMessage, sameCrewRow, type Member } from "./crews";
import { inCloud, newId, queue, setCloudHandlers } from "./cloud";
import { S } from "./app";

/** activityId: an activity sent into the chat (the send button on every activity); text is then an optional note. got: when it reached the server. */
export type PMsg = { id?: string; got?: number; from: string; text: string; at: number; activityId?: string };
export type PChat = { id: string; members: Member[]; messages: PMsg[]; createdAt: number };

const KEY = "mb_chats_v1", CLOUD_KEY = "mb_chats_v2";
let all: PChat[] | null = null;
let loadedAs = "";
function readList(key: string): PChat[] {
  try { const v = JSON.parse(store.getItem(key) || "[]"); return Array.isArray(v) ? v : v?.user === S.currentUserId && Array.isArray(v?.rows) ? v.rows : []; } catch { return []; }
}
function load(): PChat[] {
  const as = inCloud() ? "cloud:" + S.currentUserId : "device";
  if (!all || loadedAs !== as) { loadedAs = as; all = readList(inCloud() ? CLOUD_KEY : KEY); }
  return all!;
}
const persist = () => store.setItem(inCloud() ? CLOUD_KEY : KEY, JSON.stringify(inCloud() ? { user: S.currentUserId, rows: all || [] } : all || []));
function save() { persist(); notify(); checkAchievements(); }

export const lastAt = (c: PChat) => (c.messages.length ? c.messages[c.messages.length - 1].at : c.createdAt);
/** Only the chats I am in, newest first. */
/** A chat of two with someone I blocked is left out. */
const withBlocked = (c: PChat) => c.members.length === 2 && c.members.some(m => S.blocked.has(m.id));
export const myChats = (): PChat[] => load().filter(c => c.members.some(m => m.id === meId()) && !withBlocked(c)).sort((a, b) => lastAt(b) - lastAt(a));
export const chatById = (id: string) => myChats().find(c => c.id === id) || null;
export const others = (c: PChat) => c.members.filter(m => m.id !== meId());
/** The other people's names: "נועה" or "נועה, איתי, יואב". */
export const chatTitle = (c: PChat) => others(c).map(m => m.name).join(", ") || L().crChat;

/** One friend opens (or returns to) the same one-to-one chat; several make a group chat. */
export function startChat(friends: any[]): PChat {
  load();
  const me = memberFrom({ ...(S.userProfile || {}), id: meId(), username: S.userProfile?.username || "" });
  const ids = new Set([me.id, ...friends.map(u => u.id)]);
  const same = myChats().find(c => c.members.length === ids.size && c.members.every(m => ids.has(m.id)));
  if (same) return same;
  const c: PChat = { id: inCloud() ? [...ids].sort().join("_") : newId("c"), members: [me, ...friends.map(memberFrom)], messages: [], createdAt: Date.now() };
  all!.unshift(c);
  queue([{ key: "chat:" + c.id, do: "rpc", fn: "chat_open", args: { p_users: friends.map(u => u.id) } }]);
  save();
  return c;
}

function add(c: PChat, m: Omit<PMsg, "id" | "from">) {
  const msg: PMsg = { ...m, id: newId("p"), from: meId() };
  c.messages.push(msg);
  queue([{ key: "msg:" + msg.id, do: "insert", table: "chat_messages", row: { id: msg.id, chat_id: c.id, author: msg.from, body: msg.text, activity_id: msg.activityId || null, at: new Date(msg.at).toISOString() } }]);
  save();
}
export function sendMessage(c: PChat, text: string) {
  const t = text.trim();
  if (t) add(c, { text: t, at: Date.now() });
}

/** Sends an activity into the chat, with an optional note. */
export function sendActivityToChat(c: PChat, activityId: string, note = "") { add(c, { text: note.trim(), at: Date.now(), activityId }); }

/** Out of the chat: it goes from my list, and nothing new arrives. Opening it again with the same people brings it back. */
export function leaveChat(c: PChat) {
  load(); all = all!.filter(x => x !== c);
  queue([{ key: "leave:" + c.id, do: "rpc", fn: "chat_leave", args: { p_chat: c.id } }]);
  save();
}
/** In a chat of two, whether the other person is still there. */
export const otherLeft = (c: PChat) => c.members.length === 2 && others(c).some(m => (m as any).left);

export function searchChats(q: string): PChat[] {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  return myChats().filter(c => chatTitle(c).toLowerCase().includes(t) || c.messages.some(m => m.text.toLowerCase().includes(t)));
}

// ---- what the server says ----
const ms = (t: any) => Date.parse(t) || Date.now();
const fromRow = (r: any): PMsg => ({ id: r.id, from: r.author, text: r.body, at: ms(r.at), got: ms(r.created_at), ...(r.activity_id ? { activityId: r.activity_id } : {}) });
function applyChats(list: any[]) {
  const old = new Map(load().map(c => [c.id, c]));
  all = list.map(r => Object.assign(old.get(r.id) || {}, {
    id: r.id, createdAt: ms(r.createdAt), messages: (r.messages || []).map(fromRow),
    members: (r.members || []).map((m: any) => ({ id: m.id, name: m.name, username: m.username || "", avatar_url: m.avatar_url || null, ...(m.left ? { left: true } : {}) })),
  }) as PChat);
  persist();
}
function insertChatMessage(r: any) {
  const c = chatById(r.chat_id); if (!c) return false;
  c.messages.push(fromRow(r)); c.messages.sort((a, b) => a.at - b.at);
  persist(); return true;
}
setCloudHandlers({
  apply: state => { applyCrews(state?.crews || []); applyChats(state?.chats || []); },
  insert: (table, r) => table === "crew_messages" ? insertCrewMessage(r) : table === "chat_messages" ? insertChatMessage(r) : false,
  same: (table, r) => table === "chat_messages" ? !!chatById(r.chat_id)?.messages.some(m => m.id === r.id) : table === "chat_members" ? !!chatById(r.chat_id) : table === "crew_members" ? false : sameCrewRow(table, r),
  fallBack: () => {
    crewsFallBack();
    const list = [...(loadedAs.startsWith("cloud:") ? all || [] : []), ...readList(KEY)];
    store.setItem(KEY, JSON.stringify(list)); store.removeItem(CLOUD_KEY); all = null;
  },
  forget: () => { forgetCrews(); all = null; loadedAs = ""; store.removeItem(CLOUD_KEY); },
});

// ---- chats from before the database, still only on this device ----
/** With something I wrote in them, and never sent to anyone. */
export const localChats = (): PChat[] => (inCloud() ? readList(KEY).filter(c => c.messages.some(m => m.from === meId())) : []);
export const dropLocalChats = () => { const gone = new Set(localChats().map(c => c.id)); store.setItem(KEY, JSON.stringify(readList(KEY).filter(c => !gone.has(c.id)))); };
export function shareLocalChats() {
  const me = meId();
  localChats().forEach(old => {
    const c = startChat(old.members.filter(m => m.id !== me));
    old.messages.filter(m => m.from === me).forEach(m => add(c, { text: m.text, at: m.at, ...(m.activityId ? { activityId: m.activityId } : {}) }));
  });
  dropLocalChats(); notify();
}

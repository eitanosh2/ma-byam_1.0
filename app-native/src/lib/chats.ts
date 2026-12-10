// Personal chats: one friend, or several (for example Noa, Itay and Yoav). They are not tied to a crew or an
// activity, anyone in the chat can write, and only the people in it see it.
// Storage: this device only (store key mb_chats_v1), per account. With a backend this becomes chats,
// chat_members and chat_messages tables, with RLS letting a user read only the chats they belong to.
import { notify, checkAchievements } from "./app";
import { store } from "./storage";
import { memberFrom, meId, type Member } from "./crews";
import { S } from "./app";

/** activityId: an activity sent into the chat (the send button on every activity); text is then an optional note. */
export type PMsg = { from: string; text: string; at: number; activityId?: string };
export type PChat = { id: string; members: Member[]; messages: PMsg[]; createdAt: number };

const KEY = "mb_chats_v1";
let all: PChat[] | null = null;
function load(): PChat[] {
  if (!all) { try { const v = JSON.parse(store.getItem(KEY) || "[]"); all = Array.isArray(v) ? v : []; } catch { all = []; } }
  return all!;
}
function save() { store.setItem(KEY, JSON.stringify(all || [])); notify(); checkAchievements(); }

export const lastAt = (c: PChat) => (c.messages.length ? c.messages[c.messages.length - 1].at : c.createdAt);
/** Only the chats I am in, newest first. */
export const myChats = (): PChat[] => load().filter(c => c.members.some(m => m.id === meId())).sort((a, b) => lastAt(b) - lastAt(a));
export const chatById = (id: string) => myChats().find(c => c.id === id) || null;
export const others = (c: PChat) => c.members.filter(m => m.id !== meId());
/** The other people's names: "נועה" or "נועה, איתי, יואב". */
export const chatTitle = (c: PChat) => others(c).map(m => m.name).join(", ") || "צ׳אט";

/** One friend opens (or returns to) the same one-to-one chat; several make a group chat. */
export function startChat(friends: any[]): PChat {
  load();
  const me = memberFrom({ ...(S.userProfile || {}), id: meId(), username: S.userProfile?.username || "" });
  const ids = new Set([me.id, ...friends.map(u => u.id)]);
  const same = myChats().find(c => c.members.length === ids.size && c.members.every(m => ids.has(m.id)));
  if (same) return same;
  const c: PChat = { id: "c" + Date.now().toString(36), members: [me, ...friends.map(memberFrom)], messages: [], createdAt: Date.now() };
  all!.unshift(c); save();
  return c;
}

export function sendMessage(c: PChat, text: string) {
  const t = text.trim();
  if (!t) return;
  c.messages.push({ from: meId(), text: t, at: Date.now() }); save();
}

/** Sends an activity into the chat, with an optional note. */
export function sendActivityToChat(c: PChat, activityId: string, note = "") {
  c.messages.push({ from: meId(), text: note.trim(), at: Date.now(), activityId }); save();
}

export function searchChats(q: string): PChat[] {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  return myChats().filter(c => chatTitle(c).toLowerCase().includes(t) || c.messages.some(m => m.text.toLowerCase().includes(t)));
}

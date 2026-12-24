// Blocking, reporting and deleting the account. The rules live in the database (migration 20261224120000_trial_run.sql);
// here is what the screens call. S.blocked holds the accounts this person blocked, so their messages can be left out.
import { S, L, notify, toast, showNotice, goRoot, doSignOut, loadFollowedFavoritesMap } from "./app";
import { chatById } from "./chats";
import { sb } from "./supabase";
import { store } from "./storage";

export type SafetyTarget = { kind: "user" | "chat_message" | "crew_message" | "crew" | "review"; ref: string; userId?: string; name?: string };
export const REASONS = ["bullying", "sexual", "threat", "fake", "spam", "other"];

export async function loadBlocks() {
  const me = S.currentUserId; S.blocked = new Map();
  if (!me || S.isGuest) return;
  const { data, error } = await sb.rpc("my_blocks");
  if (error || S.currentUserId !== me) return; // a database without it: nobody is blocked
  S.blocked = new Map(((data || []) as any[]).map(u => [u.id, u])); notify();
}
export const isBlocked = (id?: string | null) => !!id && S.blocked.has(id);

export const openSafety = (t: SafetyTarget) => { S.safety = t; notify(); };
export const closeSafety = () => { S.safety = null; notify(); };

export async function blockUser(userId: string) {
  const { error } = await sb.rpc("block_user", { p_user: userId });
  if (error) { toast(L().sfFailed); return false; }
  S.socialFactsCache = null;
  await Promise.all([loadBlocks(), loadFollowedFavoritesMap()]);
  if (S.screen === "chat" && !chatById(S.params?.chatId)) goRoot("social"); // that chat is hidden now
  toast(L().sfBlocked); return true;
}
export async function unblockUser(userId: string) {
  const { error } = await sb.rpc("unblock_user", { p_user: userId });
  if (error) { toast(L().sfFailed); return; }
  await loadBlocks(); toast(L().sfUnblocked);
}
export async function sendReport(t: SafetyTarget, reason: string, note: string) {
  const { error } = await sb.rpc("report_content", { p_kind: t.kind, p_ref: t.ref, p_reason: reason, p_note: note || null });
  if (error) { toast(L().sfFailed); return false; }
  toast(L().sfSent); return true;
}

/** Pictures first (the database cannot remove files), then the account and everything that hangs from it. */
export async function deleteAccount(): Promise<boolean> {
  const me = S.currentUserId; if (!me) return false;
  try {
    const { data: files, error } = await sb.storage.from("avatars").list(me);
    if (error) throw error;
    if (files?.length) {
      const { error: e } = await sb.storage.from("avatars").remove(files.map(f => `${me}/${f.name}`));
      if (e) throw e;
    }
    const { error: gone } = await sb.rpc("delete_my_account");
    if (gone) throw gone;
  } catch (e) { console.error(e); toast(L().dlFailed); return false; }
  await doSignOut();
  store.removeWhere(k => k.startsWith("mb_notif_") && k.endsWith("_" + me));
  ["mb_crews_v1", "mb_chats_v1", "mb_last_open", "mb_invite", "mb_invite_via"].forEach(k => store.removeItem(k));
  showNotice({ title: L().dlDone });
  return true;
}

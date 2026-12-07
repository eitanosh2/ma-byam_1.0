import { S, notify, setLanguage, setThemePref, setTextSizePref } from "./app";
import { sb } from "./supabase";
import type { Lang } from "./strings";

/** Legacy saveProfileField: signed in -> public.users; guests -> local only (the set* helpers already persist to localStorage). */
export async function saveProfileField(field: string, value: any) {
  if (!S.userProfile) S.userProfile = {};
  S.userProfile[field] = value;
  notify();
  if (S.currentUserId) await sb.from("users").update({ [field]: value }).eq("id", S.currentUserId);
}
export async function changeLanguage(l: Lang) { setLanguage(l); await saveProfileField("language", l); }
export async function changeTheme(v: "system" | "light" | "dark") { setThemePref(v); await saveProfileField("theme_pref", v); }
export async function changeTextSize(v: "small" | "medium" | "large") { setTextSizePref(v); await saveProfileField("text_size", v); }

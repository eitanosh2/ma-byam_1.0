// The owner's task list of 2026-12-31, the part that talks to the database: "I want a friend", "did you sign up?", the contact
// form, first place in points and failed log-ins. Everything here answers "not there" when the database is older than the app.
import { Platform } from "react-native";
import { S, L, inviteLink, logAction, myActionRefs, notify, toast, unlogAction } from "./app";
import { sb } from "./supabase";
import { shareUrl } from "./detail";
import { trackUsage } from "./usage";

/** Pages and numbers outside the app. Each was checked on 2026-12-31 against the site of whoever runs it, or Kol Zchut. */
export const LINKS = {
  emotional: "https://maanebareshet.co.il/",
  familyGuide: "https://www.kolzchut.org.il/he/%D7%9E%D7%93%D7%A8%D7%99%D7%9A_%D7%9C%D7%A0%D7%A2%D7%A8%D7%95%D7%AA_%D7%95%D7%A0%D7%A2%D7%A8%D7%99%D7%9D_%D7%A0%D7%A4%D7%92%D7%A2%D7%99_%D7%90%D7%9C%D7%99%D7%9E%D7%95%D7%AA_%D7%91%D7%9E%D7%A9%D7%A4%D7%97%D7%94",
  rights: "https://www.kolzchut.org.il/he/%D7%99%D7%9C%D7%93%D7%99%D7%9D_%D7%95%D7%A0%D7%95%D7%A2%D7%A8",
  work: "https://www.kolzchut.org.il/he/%D7%AA%D7%A2%D7%A1%D7%95%D7%A7%D7%AA_%D7%A0%D7%95%D7%A2%D7%A8",
  welfareCall: "tel:118", welfareSms: "sms:0502270118", workAdvice: "tel:*1121", police: "tel:100", online: "tel:105",
};
/** The button to Yafit for volunteering without contact details. Off until she agrees (task 28): put her link here, e.g. "tel:…" or "https://wa.me/…". */
export const YAFIT_LINK: string | null = null;

// ---- "I want a friend" ----
let matches = new Map<string, any[]>();
let buddyThere = false;
export const isBuddy = (id: string) => myActionRefs("buddy").has(id);
export const canBuddy = () => S.isGuest || buddyThere;
export const buddyMatches = (id: string) => (isBuddy(id) ? matches.get(id) || [] : []);
export const allBuddyMatches = () => [...matches.entries()].flatMap(([id, us]) => us.map(u => ({ id, u })));
export async function loadBuddies() {
  const me = S.currentUserId;
  if (!me || S.isGuest) { matches = new Map(); buddyThere = false; return; }
  const { data, error } = await sb.rpc("buddy_matches");
  if (S.currentUserId !== me) return;
  if (error) { if (error.code === "PGRST202" && buddyThere) { buddyThere = false; notify(); } return; }
  const next = new Map<string, any[]>();
  ((data || []) as any[]).forEach(r => { if (!next.has(r.activity_id)) next.set(r.activity_id, []); next.get(r.activity_id)!.push(r); });
  const changed = !buddyThere || JSON.stringify([...next]) !== JSON.stringify([...matches]);
  matches = next; buddyThere = true;
  if (changed) notify();
}
export async function toggleBuddy(id: string) {
  if (!S.currentUserId) return;
  if (isBuddy(id)) { if (await unlogAction("buddy", id)) toast(L().buOff); return; }
  const ok = await logAction("buddy", id);
  if (ok) { toast(L().buSaved); loadBuddies(); }
  else if (ok === false) { myActionRefs("buddy").delete(id); notify(); toast(L().sfFailed); }
}

// ---- "did you sign up?" ----
let questions: { activity_id: string; title: string }[] = [];
export const signupQuestion = () => questions[0] || null;
export async function loadSignupQuestions() {
  const me = S.currentUserId;
  if (!me || S.isGuest) { questions = []; return; }
  const { data, error } = await sb.rpc("my_signup_questions");
  if (error || S.currentUserId !== me) return;
  questions = (data || []) as any[]; notify();
}
export async function answerSignup(id: string, yes: boolean) {
  const { error } = await sb.from("signup_answers").upsert({ user_id: S.currentUserId, activity_id: id, signed_up: yes }, { onConflict: "user_id,activity_id" });
  if (error) { toast(L().sfFailed); return; }
  questions = questions.filter(q => q.activity_id !== id); notify(); toast(L().suThanks);
}
export const signupQuestions = () => questions;

// ---- the contact form ----
export async function sendContact(kind: string, body: string, reply: string) {
  const device = Platform.OS === "web" && typeof navigator !== "undefined" ? navigator.userAgent : `${Platform.OS} ${Platform.Version}`;
  const { error } = await sb.rpc("send_contact", { p_kind: kind, p_body: body, p_reply_to: reply || null, p_device: String(device).slice(0, 200) });
  toast(error ? L().cfFailed : L().cfSent);
  return !error;
}

// ---- first place ----
export type Leader = { first: null | { id: string; name: string | null; points: number; me: boolean }; mine: null | { place: number; points: number } };
export async function loadLeader(): Promise<Leader | null> {
  const { data, error } = await sb.rpc("points_leader");
  return error ? null : (data as Leader | null);
}

// ---- inviting ----
export function inviteFriends() {
  if (!S.userProfile?.username) return;
  trackUsage("invite", "app");
  shareUrl(L().inviteBtn, L().inviteMsg, inviteLink(S.userProfile.username));
}

/** The team is alerted when one name, or one source, fails again and again. Nothing about the password is sent. */
export function reportFailedLogin(username: string) { sb.rpc("report_failed_login", { p_username: username.slice(0, 40) }).then(() => {}, () => {}); }

/** What to ask again when the app opens or comes back. */
export function refreshTasks() { loadBuddies(); loadSignupQuestions(); }

// Signs in to the test database as made-up users, the way the app does, and checks what they can do and what they must not see.
// Leaves the data as it found it.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, api, must, outDir, stop, testTarget } from "./target.mjs";

const target = testTarget(["anon", "service"]);
let passwords;
try { passwords = JSON.parse(readFileSync(join(outDir(), "passwords.json"), "utf8")); } catch { stop('no made-up accounts yet: run "npm run seed" first.'); }

let bad = 0;
const check = (what, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "OK     " : "PROBLEM"} ${what}${ok ? "" : "  " + JSON.stringify(detail).slice(0, 300)}`); };
const service = (path, options) => must(target, `/rest/v1/${path}`, { key: target.service, ...options });

/** Like logIn() in the app: finds the stored address by username, then signs in with it. */
async function signIn(username) {
  const found = await api(target, `/rest/v1/users?select=email&username=eq.${username}`, { key: target.anon });
  if (!found.data?.[0]?.email) return { problem: found };
  const r = await api(target, "/auth/v1/token?grant_type=password", { method: "POST", key: target.anon, body: { email: found.data[0].email, password: passwords[username] } });
  if (!r.data?.access_token) return { problem: { status: r.status, code: r.data?.error_code } };
  const as = (path, options) => api(target, `/rest/v1/${path}`, { key: target.anon, token: r.data.access_token, ...options });
  return { id: r.data.user.id, as, rpc: (fn, body = {}) => as(`rpc/${fn}`, { method: "POST", body }) };
}
const denied = (r) => !r.ok && [401, 403].includes(r.status);
const empty = (r) => r.ok && Array.isArray(r.data) && r.data.length === 0;

// test_002 and test_001 are friends and share a chat and a crew; test_100 is in another group. test_002's profile is private.
const me = await signIn("test_002"), friend = await signIn("test_001"), stranger = await signIn("test_100");
for (const [name, u] of Object.entries({ test_002: me, test_001: friend, test_100: stranger })) check(`sign in as ${name}`, !u.problem, u.problem);
if (me.problem || friend.problem || stranger.problem) process.exit(1);

// ---- what a user can do
const cols = [...readFileSync(join(ROOT, "app-native", "src", "lib", "app.ts"), "utf8").match(/const ACTIVITY_COLS = \[([\s\S]*?)\]/)[1].matchAll(/"(\w+)"/g)].map((m) => m[1]).join(",");
const list = await me.as(`activities?select=${cols}&is_published=eq.true`);
check(`load activities, with every column the app reads (${list.data?.length ?? 0})`, list.ok && list.data.length > 0, list);
const guest = await api(target, `/rest/v1/activities?select=id&is_published=eq.true`, { key: target.anon });
check("a guest loads activities too", guest.ok && guest.data.length === list.data?.length, guest);

const mine = (await me.as(`favorites?select=activity_id&user_id=eq.${me.id}`)).data || [];
const activity = list.data.find((a) => !mine.some((f) => f.activity_id === a.id)).id;
const saved = await me.as("favorites", { method: "POST", body: { user_id: me.id, activity_id: activity }, prefer: "return=representation" });
check("save an activity", saved.ok && saved.data.length === 1, saved);
check("a stranger does not see what a private account saved", empty(await stranger.as(`favorites?select=activity_id&user_id=eq.${me.id}`)));
check("take the save back", (await me.as(`favorites?user_id=eq.${me.id}&activity_id=eq.${activity}`, { method: "DELETE" })).ok);

const opened = await me.rpc("chat_open", { p_users: [friend.id] });
check("open a chat with a friend", opened.ok, opened);
const chat = opened.data, message = { id: `test-check-${Date.now()}`, chat_id: chat, author: me.id, body: "הודעת בדיקה", activity_id: null };
const sent = await me.as("chat_messages", { method: "POST", body: message, prefer: "return=minimal" });
check("send a chat message", sent.ok, sent);
const theirs = await friend.rpc("crew_state");
check("the friend receives it", theirs.data?.chats?.find((c) => c.id === chat)?.messages?.some((m) => m.id === message.id), theirs.status);
check("the friend sees the crew they share", theirs.data?.crews?.length > 0 && theirs.data.crews[0].members.some((m) => m.id === me.id));

// ---- what a user must not see or do
const prefs = (u) => `user_preferences?select=*&user_id=eq.${u.id}`;
const own = (await Promise.all([me, friend, stranger].map((u) => u.as(prefs(u))))).findIndex((r) => r.data?.length === 1);
check("a user reads their own preferences", own >= 0);
const holder = [me, friend, stranger][Math.max(own, 0)], other = holder === stranger ? me : stranger;
check("nobody else reads them", empty(await other.as(prefs(holder))));
check("a guest reads no preferences", empty(await api(target, "/rest/v1/user_preferences?select=*", { key: target.anon })) || denied(await api(target, "/rest/v1/user_preferences?select=*", { key: target.anon })));
check("an open request for preferences returns only one's own", ((await stranger.as("user_preferences?select=user_id")).data || []).every((r) => r.user_id === stranger.id));
await other.as(`user_preferences?user_id=eq.${holder.id}`, { method: "PATCH", body: { school: "x" } });
check("nobody else changes them", (await service(`user_preferences?select=school&user_id=eq.${holder.id}`))[0]?.school !== "x");

check("a stranger does not read the chat", empty(await stranger.as(`chat_messages?select=*&chat_id=eq.${chat}`)));
check("a stranger's app does not list it", !(await stranger.rpc("crew_state")).data?.chats?.some((c) => c.id === chat));
check("a stranger cannot write in it", denied(await stranger.as("chat_messages", { method: "POST", body: { ...message, id: message.id + "x", author: stranger.id } })));
check("nobody writes in someone else's name", denied(await me.as("chat_messages", { method: "POST", body: { ...message, id: message.id + "y", author: friend.id } })));
check("a stranger cannot open a chat with someone who is not a friend", denied(await stranger.rpc("chat_open", { p_users: [me.id] })));
const crew = theirs.data?.crews?.[0]?.id;
for (const t of ["crew_messages", "crew_events", "crew_answers", "crew_members"]) check(`a stranger does not read ${t} of the crew`, empty(await stranger.as(`${t}?select=*&crew_id=eq.${crew}`)));
for (const t of ["user_actions", "user_events", "activity_reviews"]) check(`a stranger does not read ${t} of others`, ((await stranger.as(`${t}?select=user_id`)).data || [{}]).every((r) => r.user_id === stranger.id));
check("going and was-there marks reach friends only", ((r) => r.ok && r.data.length > 0 && !r.data.some((x) => x.id === stranger.id))(await me.rpc("friends_attendance")));

const [reviewed] = await service("activity_reviews?select=activity_id&is_anonymous=is.true&limit=1");
const reviews = await stranger.rpc("activity_reviews_public", { p_activity_id: reviewed.activity_id });
check("an anonymous review shows no author", reviews.ok && reviews.data.some((r) => r.is_anonymous) && reviews.data.every((r) => !("user_id" in r) && (!r.is_anonymous || r.display_name === null)), reviews);
check("nobody makes themselves admin", denied(await stranger.as(`users?id=eq.${stranger.id}`, { method: "PATCH", body: { role: "admin" } })));
await stranger.as(`users?id=eq.${me.id}`, { method: "PATCH", body: { display_name: "x" } });
check("nobody renames someone else", (await service(`users?select=display_name&id=eq.${me.id}`))[0].display_name !== "x");
check("the push keys and test-account list are closed", denied(await me.as("push_config?select=*")) && denied(await me.as("test_accounts?select=*")));

// ---- the dashboard
const dash = (p) => api(target, "/rest/v1/rpc/admin_trial_stats", { method: "POST", key: target.anon, body: { p_password: p } });
check("the dashboard refuses a wrong password", !(await dash("wrong")).ok);
let pass; try { pass = readFileSync(join(outDir(), "dashboard-password.txt"), "utf8").trim(); } catch { /* set by hand after pasting setup.sql, or on another computer */ }
if (pass) check("the dashboard opens with its own", ((r) => r.ok && r.data.accounts > 0)(await dash(pass)));
else console.log("SKIPPED the dashboard's own password: there is no dashboard-password.txt here (only a direct setup makes one)");

await service(`chat_messages?id=eq.${message.id}`, { method: "DELETE", prefer: "return=minimal" });
console.log(bad ? `\n${bad} problem(s).` : "\nAll checks passed.");
process.exit(bad ? 1 : 0);

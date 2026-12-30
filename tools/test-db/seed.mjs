// Made-up data for the test database: 200 accounts named test_..., and what they save, follow, plan, write and mark.
//
//   npm run seed      adds it (stops if there is some already)
//   npm run clear     removes it: every account whose username starts with test_, and the made-up activities
//   npm run reseed    clears, then adds again
//
// Needs TEST_SUPABASE_URL and TEST_SUPABASE_SERVICE_KEY; works over plain HTTPS. The same data every time (dates move with
// today), except the passwords, which are random and written only to .test-db/passwords.json. No name here belongs to anyone.
import { randomBytes, randomInt } from "node:crypto";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { api, must, outDir, stop, testTarget } from "./target.mjs";

const USERS = 200, GROUP = 8; // groups of friends: everyone in one follows everyone else in it
const ACTIVITY_PAGE = "https://example.org/test-activity/"; // example.org is reserved for examples: it is nobody's site
const target = testTarget(["service"]);
const key = target.service;
const rest = (path, options) => must(target, `/rest/v1/${path}`, { key, ...options });

// ---------------------------------------------------------------- the same "random" numbers on every run
let state = 20261230;
const rnd = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (list) => list[int(0, list.length - 1)];
const some = (list, n) => { const left = [...list], out = []; while (out.length < n && left.length) out.push(left.splice(int(0, left.length - 1), 1)[0]); return out; };
const maybe = (p) => rnd() < p;
const pad = (n, len = 2) => String(n).padStart(len, "0");
const now = Date.now(), DAY = 86_400_000;
const daysAgo = (d) => new Date(now - d * DAY - int(0, 80_000) * 1000).toISOString();
const day = (offset) => new Date(now + offset * DAY).toISOString().slice(0, 10);

async function insert(table, rows, { onConflict } = {}) {
  for (let i = 0; i < rows.length; i += 500) {
    await rest(table + (onConflict ? `?on_conflict=${onConflict}` : ""), { method: "POST", body: rows.slice(i, i + 500), prefer: onConflict ? "resolution=merge-duplicates,return=minimal" : "return=minimal" });
  }
  if (!onConflict) console.log(`  ${table}: ${rows.length}`);
}
async function eachLimited(list, limit, work) {
  let next = 0;
  await Promise.all(Array.from({ length: limit }, async () => { while (next < list.length) await work(list[next++]); }));
}
const testUsers = async () => (await rest("users?select=id,username&username=match.%5Etest_&limit=1000")).filter((u) => u.username.startsWith("test_"));

// ---------------------------------------------------------------- clearing
async function clear() {
  let removed = 0;
  for (let users; (users = await testUsers()).length;) {
    // A chat has no owner, so it would outlive its members.
    for (let i = 0; i < users.length; i += 50) {
      const rows = await rest(`chat_members?select=chat_id&user_id=in.(${users.slice(i, i + 50).map((u) => u.id).join(",")})`);
      const ids = [...new Set(rows.map((r) => r.chat_id))];
      for (let j = 0; j < ids.length; j += 20) await rest(`chats?id=in.(${ids.slice(j, j + 20).join(",")})`, { method: "DELETE", prefer: "return=minimal" });
    }
    // What friends share goes first. Left to the accounts, two of them removed at once can wait for each other's rows, and Supabase answers 500.
    for (let i = 0; i < users.length; i += 50) {
      const ids = `in.(${users.slice(i, i + 50).map((u) => u.id).join(",")})`;
      for (const shared of [`crews?admin_id=${ids}`, `follows?follower_id=${ids}`, `follows?followee_id=${ids}`]) await rest(shared, { method: "DELETE", prefer: "return=minimal" });
    }
    const remove = (u) => api(target, `/auth/v1/admin/users/${u.id}`, { method: "DELETE", key, body: {} }); // everything else of theirs goes with them
    const again = [];
    await eachLimited(users, 6, async (u) => { if (!(await remove(u)).ok) again.push(u); });
    for (const u of again) { // one at a time, and now a failure counts
      const r = await remove(u);
      if (!r.ok && r.status !== 404) throw new Error(`removing ${u.username} answered ${r.status}: ${JSON.stringify(r.data).slice(0, 300)}`);
    }
    if (again.length) console.log(`  ${again.length} accounts needed a second try`);
    removed += users.length;
  }
  await rest(`activities?source_url=like.${encodeURIComponent(ACTIVITY_PAGE)}*`, { method: "DELETE", prefer: "return=minimal" });
  rmSync(join(outDir(), "passwords.json"), { force: true });
  console.log(`Cleared: ${removed} made-up accounts with everything of theirs, and the made-up activities.`);
}

// ---------------------------------------------------------------- adding
const PLACES = ["בית הכרם", "גילה", "רמות", "קריית היובל", "תלפיות", "מרכז העיר", "ארנונה", "קריית מנחם"];
const KINDS = [ // category, topic, the thing itself
  ["sport", "ספורט", "כדורסל"], ["sport", "ספורט", "טיפוס"], ["tech", "טכנולוגיה", "רובוטיקה"], ["tech", "טכנולוגיה", "בניית משחקים"], ["art", "אמנות ועיצוב", "איור"],
  ["art", "אמנות ועיצוב", "קרמיקה"], ["music", "מוזיקה", "גיטרה"], ["music", "מוזיקה", "הרכב"], ["stage", "קולנוע וצילום", "תיאטרון"], ["nature", "מדעים", "טבע"],
  ["learning", "מדעים", "אסטרונומיה"], ["gaming", "טכנולוגיה", "משחקי לוח"], ["leadership", "חברה וקהילה", "מנהיגות"], ["wellbeing", "ספורט", "יוגה"], ["learning", "בישול", "בישול"],
];
function makeActivities() {
  const rows = [];
  // Every row carries the same columns: a bulk insert needs that.
  const row = (n, r) => ({
    item_kind: "activity", schedule_type: "one_time", category: "learning", topics: [], title: "", description: null, organization_name: null, location_name: null, neighborhood: null, attendance_mode: "onsite",
    start_date: null, end_date: null, start_time: null, end_time: null, recurrence_freq: "none", recurrence_days: null, age_min: null, age_max: null, price: null, price_period: null, registration_required: false,
    registration_url: null, contact_name: null, contact_phone: null, subtype: null, employment_type: null, hourly_wage: null, youth_role: null, status: "open", is_published: true, source_url: `${ACTIVITY_PAGE}${pad(n, 3)}`, source_name: "נתוני בדיקה", ...r,
  });
  // No date, as the collector stores them. A one_time row without a date makes the app's home screen fail (fmtDate in format.ts).
  const undated = { schedule_type: "recurring" };
  for (let n = 1; n <= 80; n++) {
    const [category, topic, what] = KINDS[n % KINDS.length], place = PLACES[n % PLACES.length], from = int(12, 15), hour = int(15, 19);
    const common = { category, topics: [topic], age_min: from, age_max: int(from + 1, 18), description: `פעילות מומצאת לבדיקות: ${what} ב${place}. אין הרשמה אמיתית.`, organization_name: `מרכז לדוגמה ${place}`,
      location_name: `אולם לדוגמה, ${place}`, neighborhood: place, start_time: `${hour}:00`, end_time: `${hour + 1}:30`, registration_required: true, registration_url: `${ACTIVITY_PAGE}${pad(n, 3)}/signup` };
    if (n <= 40) rows.push(row(n, { ...common, title: `חוג ${what} לדוגמה ${n}`, activity_type: "club", schedule_type: "recurring", recurrence_freq: "weekly", recurrence_days: some([0, 1, 2, 3, 4], int(1, 2)).sort(), start_date: day(-60), end_date: day(150), price: int(8, 35) * 10, price_period: "monthly" }));
    else if (n <= 50) rows.push(row(n, { ...common, title: `אירוע ${what} לדוגמה ${n}`, activity_type: "event", item_kind: "event", start_date: day(-int(1, 6)), price: 0, price_period: "total" }));
    else if (n <= 68) rows.push(row(n, { ...common, title: `${n % 2 ? "סדנת" : "מופע"} ${what} לדוגמה ${n}`, activity_type: n % 2 ? "workshop" : "show", item_kind: n % 2 ? "activity" : "event", start_date: day(int(1, 40)), price: pick([0, 20, 35, 50]), price_period: "total" }));
    else if (n <= 74) rows.push(row(n, { ...undated, title: `משרה לדוגמה ${n}`, activity_type: "job", category: "jobs", subtype: pick(["sales", "kitchen", "events"]), description: "משרה מומצאת לבדיקות.", organization_name: `עסק לדוגמה ${n}`, location_name: place, neighborhood: place, age_min: 15, age_max: 18, contact_name: "איש קשר לדוגמה", contact_phone: "000-0000000", employment_type: "shifts", hourly_wage: 40 }));
    else rows.push(row(n, { ...undated, title: `התנדבות לדוגמה ${n}`, activity_type: "volunteer", category: "volunteer", subtype: pick(["elderly", "food", "animals"]), description: maybe(0.5) ? "התנדבות מומצאת לבדיקות." : null, youth_role: "עזרה לדוגמה" }));
  }
  return rows;
}

const GRADE = { 12: "ז", 13: "ח", 14: "ט", 15: "י", 16: "יא", 17: "יב", 18: "not_studying" };
const NICK = [["כוכב", "ענן", "נחל", "סלע", "גלגל", "עפיפון", "פנס", "מצפן", "דרקון", "תפוז"], ["כחול", "ירוק", "מהיר", "שקט", "קופץ", "זוהר", "עגול", "מצחיק"]];
const LINES = ["מי בא?", "אני בפנים", "נשמע טוב", "באיזו שעה?", "נפגשים בכניסה", "היה ממש כיף", "אולי בשבוע הבא", "שולח את הפרטים", "מתאים לי", "יש עוד מקום?"];
const REVIEWS = ["היה כיף", "מדריך סבלני", "קצת צפוף", "אחזור שוב", null, null];
const TOPICS = ["ספורט", "אמנות ועיצוב", "טכנולוגיה", "מוזיקה", "בישול", "מדעים", "קולנוע וצילום", "יזמות ועסקים", "חברה וקהילה"];

function password() { // fits the app's rule: 6-20 characters with a letter and a digit
  const abc = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return "t" + Array.from(randomBytes(13), (b) => abc[b % abc.length]).join("") + randomInt(10);
}

async function seed() {
  if ((await testUsers()).length) stop('there is made-up data already. "npm run reseed" replaces it.');
  console.log("Adding the made-up data:");

  const users = Array.from({ length: USERS }, (_, i) => ({ n: i, username: `test_${pad(i + 1, 3)}`, password: password(), age: 12 + (i % 7), joined: int(2, 56) }));
  // Written before the accounts exist, so a run that breaks off halfway does not leave accounts nobody can enter.
  writeFileSync(join(outDir(), "passwords.json"), JSON.stringify(Object.fromEntries(users.map((u) => [u.username, u.password])), null, 1) + "\n", { mode: 0o600 });
  await eachLimited(users, 6, async (u) => {
    // The same made-up address the app gives a new account; email_confirm means no mail is sent.
    const made = await must(target, "/auth/v1/admin/users", { method: "POST", key, body: { email: `${u.username}@mahbaim.app`, password: u.password, email_confirm: true, user_metadata: { username: u.username, full_name: u.username } } });
    u.id = made.id;
  });
  console.log(`  accounts: ${users.length}`);
  const groups = Array.from({ length: Math.ceil(USERS / GROUP) }, (_, g) => users.slice(g * GROUP, (g + 1) * GROUP));
  const groupOf = (u) => groups[Math.floor(u.n / GROUP)];

  // Who invited whom goes first: the database accepts it only for an account from the last day. Then the joining dates move back.
  const base = (u) => ({ id: u.id, email: `${u.username}@mahbaim.app`, username: u.username });
  const invited = users.filter((u) => u.n % GROUP && maybe(0.4));
  await insert("users", invited.map((u) => ({ ...base(u), invited_by: groupOf(u)[0].id, invited_via: pick(["app", "activity", "crew"]) })), { onConflict: "id" });
  users.forEach((u) => { u.private = u.n % 5 !== 0; if (u.n % GROUP === 0) u.joined = 57; });
  await insert("users", users.map((u) => ({ ...base(u), display_name: maybe(0.8) ? `${pick(NICK[0])} ${pick(NICK[1])} ${u.n + 1}` : null, is_private: u.private, crew_join_ask: maybe(0.2), language: pick(["he", "he", "he", "ar", "en", "ru"]), created_at: daysAgo(u.joined) })), { onConflict: "id" });

  await insert("user_preferences", users.filter(() => maybe(0.9)).map((u) => ({ user_id: u.id, age_range: String(u.age), grade: GRADE[u.age], area: pick(["מרכז", "צפון", "דרום", "מזרח", "מערב"]), school: `בית ספר לדוגמה ${int(1, 9)}`, interest_topics: some(TOPICS, int(1, 4)), completed_at: daysAgo(u.joined - 1) })));

  await insert("activities", makeActivities());
  const activities = (await rest(`activities?select=id,title,activity_type,start_date,start_time&source_url=like.${encodeURIComponent(ACTIVITY_PAGE)}*&order=source_url`));
  const outings = activities.filter((a) => !["job", "volunteer"].includes(a.activity_type));
  const clubs = activities.filter((a) => a.activity_type === "club"), past = activities.filter((a) => a.activity_type === "event"), coming = outings.filter((a) => a.activity_type !== "event");

  await insert("favorites", users.flatMap((u) => some(activities, int(0, 10)).map((a) => ({ user_id: u.id, activity_id: a.id, created_at: daysAgo(rnd() * u.joined) }))));

  const follows = new Map();
  const follow = (a, b, status) => { if (a !== b && !follows.has(a.id + b.id)) follows.set(a.id + b.id, { follower_id: a.id, followee_id: b.id, status, created_at: daysAgo(rnd() * Math.min(a.joined, b.joined)) }); };
  groups.forEach((g) => g.forEach((a) => g.forEach((b) => follow(a, b, "accepted"))));
  users.forEach((u) => some(users, 3).forEach((o) => follow(u, o, o.private ? "pending" : "accepted")));
  await insert("follows", [...follows.values()]);

  await insert("activity_reviews", users.flatMap((u) => some([...past, ...clubs], int(0, 3)).map((a) => ({ user_id: u.id, activity_id: a.id, rating: int(2, 5), body: pick(REVIEWS), is_anonymous: maybe(0.7), created_at: daysAgo(rnd() * u.joined) }))));
  await insert("user_actions", users.flatMap((u) => [
    ...some(coming, int(0, 4)).map((a) => ({ user_id: u.id, kind: "going", ref: a.id, at: daysAgo(rnd() * 2) })),
    ...some([...past, ...clubs], int(0, 3)).map((a) => ({ user_id: u.id, kind: "went", ref: a.id, at: daysAgo(rnd()) })),
  ]));
  await insert("user_events", users.flatMap((u) => some(Array.from({ length: u.joined }, (_, d) => d), int(1, Math.min(14, u.joined))).map((d) => ({ user_id: u.id, kind: "open", day: day(-d) }))));

  // One crew for each group of friends: one activity being voted on, and one with a plan to meet.
  const crews = [], members = [], events = [], answers = [], messages = [], id = (kind, ...n) => `test-${kind}-${n.join("-")}`;
  groups.forEach((g, gi) => {
    const crew = id("crew", pad(gi + 1)), boss = g[0], start = now - int(10, 25) * DAY;
    const at = (minutes) => new Date(start + minutes * 60_000).toISOString();
    crews.push({ id: crew, name: `חבורה לדוגמה ${gi + 1}`, admin_id: boss.id, created_at: at(0) });
    g.forEach((u, i) => members.push({ crew_id: crew, user_id: u.id, is_admin: i === 0, state: i === GROUP - 1 ? "invited" : "in", joined_at: at(i) }));
    const inside = g.slice(0, GROUP - 1); let m = 0;
    const say = (r) => messages.push({ id: id("msg", gi + 1, ++m), crew_id: crew, event_id: null, author: null, kind: "text", body: "", data: {}, at: at(30 + m * 7), ...r });
    say({ kind: "system", body: "החבורה נוצרה" });
    for (let i = 0; i < 12; i++) say({ author: pick(inside).id, body: pick(LINES) });
    [["poll", 0], ["meet", 1]].forEach(([stage, version], e) => {
      const event = id("event", gi + 1, e + 1), sender = inside[e], a = pick(coming), meet = version ? { date: day(int(3, 20)), time: "17:00", place: "הכניסה הראשית", lat: null, lng: null } : { date: "", time: "", place: "", lat: null, lng: null };
      events.push({ id: event, crew_id: crew, sender_id: sender.id, activity_id: a.id, meet, stage, meet_version: version, sent_sig: version ? Object.values(meet).join("|") : null, created_at: at(200) });
      say({ author: sender.id, kind: "stage", data: { eventId: event, stage: "poll" } });
      say({ author: sender.id, event_id: event, kind: "system", body: "ההצבעה נפתחה" });
      const voters = inside.filter((u) => u === sender || maybe(0.7));
      voters.forEach((u) => answers.push({ event_id: event, crew_id: crew, user_id: u.id, rsvp: u === sender ? "yes" : pick(["yes", "yes", "maybe", "no"]), meet_rsvp: version && u !== sender && maybe(0.5) ? "ok" : null, meet_version: version }));
      if (version) say({ author: sender.id, kind: "stage", data: { eventId: event, stage: "meet", version, meet } });
      for (let i = 0; i < 4; i++) say({ author: pick(inside).id, event_id: event, body: pick(LINES) });
    });
  });
  await insert("crews", crews); await insert("crew_members", members); await insert("crew_events", events); await insert("crew_answers", answers); await insert("crew_messages", messages);

  // Private chats, only between friends. The id is the members' ids, sorted: the same rule as chat_open().
  const chats = [], chatMembers = [], chatMessages = [];
  groups.forEach((g) => [[0, 1], [0, 2], [1, 3], [2, 4], [5, 6], [3, 4, 5]].forEach((who) => {
    const people = who.map((i) => g[i]), chat = people.map((u) => u.id).sort().join("_"), start = now - int(2, 20) * DAY;
    chats.push({ id: chat, created_at: new Date(start).toISOString() });
    people.forEach((u) => chatMembers.push({ chat_id: chat, user_id: u.id }));
    for (let i = 0, n = int(4, 20); i < n; i++) chatMessages.push({ id: id("chatmsg", chats.length, i), chat_id: chat, author: pick(people).id, body: pick(LINES), activity_id: maybe(0.15) ? pick(activities).id : null, at: new Date(start + (i + 1) * 300_000).toISOString() });
  }));
  await insert("chats", chats); await insert("chat_members", chatMembers); await insert("chat_messages", chatMessages);
  console.log(`Done. The accounts are test_001 to test_${USERS}; their passwords are in ${join(outDir(), "passwords.json")}`);
}

try {
  if (process.argv.includes("--clear") || process.argv.includes("--reset")) await clear();
  if (!process.argv.includes("--clear")) await seed();
} catch (e) {
  console.error(`FAILED: ${e.message}\nWhat was added so far stays. "npm run reseed" clears it and starts over.`); process.exitCode = 1;
}

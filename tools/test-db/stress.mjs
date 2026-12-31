// The load test. Only ever the test project (target.mjs). First: node stress-signin.mjs
//   node stress.mjs open 50 10        50 people open the app within 10 seconds
//   node stress.mjs browse 50 45      50 people use the app for 45 seconds
//   node stress.mjs chat 100 5 30     100 people connected, 5 messages a second for 30 seconds, and how long each took to arrive
//   node stress.mjs connect 230       how many can be connected for live updates at once
//   node stress.mjs line 100 10       control: 100 requests a second for 10 s that never reach the database
//   node stress.mjs clean             removes what the tests wrote
import { call, listen, newId, openApp, pct, record, rest, rpc, service, sessions, summary, take, wait } from "./stress-lib.mjs";
const [what, a, b, c] = process.argv.slice(2), num = (x, d) => (x === undefined ? d : Number(x));
const people = sessions(), pick = (l) => l[Math.floor(Math.random() * l.length)], old = process.env.PR7 === "0";
const some = (n) => { if (people.length < Math.min(n, 1)) throw new Error("no sessions: run stress-signin.mjs"); return Array.from({ length: n }, (_, i) => people[i % people.length]); };
const show = (o) => console.log(JSON.stringify(o));
const stat = (l) => ({ p50: pct(l, .5), p95: pct(l, .95), max: pct(l, 1) });

async function open(n, secs) {
  const t0 = performance.now();
  const rs = await Promise.all(some(n).map(async (s, i) => { await wait((i / n) * secs * 1000); return openApp(s); }));
  const sum = summary(), took = (performance.now() - t0) / 1000;
  const out = { people: n, secs, rps: Math.round(sum.all.n / took), catalog: stat(rs.filter((r) => r.catalogOk).map((r) => r.catalog)), home: stat(rs.filter((r) => r.homeOk).map((r) => r.home)), crews: stat(rs.filter((r) => r.crewsOk).map((r) => r.crews)), noCatalog: rs.filter((r) => !r.catalogOk).length, ...sum };
  record("open", out); return out;
}

let acts = [];
async function act(s) {
  const q = (l, p, o) => rest(l, p, { s, ...o }), me = s.id, add = (l, table, body) => q(l, table, { method: "POST", body, prefer: "return=minimal" });
  const dice = Math.random(), at = new Date().toISOString(), x = pick(acts).id;
  if (dice < .4) { await Promise.all([rpc("activity_reviews_public", s, { p_activity_id: x }), q("own review", `activity_reviews?select=id,rating,body,is_anonymous&activity_id=eq.${x}&user_id=eq.${me}`)]); }
  else if (dice < .55) { const r = await add("save", "favorites", { user_id: me, activity_id: x }); if (r.ok) { await wait(300); await q("unsave", `favorites?user_id=eq.${me}&activity_id=eq.${x}`, { method: "DELETE" }); } }
  else if (dice < .65) { await q("find people", `users?select=id,username,display_name,avatar_url,is_private,created_at&is_private=eq.false&id=neq.${me}&order=created_at.desc&limit=30`).then((r) => r.ok && rpc("shared_interest_counts", s, { p_users: r.data.map((u) => u.id) })); }
  else if (dice < .75) { const o = pick(people).id; await q("a profile", `users?select=id,username,display_name,avatar_url,banner_url,is_private&id=eq.${o}`); await q("relationship", `follows?select=status&follower_id=eq.${me}&followee_id=eq.${o}`);
    await Promise.all([rpc("profile_interests", s, { p_user: o }), rpc("profile_counts", s, { p_user: o }), q("their achievements", `user_achievements?select=key&user_id=eq.${o}`), q("their favorites", `favorites?select=activity_id&user_id=eq.${o}`)]); }
  else if (dice < .85) await rpc("crew_state", s);
  else if (dice < .93) { await q("mark going", "user_actions?on_conflict=user_id,kind,ref", { method: "POST", body: { user_id: me, kind: "map", ref: "stress-" + newId("") }, prefer: "resolution=ignore-duplicates,return=minimal" }); await rpc("friends_attendance", s); }
  else if (!old) await rpc("points_leader", s);
  // presses, page views and opened activities go out in batches, about every eighth second
  if (Math.random() < .4) {
    const own = Array.from({ length: 4 }, () => ({ user_id: me, label: "stress", source: "stress", screen: "home", button: "stress_test", pressed_at: at }));
    await Promise.all([add("record presses", "button_presses", own), add("record views", "activity_events", [{ user_id: me, activity_id: x, kind: "open", at }]), ...(old ? [] : [add("record usage", "usage_events", [{ user_id: me, kind: "view", name: "home", value: "stress", seconds: 5, at }])])]);
  }
}
async function loadActs() { acts = (await service("activities?select=id&is_published=eq.true")).data; take(); }
async function browse(n, secs) {
  await loadActs();
  const end = performance.now() + secs * 1000;
  await Promise.all(some(n).map(async (s) => { await wait(Math.random() * 4000); while (performance.now() < end) { await act(s); await wait(2000 + Math.random() * 4000); } }));
  const sum = summary(), out = { people: n, secs, rps: Math.round(sum.all.n / secs), ...sum };
  record("browse", out); return out;
}

async function connect(n, step = 50) {
  const all = [], steps = [];
  while (all.length < n) {
    const more = some(n).slice(all.length, Math.min(n, all.length + step)).map((s) => listen(s, null)); all.push(...more);
    const rs = await Promise.all(more.map(async (l, i) => { await wait(0); return l.ready; })); await wait(1500);
    steps.push({ asked: all.length, live: all.filter((l) => l.state === "live" && !l.closed).length, ms: stat(rs.filter((r) => r.state === "live").map((r) => r.ms)), refused: [...new Set(rs.filter((r) => r.state !== "live").map((r) => r.state + ": " + r.why))].slice(0, 3) }); show(steps.at(-1));
  }
  all.forEach((l) => l.stop()); record("connect", { steps }); return { done: true };
}

/** Messages in private chats and crews, by people in them. Every connected member of the room should hear each one. */
async function chat(n, rate, secs, alongside = null) {
  const byId = new Map(some(n).map((s) => [s.id, s])), rooms = [];
  const page = async (p) => { const out = []; for (let i = 0; ; i += 1000) { const r = await service(`${p}&limit=1000&offset=${i}`); out.push(...r.data); if (r.data.length < 1000) return out; } };
  for (const [table, col, f] of [["chat_messages", "chat_id", "chat_members?select=chat_id,user_id&left_at=is.null&order=chat_id,user_id"], ["crew_messages", "crew_id", "crew_members?select=crew_id,user_id&state=eq.in&order=crew_id,user_id"]]) {
    const by = {}; for (const m of await page(f)) (by[m[col]] ||= []).push(m.user_id);
    for (const [id, ids] of Object.entries(by)) { const here = ids.filter((i) => byId.has(i)); if (here.length > 1) rooms.push({ table, col, id, here }); }
  }
  take();
  const sent = new Map(), listeners = [], late = [];
  const people = [...byId.values()];
  for (let i = 0; i < people.length; i += 40) { // joined in groups: how many can join at once is the "connect" test
    const g = people.slice(i, i + 40).map((s) => listen(s, (t, r) => { const m = sent.get(r.id); if (m) (m.got[s.id] ||= Date.now()); })); listeners.push(...g); await Promise.all(g.map((l) => l.ready)); await wait(700);
  }
  const live = new Set(listeners.filter((l) => l.state === "live").map((l) => l.s.id)), jobs = [];
  await wait(1500);
  const beside = alongside?.();
  const t0 = performance.now(), total = rate * secs;
  for (let i = 0; i < total; i++) {
    await wait(Math.max(0, t0 + (i * 1000) / rate - performance.now()));
    const room = rooms[i % 2 ? Math.floor(Math.random() * rooms.length) : rooms.length - 1 - Math.floor(Math.random() * rooms.filter((r) => r.table === "crew_messages").length)], author = pick(room.here), id = newId("stress-");
    const m = { at: Date.now(), expect: room.here.filter((x) => x !== author && live.has(x)), got: {}, table: room.table }; sent.set(id, m);
    const body = room.table === "chat_messages" ? { id, chat_id: room.id, author, body: "הודעת עומס", activity_id: null } : { id, crew_id: room.id, event_id: null, author, kind: "text", body: "הודעת עומס", data: {} };
    jobs.push(rest("send message", room.table, { s: byId.get(author), method: "POST", body, prefer: "return=minimal" }).then((r) => { m.ok = r.ok; }));
  }
  await Promise.all(jobs); await beside;
  for (let i = 0; i < 20; i++) { await wait(1000); if ([...sent.values()].every((m) => !m.ok || m.expect.every((x) => m.got[x]))) break; }
  const ms = [...sent.values()], due = ms.filter((m) => m.ok).flatMap((m) => m.expect.map((x) => (m.got[x] ? m.got[x] - m.at : null))), arrived = due.filter((x) => x !== null);
  const stored = (await page("chat_messages?select=id&id=like.stress-*&order=id")).concat(await page("crew_messages?select=id&id=like.stress-*&order=id")), ids = new Set(stored.map((x) => x.id));
  const third = Math.floor(ms.length / 3), part = (l) => pct(l.filter((m) => m.ok).flatMap((m) => m.expect.map((x) => m.got[x] && m.got[x] - m.at).filter(Boolean)), .5);
  const out = { people: n, connected: live.size, dropped: listeners.filter((l) => l.state === "live" && l.closed).map((l) => l.closed), rate, secs, sent: ms.length, sendFailed: ms.filter((m) => !m.ok).length, storedOk: ms.length && [...sent].filter(([id, m]) => m.ok && !ids.has(id)).length === 0, due: due.length, arrived: arrived.length, arrival: stat(arrived), p50ByThird: [part(ms.slice(0, third)), part(ms.slice(third, 2 * third)), part(ms.slice(2 * third))], ...summary() };
  out.dropped = out.dropped.slice(0, 3).concat(out.dropped.length); listeners.forEach((l) => l.stop());
  record(alongside ? "rush" : "chat", out); return out;
}
async function line(rate, secs) { // answered by Supabase's front door: this machine, the network, and nothing else
  const t0 = performance.now(), jobs = []; for (let i = 0; i < rate * secs; i++) { await wait(Math.max(0, t0 + (i * 1000) / rate - performance.now())); jobs.push(call("line", "/rest/v1/activities?limit=1", { key: "not-a-key" })); }
  await Promise.all(jobs); const l = take(), out = { rate, secs, ...stat(l.map((x) => x.ms)), statuses: [...new Set(l.map((x) => x.status))] }; record("line", out); return out;
}
async function clean() {
  const n = [];
  for (const p of ["chat_messages?id=like.stress-*", "crew_messages?id=like.stress-*", "button_presses?button=eq.stress_test", "user_actions?ref=like.stress-*", "activity_events?kind=eq.open", ...(old ? [] : ["usage_events?value=eq.stress"])]) { const r = await service(p, { method: "DELETE", prefer: "return=minimal,count=exact" }); n.push(p.split("?")[0] + " " + r.status); }
  return { cleaned: n };
}

const run = { open: () => open(num(a, 10), num(b, 10)), browse: () => browse(num(a, 10), num(b, 45)), connect: () => connect(num(a, 230), num(b, 50)), chat: () => chat(num(a, 50), num(b, 2), num(c, 30)), line: () => line(num(a, 50), num(b, 10)), clean,
  rush: async () => { await loadActs(); let side; const out = await chat(num(a, 150), num(b, 5), num(c, 40), () => (side = browseBeside(num(a, 150), num(c, 40)))); return out; } }[what];
async function browseBeside(n, secs) { const end = performance.now() + secs * 1000; await Promise.all(some(n).map(async (s, i) => { await wait((i / n) * 10_000); await openApp(s); while (performance.now() < end) { await act(s); await wait(2000 + Math.random() * 4000); } })); }
if (!run) { console.log("say what to run: open, browse, chat, connect, line, rush or clean"); process.exit(1); }
const out = await run(); const slow = out.by && Object.fromEntries(Object.entries(out.by).sort((x, y) => y[1].p95 - x[1].p95).slice(0, 6)); show({ ...out, by: slow }); process.exit(0);

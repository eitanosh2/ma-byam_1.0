// Shared parts of the load test: signed-in sessions, timed requests, the app's own opening sequence, and Realtime listeners.
// Goes through testTarget(), so it can only ever reach the test project.
import { mkdirSync, readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import WebSocket from "ws";
import { HttpsProxyAgent } from "https-proxy-agent";
import { ROOT, outDir, testTarget } from "./target.mjs";

export const target = testTarget(["anon", "service"]);
const dir = join(outDir(), "stress"); mkdirSync(dir, { recursive: true });
export const COLS = [...readFileSync(join(ROOT, "app-native", "src", "lib", "app.ts"), "utf8").match(/const ACTIVITY_COLS = \[([\s\S]*?)\]/)[1].matchAll(/"(\w+)"/g)].map((m) => m[1]).join(",");
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 14).padEnd(12, "0");
export const pct = (list, p) => { if (!list.length) return null; const s = [...list].sort((a, b) => a - b); return Math.round(s[Math.min(s.length - 1, Math.floor(s.length * p))]); };

let samples = [];
export const take = () => { const s = samples; samples = []; return s; };
/** One timed request. Never throws: a lost connection is status 0. 12 s is the app's own limit. */
export async function call(label, path, { s, method = "GET", body, prefer, key, timeout = 12_000 } = {}) {
  const headers = { apikey: key || target.anon, "Content-Type": "application/json" };
  if (s) headers.Authorization = `Bearer ${s.token}`;
  if (prefer) headers.Prefer = prefer;
  const t0 = performance.now(); let status = 0, data = null, bytes = 0, why = "";
  try {
    const res = await fetch(target.url + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(timeout) });
    status = res.status; const text = await res.text(); bytes = text.length;
    try { data = text ? JSON.parse(text) : null; } catch { data = text.slice(0, 200); }
    if (status >= 400) why = data?.code || data?.error_code || String(data?.message || data?.msg || "").slice(0, 80);
  } catch (e) { why = e.name === "TimeoutError" ? "timeout" : e.cause?.code || e.name; }
  const ms = performance.now() - t0;
  samples.push({ label, ms, status, bytes, why });
  return { ok: status >= 200 && status < 300, status, data, ms, why };
}
export const rest = (label, path, o) => call(label, "/rest/v1/" + path, o);
export const rpc = (label, s, body = {}) => call(label, "/rest/v1/rpc/" + label, { s, method: "POST", body });
export const service = (path, o) => call("service", "/rest/v1/" + path, { s: { token: target.service }, key: target.service, timeout: 60_000, ...o });

export function summary(list = take()) {
  const by = {};
  for (const x of list) if (x.label !== "service") (by[x.label] ||= []).push(x);
  const line = (l) => ({ n: l.length, p50: pct(l.map((x) => x.ms), .5), p95: pct(l.map((x) => x.ms), .95), max: pct(l.map((x) => x.ms), 1), failed: l.filter((x) => x.status === 0 || x.status >= 400).length });
  const all = list.filter((x) => x.label !== "service"), errors = {};
  for (const x of all) if (x.status === 0 || x.status >= 400) { const k = `${x.label} ${x.status} ${x.why}`; errors[k] = (errors[k] || 0) + 1; }
  return { all: line(all), errors, by: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, line(v)])) };
}
export function record(name, data) { appendFileSync(join(dir, "results.jsonl"), JSON.stringify({ at: new Date().toISOString(), name, ...data }) + "\n"); }

// ---- sessions
const FILE = join(dir, "sessions.json");
export const passwords = () => JSON.parse(readFileSync(join(outDir(), "passwords.json"), "utf8"));
export function sessions(n = Infinity) {
  let list = []; try { list = JSON.parse(readFileSync(FILE, "utf8")); } catch { /* none yet */ }
  return list.filter((s) => s.expires > Date.now() + 90_000).slice(0, n);
}
export const keepSessions = (list) => writeFileSync(FILE, JSON.stringify(list), { mode: 0o600 });
export async function signIn(name, password) {
  const r = await call("sign in", "/auth/v1/token?grant_type=password", { method: "POST", body: { email: `${name}@mahbaim.app`, password } });
  return r.ok ? { name, id: r.data.user.id, token: r.data.access_token, expires: Date.now() + r.data.expires_in * 1000 } : { problem: r };
}

// ---- opening the app, request by request, in the order app.ts, cloud.ts, notifs.ts and tasks.ts make them
export async function openApp(s) {
  const t0 = performance.now(), me = s.id, q = (l, p, o) => rest(l, p, { s, ...o });
  const r = {};
  const catalog = q("activities", `activities?select=${COLS}&is_published=eq.true&order=created_at.asc,id.asc`).then((x) => { r.catalog = performance.now() - t0; r.catalogOk = x.ok; r.activities = x.data; });
  const u = await q("own profile", `users?select=username,avatar_url,theme_pref,text_size,language,is_private,banner_url,display_name,crew_join_ask&id=eq.${me}`);
  await q("own favorites", `favorites?select=activity_id,created_at&user_id=eq.${me}`);
  const marks = rpc("friends_attendance", s);
  const rel = await q("follows", `follows?select=followee_id&follower_id=eq.${me}&status=eq.accepted`);
  const ids = (rel.data || []).map?.((x) => x.followee_id) || [];
  if (ids.length) {
    const favs = await q("friends' favorites", `favorites?select=activity_id,user_id&user_id=in.(${ids})`);
    const who = [...new Set((favs.data || []).map?.((x) => x.user_id) || [])];
    if (who.length) await q("friends' names", `users?select=id,username,display_name,avatar_url,is_private&id=in.(${who})`);
  }
  await Promise.all([q("achievements", `user_achievements?select=key,earned_at&user_id=eq.${me}`), q("events", `user_events?select=kind,day&user_id=eq.${me}`),
    q("preferences", `user_preferences?select=*&user_id=eq.${me}`), q("actions", `user_actions?select=kind,ref,at&user_id=eq.${me}`)]);
  const day = new Date().toISOString().slice(0, 10);
  const later = [q("record open", "user_events?on_conflict=user_id,kind,day", { method: "POST", body: { user_id: me, kind: "open", day }, prefer: "resolution=ignore-duplicates,return=minimal" })];
  await q("preferences", `user_preferences?select=user_id,interest_topics&user_id=eq.${me}`);
  r.home = performance.now() - t0; r.homeOk = u.ok;
  later.push(marks, rpc("my_blocks", s), rpc("crew_state", s).then((x) => { r.crews = performance.now() - t0; r.crewsOk = x.ok; }), q("notification prefs", `notification_prefs?select=off,muted,quiet,shabbat,previews&user_id=eq.${me}`), rpc("my_invited", s),
    q("follow news", `follows?select=follower_id,followee_id,status,created_at&or=(follower_id.eq.${me},followee_id.eq.${me})`), rpc("invite_count", s), q("own reviews", `activity_reviews?select=activity_id&user_id=eq.${me}`));
  if (process.env.PR7 !== "0") later.push(rpc("buddy_matches", s), rpc("my_signup_questions", s));
  await Promise.all([catalog, ...later]);
  r.all = performance.now() - t0;
  return r;
}

// ---- Realtime, the way cloud.ts listens
const TABLES = ["crew_messages", "crew_events", "crew_answers", "crew_members", "chat_messages", "chat_members", "follows"];
const agent = process.env.HTTPS_PROXY && !target.local ? new HttpsProxyAgent(process.env.HTTPS_PROXY) : undefined;
/** Resolves once subscribed, or refused. onRow(table, record) for every change heard. */
export function listen(s, onRow) {
  const t0 = performance.now(), l = { s, state: "connecting", closed: null };
  l.ready = new Promise((done) => {
    const ws = new WebSocket(`${target.url.replace("http", "ws")}/realtime/v1/websocket?apikey=${target.anon}&vsn=1.0.0`, { agent });
    const end = (state, why) => { if (l.state === "connecting") { l.state = state; l.why = why; l.ms = performance.now() - t0; done(l); } };
    const giveUp = setTimeout(() => end("timeout", "no answer in 20 s"), 20_000);
    let ref = 1; const topic = "realtime:mine-" + newId(""), send = (o) => ws.readyState === 1 && ws.send(JSON.stringify({ ref: String(++ref), ...o }));
    ws.on("open", () => {
      l.openMs = performance.now() - t0;
      ws.send(JSON.stringify({ topic, event: "phx_join", ref: "1", join_ref: "1", payload: { config: { broadcast: { ack: false, self: false }, presence: { key: "" }, postgres_changes: TABLES.map((table) => ({ event: "*", schema: "public", table })), private: false }, access_token: s.token } }));
      l.beat = setInterval(() => send({ topic: "phoenix", event: "heartbeat", payload: {} }), 25_000);
    });
    ws.on("message", (raw) => {
      const m = JSON.parse(raw);
      if (m.event === "postgres_changes") onRow?.(m.payload.data.table, m.payload.data.record, m.payload.data);
      else if (m.event === "system" && /postgres/i.test(m.payload?.extension || "")) { if (m.payload.status === "ok") { l.heardMs = performance.now() - t0; end("live"); } else end("refused", m.payload.message); }
      else if (m.event === "phx_reply" && m.ref === "1" && m.payload.status !== "ok") end("refused", JSON.stringify(m.payload.response).slice(0, 200));
    });
    ws.on("unexpected-response", (_q, res) => end("refused", "HTTP " + res.statusCode));
    ws.on("error", (e) => end("refused", e.message));
    ws.on("close", (code, why) => { l.closed = `${code} ${why}`; clearInterval(l.beat); clearTimeout(giveUp); end("refused", l.closed); });
    l.stop = () => { clearInterval(l.beat); clearTimeout(giveUp); ws.close(); };
  });
  return l;
}

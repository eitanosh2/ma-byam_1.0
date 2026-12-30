// Which database the test scripts may touch. Every script in this folder goes through testTarget() before it does
// anything: it stops when a variable is missing, or when any of them points at the live project.
// Values are never printed: errors name the variable, not what is in it.
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const LIVE_REF = "soncpzmasqcjxcawhqqw";
export const LIVE_KEY = "sb_publishable_Js1OgoSr1x7INhSfR_hfwQ_0aTH1vIW"; // the public one, as in app-native/src/lib/supabase.ts
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
/** Git-ignored: generated passwords, the SQL file, builds. */
export function outDir() {
  const dir = join(ROOT, ".test-db", /^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(process.env.TEST_SUPABASE_URL || "") ? "rehearsal" : "");
  mkdirSync(dir, { recursive: true, mode: 0o700 }); return dir;
}

export function stop(message) { console.error("STOPPED: " + message); process.exit(1); }

const isLocal = (host) => host === "127.0.0.1" || host === "localhost"; // the rehearsal

/** The project a key belongs to, when the key says (the older, JWT kind does; sb_... keys don't). */
function refInKey(key) {
  try { return JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).ref || null; } catch { return null; }
}

/** need: which of "anon", "service", "db" the caller uses. Returns { url, anon, service, db }. */
export function testTarget(need = []) {
  const names = { url: "TEST_SUPABASE_URL", anon: "TEST_SUPABASE_ANON_KEY", service: "TEST_SUPABASE_SERVICE_KEY", db: "TEST_SUPABASE_DB_URL" };
  const all = Object.fromEntries(Object.entries(names).map(([k, n]) => [k, (process.env[n] || "").trim()]));
  // The live check covers everything that is set, whether or not this script uses it.
  for (const [k, value] of Object.entries(all)) {
    if (value.includes(LIVE_REF) || value === LIVE_KEY || refInKey(value) === LIVE_REF) stop(`${names[k]} points at the LIVE project. Nothing was done.`);
  }
  const missing = ["url", ...need].filter((k) => !all[k]).map((k) => names[k]);
  if (missing.length) stop(`missing environment variables: ${missing.join(", ")}. Nothing was done.`);

  // A label or a note saved instead of the key would otherwise only show up later, as a 401.
  for (const k of ["anon", "service"]) if (all[k] && /\s/.test(all[k])) stop(`${names[k]} is not a key: it has spaces in it.`);

  let host;
  try { host = new URL(all.url); } catch { stop("TEST_SUPABASE_URL is not a web address."); }
  const ref = /^([a-z0-9]{20})\.supabase\.co$/.exec(host.hostname)?.[1];
  if (!isLocal(host.hostname) && !(ref && host.protocol === "https:")) stop("TEST_SUPABASE_URL has to look like https://<project>.supabase.co");
  for (const k of ["anon", "service"]) {
    const keyRef = refInKey(all[k]);
    if (ref && keyRef && keyRef !== ref) stop(`${names[k]} belongs to a different project than TEST_SUPABASE_URL.`);
  }
  if (all.db) {
    let db;
    try { db = new URL(all.db); } catch { stop("TEST_SUPABASE_DB_URL is not a database address (is a special character in the password not encoded?)."); }
    // Session pooler: user "postgres.<project>". Direct: host "db.<project>.supabase.co". Either has to name the same project as the URL.
    const dbRef = /^postgres\.([a-z0-9]{20})$/.exec(decodeURIComponent(db.username))?.[1] || /^db\.([a-z0-9]{20})\.supabase\.co$/.exec(db.hostname)?.[1];
    if (isLocal(host.hostname) ? !isLocal(db.hostname) : dbRef !== ref) stop("TEST_SUPABASE_DB_URL and TEST_SUPABASE_URL are not the same project.");
  }
  return { ...all, url: host.origin, local: isLocal(host.hostname) };
}

/** fetch against the test project's API. Failures say what was asked for, never the address or a key. */
export async function api(target, path, { method = "GET", key, token, body, prefer } = {}) {
  const headers = { apikey: key, "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  else if (key.split(".").length === 3) headers.Authorization = `Bearer ${key}`; // the JWT kind of key is also the token; sb_... keys are not
  if (prefer) headers.Prefer = prefer;
  let res;
  try { res = await fetch(target.url + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(60_000) }); }
  catch (e) { throw new Error(`${method} ${path.split("?")[0]}: no connection to the test project (${e.cause?.code || e.name})`); }
  const text = await res.text();
  let data; try { data = text ? JSON.parse(text) : null; } catch { data = text.slice(0, 200); }
  return { ok: res.ok, status: res.status, data };
}
export async function must(target, path, options) {
  const r = await api(target, path, options);
  if (!r.ok) throw new Error(`${options?.method || "GET"} ${path.split("?")[0]} answered ${r.status}: ${JSON.stringify(r.data).slice(0, 300)}`);
  return r.data;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const target = testTarget(["anon", "service"]);
  if (!process.env.TEST_SUPABASE_DB_URL) console.log("TEST_SUPABASE_DB_URL is not set: fine for the SQL-file way, needed for a direct setup.");
  const r = await api(target, "/auth/v1/settings", { key: target.anon }).catch((e) => stop(e.message));
  if (!r.ok) stop(`the test project answered ${r.status}`);
  console.log("The variables are set, none of them is the live project, and the test project answers.");
  if (r.data?.mailer_autoconfirm === false) console.log("Confirm email is still ON: turn it off, or signing up from the app will fail.");
}

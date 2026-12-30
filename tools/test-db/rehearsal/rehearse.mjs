// Tries the whole test-database kit on this machine: a throwaway Postgres, PostgREST for the API, and a small stand-in for
// sign-in. Nothing here reaches Supabase. Needs Postgres 16+ and Docker; meant for cloud sessions (Linux, as root).
//
//   npm run rehearse                      applies every migration, adds data, checks, clears, adds again
//   npm run rehearse -- --write-expected  also rewrites expected-structure.json: do this after adding a migration
//   npm run rehearse -- --keep            leaves it running until Ctrl+C, and says how to point the app at it
//
// What it cannot show: real Supabase sign-in, Realtime, Storage, and whether the SQL Editor takes the file as one piece.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, chmodSync } from "node:fs";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";
import { EXPECTED, withoutExtensions, writeSqlFile } from "../setup.mjs";
import { ROOT, outDir } from "../target.mjs";

const HERE = join(ROOT, "tools", "test-db");
const PG_PORT = 54990, REST_PORT = 54991, API_PORT = 54992, SECRET = "local-rehearsal-secret-local-rehearsal-secret";
const versions = readdirSync("/usr/lib/postgresql").sort((a, b) => b - a);
const BIN = `/usr/lib/postgresql/${versions[0]}/bin`;
const dir = mkdtempSync(join(tmpdir(), "mb-rehearsal-")); chmodSync(dir, 0o777);
const container = "mb-rehearsal-rest";
const asPostgres = (cmd, args) => execFileSync("setpriv", ["--reuid=postgres", "--regid=postgres", "--clear-groups", cmd, ...args], { cwd: "/", stdio: "pipe" });

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function jwt(claims) {
  const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ exp: Math.floor(Date.now() / 1000) + 36000, ...claims })}`;
  return `${body}.${createHmac("sha256", SECRET).update(body).digest("base64url")}`;
}
const env = {
  ...process.env, TEST_SUPABASE_URL: `http://127.0.0.1:${API_PORT}`, TEST_SUPABASE_ANON_KEY: jwt({ role: "anon" }), TEST_SUPABASE_SERVICE_KEY: jwt({ role: "service_role" }),
  TEST_SUPABASE_DB_URL: `postgresql://postgres@127.0.0.1:${PG_PORT}/direct`,
};
Object.assign(process.env, env); // so this process writes to the rehearsal's own folder too
const client = async (database) => { const c = new pg.Client({ host: "127.0.0.1", port: PG_PORT, user: "postgres", database }); await c.connect(); return c; };
const run = (title, args) => {
  console.log(`\n--- ${title}`);
  // Not spawnSync: the sign-in stand-in runs in this process and has to keep answering.
  return new Promise((done) => spawn("node", args, { cwd: HERE, env, stdio: "inherit" }).on("exit", (code) => { if (code) failed.push(title); done(code); }));
};
const failed = [];

/** Sign-in as Supabase answers it, for the three calls the kit and the app make. Everything else goes to PostgREST. */
function serveApi(db) {
  const sessionOf = (u) => ({ access_token: jwt({ role: "authenticated", sub: u.id, email: u.email }), token_type: "bearer", expires_in: 36000, refresh_token: randomUUID(), user: { id: u.id, aud: "authenticated", email: u.email, user_metadata: u.raw_user_meta_data, app_metadata: {}, created_at: u.created_at } });
  const server = createServer(async (req, res) => {
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" };
    if (req.method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-headers": req.headers["access-control-request-headers"] || "*" }).end(); return; }
    const chunks = []; for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks), url = new URL(req.url, "http://x");
    const answer = (status, data) => res.writeHead(status, { ...cors, "content-type": "application/json" }).end(JSON.stringify(data));
    try {
      if (url.pathname.startsWith("/auth/v1/")) {
        const body = raw.length ? JSON.parse(raw) : {}, admin = req.headers.authorization === `Bearer ${env.TEST_SUPABASE_SERVICE_KEY}`;
        if (url.pathname === "/auth/v1/settings") return answer(200, { mailer_autoconfirm: true });
        if (url.pathname === "/auth/v1/admin/users" && req.method === "POST") {
          if (!admin) return answer(401, {});
          const { rows } = await db.query("insert into auth.users (email, encrypted_password, raw_user_meta_data) values ($1, extensions.crypt($2, extensions.gen_salt('bf', 4)), $3) returning id, email", [body.email, body.password, body.user_metadata]);
          return answer(200, rows[0]);
        }
        const gone = /^\/auth\/v1\/admin\/users\/([\w-]+)$/.exec(url.pathname);
        if (gone && req.method === "DELETE") { if (!admin) return answer(401, {}); await db.query("delete from auth.users where id = $1", [gone[1]]); return answer(200, {}); }
        if (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "password") {
          const { rows } = await db.query("select * from auth.users where email = $1 and encrypted_password = extensions.crypt($2, encrypted_password)", [body.email, body.password]);
          return rows[0] ? answer(200, sessionOf(rows[0])) : answer(400, { error_code: "invalid_credentials", msg: "Invalid login credentials" });
        }
        return answer(404, {});
      }
      if (!url.pathname.startsWith("/rest/v1")) return answer(404, {});
      const headers = { ...req.headers, host: `127.0.0.1:${REST_PORT}` };
      const up = request({ host: "127.0.0.1", port: REST_PORT, method: req.method, path: req.url.replace("/rest/v1", "") || "/", headers }, (r) => { res.writeHead(r.statusCode, { ...r.headers, ...cors }); r.pipe(res); });
      up.on("error", () => answer(502, {})); up.end(raw);
    } catch (e) { answer(500, { message: e.message }); }
  });
  return new Promise((ok) => server.listen(API_PORT, "127.0.0.1", () => ok(server)));
}

let server, apiDb;
async function cleanUp() {
  server?.close(); server?.closeAllConnections(); await apiDb?.end().catch(() => {});
  spawnSync("docker", ["rm", "-f", container], { stdio: "ignore" });
  try { asPostgres(`${BIN}/pg_ctl`, ["-D", `${dir}/data`, "-m", "immediate", "stop"]); } catch { /* not started */ }
  rmSync(dir, { recursive: true, force: true });
}

try {
  asPostgres(`${BIN}/initdb`, ["-D", `${dir}/data`, "-A", "trust", "-U", "postgres", "-E", "UTF8", "--locale=C.UTF-8"]);
  asPostgres(`${BIN}/pg_ctl`, ["-D", `${dir}/data`, "-w", "-l", `${dir}/log`, "-o", `-p ${PG_PORT} -k ${dir} -c listen_addresses=127.0.0.1 -c fsync=off -c wal_level=logical`, "start"]);
  const admin = await client("postgres");
  const stubs = readFileSync(join(HERE, "rehearsal", "stubs.sql"), "utf8");
  await admin.query("create database direct"); await admin.query("create database pasted"); await admin.end();

  const direct = await client("direct"); await direct.query(stubs);
  if (process.argv.includes("--write-expected")) {
    writeFileSync(EXPECTED, JSON.stringify({ lines: [] })); // the comparison of this first run means nothing
    spawnSync("node", ["setup.mjs"], { cwd: HERE, env, stdio: "pipe" });
    const { rows } = await direct.query(readFileSync(join(HERE, "structure.sql"), "utf8"));
    const names = (await direct.query("select max(name) as last, count(*)::int as n from test_setup.migrations")).rows[0];
    if (names.n !== readdirSync(join(ROOT, "supabase", "migrations")).filter((f) => f.endsWith(".sql")).length) throw new Error("not every migration applied: run without --write-expected to see which");
    writeFileSync(EXPECTED, JSON.stringify({ note: "Made by: npm run rehearse -- --write-expected", last_migration: names.last, lines: rows.map((r) => r.line).sort() }, null, 1) + "\n");
    console.log(`expected-structure.json: ${rows.length} lines`);
  }
  await run("1. setup, directly", ["setup.mjs"]);

  console.log("\n--- 2. setup, as one pasted file");
  const { file } = writeSqlFile(), pasted = await client("pasted");
  await pasted.query(stubs.replace(/^create role .*$/gm, "").replace(/^grant anon.*$/gm, ""));
  const text = withoutExtensions(readFileSync(file, "utf8"));
  const last = [await pasted.query(text)].flat().at(-1);
  for (const r of last.rows) { console.log(`${r.result.padEnd(12)} ${r.check}${r.details ? "\n" + r.details : ""}`); if (r.result !== "OK") failed.push(r.check); }
  await pasted.query("rollback").catch(() => {});
  const again = await pasted.query(text).then(() => null, (e) => e.message);
  await pasted.query("rollback").catch(() => {});
  console.log(again?.startsWith("STOP") ? "OK           pasting it into a database that has the app is refused" : (failed.push("second paste"), "PROBLEM      a second paste was not refused"));
  await pasted.end();

  spawnSync("docker", ["rm", "-f", container], { stdio: "ignore" });
  execFileSync("docker", ["run", "-d", "--rm", "--name", container, "--network", "host", "-e", `PGRST_DB_URI=postgresql://authenticator:local@127.0.0.1:${PG_PORT}/direct`, "-e", "PGRST_DB_SCHEMAS=public",
    "-e", "PGRST_DB_ANON_ROLE=anon", "-e", "PGRST_DB_MAX_ROWS=1000", "-e", `PGRST_JWT_SECRET=${SECRET}`, "-e", `PGRST_SERVER_PORT=${REST_PORT}`, "postgrest/postgrest:v14.1"], { stdio: "pipe" });
  apiDb = await client("direct"); server = await serveApi(apiDb);
  for (let i = 0; i < 50; i++) { if ((await fetch(`${env.TEST_SUPABASE_URL}/rest/v1/venue_coords?limit=1`, { headers: { apikey: env.TEST_SUPABASE_SERVICE_KEY, Authorization: `Bearer ${env.TEST_SUPABASE_SERVICE_KEY}` } }).catch(() => null))?.ok) break; await new Promise((r) => setTimeout(r, 200)); }

  await run("3. add the made-up data", ["seed.mjs"]);
  await run("4. check as made-up users", ["check.mjs"]);
  await run("5. clear", ["seed.mjs", "--clear"]);
  const count = async (sql) => (await direct.query(`select count(*)::int as n from ${sql}`)).rows[0].n;
  for (const t of ["public.users", "public.activities", "public.crews", "public.chats", "public.chat_messages", "public.crew_messages", "public.favorites", "public.user_actions"]) if (await count(t)) failed.push(`clear left rows in ${t}`);
  await run("6. add it again", ["seed.mjs"]);
  await run("7. check again", ["check.mjs"]);
  const calls = await count("net.calls"), jobs = await count("cron.job");
  console.log(`\nweb requests the database tried to make: ${calls}, scheduled jobs: ${jobs}`);
  if (calls || jobs) failed.push("the database makes calls or has jobs");
  await direct.end();
  console.log(failed.length ? `\nPROBLEMS: ${failed.join("; ")}` : "\nEverything in the rehearsal passed.");
  if (process.argv.includes("--keep")) {
    writeFileSync(join(outDir(), "env.sh"), ["URL", "ANON_KEY", "SERVICE_KEY", "DB_URL"].map((k) => `export TEST_SUPABASE_${k}='${env[`TEST_SUPABASE_${k}`]}'`).join("\n") + "\n");
    console.log("Still running. In another terminal: source .test-db/rehearsal/env.sh, then npm run app. Ctrl+C ends it.");
    await new Promise((ok) => { process.on("SIGINT", ok); process.on("SIGTERM", ok); });
  }
} catch (e) { failed.push(e.message); console.error("PROBLEM: " + e.message); } finally { await cleanUp(); }
process.exit(failed.length ? 1 : 0);

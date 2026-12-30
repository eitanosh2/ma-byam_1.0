// Gives the empty test project the live database's structure, from supabase/migrations/. Never reads the live database.
//
//   npm run setup                         applies directly (needs TEST_SUPABASE_DB_URL and an open connection to it)
//   npm run sql-file                      writes .test-db/setup.sql instead, to paste into the test project's SQL Editor
//   npm run sql-file -- --after=<name>    only the migrations after that one, for a test database that is already set up
//   npm run sql-file -- --checks          only the four checks at the end; they change nothing and can run at any time
//
// The files in supabase/migrations/ are read and never changed. The copies that run have the live project's address and key
// replaced with ones that lead nowhere, and all scheduled jobs are removed at the end.
import { randomBytes } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { LIVE_KEY, LIVE_REF, ROOT, outDir, stop, testTarget } from "./target.mjs";

const HERE = join(ROOT, "tools", "test-db");
const MIGRATIONS = join(ROOT, "supabase", "migrations");
export const EXPECTED = join(HERE, "expected-structure.json");

/** Adjusted copies, in order. Stops if anything that leads to a real Supabase project would be left in one. */
export function adjustedMigrations() {
  return readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort().map((name) => {
    const sql = readFileSync(join(MIGRATIONS, name), "utf8").replaceAll("\r\n", "\n")
      .replaceAll(`${LIVE_REF}.supabase.co`, "test-database.invalid").replaceAll(LIVE_REF, "test-database").replaceAll(LIVE_KEY, "no-key");
    if (/[a-z0-9]{20}\.supabase\.(co|com|in)/.test(sql) || /sb_(publishable|secret)_|eyJ[\w-]{20,}\./.test(sql)) stop(`${name} still holds a real Supabase address or key after adjusting. Teach setup.mjs about it first.`);
    return { name, sql };
  });
}

// Runs first. The refusal is what protects the live database if the file is pasted into the wrong project: it has these tables.
const BEFORE = `
do $$ begin
  if to_regclass('public.users') is not null or to_regclass('public.activities') is not null then
    raise exception 'STOP: this database already has the app in it. The setup is only for a new, empty test project.';
  end if;
end $$;
create schema test_setup; -- marks this database as the test one; not reachable through the API
create table test_setup.migrations (name text primary key, applied_at timestamptz not null default now());
-- What a new table or function is open to, set to what the live project has, whatever this project was created with.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`;

const continueAfter = (last) => `
do $$ begin
  if to_regclass('test_setup.migrations') is null then raise exception 'STOP: this is not the test database.'; end if;
  if (select max(name) from test_setup.migrations) is distinct from '${last}' then raise exception 'STOP: the last migration here is not ${last}.'; end if;
end $$;`;

// Two things the migrations do not contain:
// 1. The six oldest tables were created when Supabase opened new tables to the API by itself, so no migration grants them (HANDOFF, "Two traps").
// 2. The server key may write every table: the made-up data is added with it. It bypasses the access rules in any case.
const AFTER = `
grant all on public.users, public.activities, public.registrations, public.favorites, public.user_preferences, public.follows to anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
select cron.unschedule(jobid) from cron.job;`;

const quoted = (s) => `'${s.replaceAll("'", "''")}'`;

/** The rehearsal's plain Postgres has stand-ins for these two (rehearsal/stubs.sql), not the extensions. */
export const withoutExtensions = (sql) => sql.replace(/create extension if not exists pg_(cron|net);/g, "");

/** One row per check: what was checked, OK or PROBLEM, and details. */
export function checksSql() {
  const structure = readFileSync(join(HERE, "structure.sql"), "utf8").replace(/^--.*\n/gm, "");
  const { lines } = JSON.parse(readFileSync(EXPECTED, "utf8"));
  const live = `${quoted(LIVE_REF.slice(0, 8))} || ${quoted(LIVE_REF.slice(8))}`;
  return `
with actual as materialized (select line from (${structure}) s),
expected as materialized (select jsonb_array_elements_text(${quoted(JSON.stringify(lines))}::jsonb) as line),
missing as (select line from expected except select line from actual),
extra as (select line from actual except select line from expected),
jobs as (select jobname::text as line from cron.job),
calls as (select p.oid::regprocedure::text as line from pg_proc p where p.prosrc like '%' || ${live} || '%'),
found(ord, what, bad, detail) as (
  select 1, 'everything the migrations define is here', count(*), string_agg(line, E'\\n') from missing
  union all select 2, 'nothing else is here', count(*), string_agg(line, E'\\n') from extra
  union all select 3, 'no scheduled jobs', count(*), string_agg(line, E'\\n') from jobs
  union all select 4, 'no function holds the live address', count(*), string_agg(line, E'\\n') from calls)
select what as "check", case when bad = 0 then 'OK' else 'PROBLEM (' || bad || ')' end as result, left(detail, 4000) as details from found order by ord`;
}

/** The dashboard's password in the test database: made here, kept only in the git-ignored folder. */
function dashboardPassword() {
  const file = join(outDir(), "dashboard-password.txt");
  try { return readFileSync(file, "utf8").trim(); } catch { /* first time */ }
  const pass = randomBytes(12).toString("base64url");
  writeFileSync(file, pass + "\n", { mode: 0o600 });
  return pass;
}
const passwordSql = () => `insert into public.dashboard_access (id, pass_hash) values (1, extensions.crypt(${quoted(dashboardPassword())}, extensions.gen_salt('bf'))) on conflict (id) do nothing;`;

export function writeSqlFile(after) {
  const all = adjustedMigrations();
  const from = after ? all.findIndex((m) => m.name === after) + 1 : 0;
  if (after && !from) stop(`there is no migration called ${after}`);
  const parts = [`-- For the SQL Editor of the TEST project only. Made by tools/test-db/setup.mjs; do not commit.`, `begin;${after ? continueAfter(after) : BEFORE}\ncommit;`];
  // Each migration in its own transaction, as the CLI does it: a new enum value cannot be used in the transaction that adds it.
  for (const m of all.slice(from)) parts.push(`-- ==== ${m.name}\nbegin;\n${m.sql}\n;insert into test_setup.migrations (name) values (${quoted(m.name)});\ncommit;`);
  parts.push(`begin;${AFTER}\ncommit;`,
    `-- Optional, for the dashboard: choose a password, put it in place of the words, and run this line on its own.\n-- insert into public.dashboard_access (id, pass_hash) values (1, extensions.crypt('PASSWORD HERE', extensions.gen_salt('bf'))) on conflict (id) do update set pass_hash = excluded.pass_hash;`,
    `-- The result shown at the end: four lines, each has to say OK.\n${checksSql()};`);
  const file = join(outDir(), "setup.sql");
  writeFileSync(file, parts.join("\n\n") + "\n", { mode: 0o600 });
  return { file, count: all.length - from };
}

/** The four checks alone, for a database this computer cannot reach directly. Reads only. */
function writeChecksFile() {
  const file = join(outDir(), "checks.sql");
  writeFileSync(file, `-- For the SQL Editor of the TEST project. Changes nothing. Four lines come back, each has to say OK.\n${checksSql()};\n`, { mode: 0o600 });
  return file;
}

export async function connect(target) {
  const { default: pg } = await import("pg");
  const url = new URL(target.db); url.searchParams.delete("sslmode");
  // Encrypted, but Supabase signs with its own authority, which Node does not know.
  const db = new pg.Client({ connectionString: url.href, ssl: target.local ? false : { rejectUnauthorized: false }, connectionTimeoutMillis: 15_000 });
  try { await db.connect(); } catch (e) {
    stop(`no direct connection to the test database (${e.code || "refused"}). Use "npm run sql-file" and paste the file into the test project's SQL Editor instead.`);
  }
  return db;
}

async function applyDirectly() {
  const target = testTarget(["db"]);
  const db = await connect(target);
  try {
    const marked = (await db.query("select to_regclass('test_setup.migrations') is not null as yes")).rows[0].yes;
    if (!marked) await db.query(`begin;${BEFORE}\ncommit;`);
    const done = new Set((await db.query("select name from test_setup.migrations")).rows.map((r) => r.name));
    const todo = adjustedMigrations().filter((m) => !done.has(m.name));
    for (const m of todo) {
      try {
        await db.query("begin"); await db.query(target.local ? withoutExtensions(m.sql) : m.sql);
        await db.query("insert into test_setup.migrations (name) values ($1)", [m.name]); await db.query("commit");
      } catch (e) {
        await db.query("rollback").catch(() => {});
        await db.query("select cron.unschedule(jobid) from cron.job").catch(() => {});
        console.error(`FAILED: ${m.name}\n  ${e.message}${e.detail ? "\n  " + e.detail : ""}\nThe ones before it stay applied; the ones after it were not tried.`);
        process.exitCode = 1; return;
      }
    }
    await db.query(`begin;${AFTER}\n${passwordSql()}\ncommit;`);
    console.log(`Applied ${todo.length} migrations (${done.size} were already there).`);
    const { rows } = await db.query(checksSql());
    for (const r of rows) { console.log(`${r.result.padEnd(12)} ${r.check}${r.details ? "\n" + r.details : ""}`); if (r.result !== "OK") process.exitCode = 1; }
  } finally { await db.end().catch(() => {}); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--checks")) {
    console.log(`Wrote ${writeChecksFile()}\nOpen the TEST project (ma-byam-test) → SQL Editor, paste the whole file and press Run. Four lines come back; each has to say OK.`);
  } else if (process.argv.includes("--sql-file")) {
    const { file, count } = writeSqlFile(process.argv.find((a) => a.startsWith("--after="))?.slice(8));
    console.log(`Wrote ${count} migrations to ${file}\nOpen the TEST project (ma-byam-test) → SQL Editor, paste the whole file and press Run. It ends with four checks.`);
  } else await applyDirectly();
}

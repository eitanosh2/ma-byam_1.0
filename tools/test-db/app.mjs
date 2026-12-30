// The app or the dashboard, on the test database. The settings live only in the process started here, never in a .env file,
// so the next normal build is the live one again.
//
//   npm run app         the dev server (then "w" for the browser)
//   npm run app:build   a web build in .test-db/web, to look at; never copy it into docs/
//   npm run dashboard   serves docs/admin/ on this computer, at the address it prints
import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { ROOT, outDir, stop, testTarget } from "./target.mjs";

const what = process.argv[2];
const target = testTarget(["anon"]);

if (what === "dashboard") {
  const admin = join(ROOT, "docs", "admin");
  await writeFile(join(admin, "test-db.local.js"), `window.MB_TEST_DB = ${JSON.stringify({ url: target.url, key: target.anon })};\n`, { mode: 0o600 }); // git-ignored
  const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".jpg": "image/jpeg" };
  createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^\/$/, "/index.html");
    try { const body = await readFile(join(admin, path)); res.writeHead(200, { "content-type": types[extname(path)] || "application/octet-stream" }).end(body); } catch { res.writeHead(404).end(); }
  }).listen(8099, "127.0.0.1", () => console.log("Open http://127.0.0.1:8099/?db=test (without ?db=test it is the LIVE dashboard). Its password is in .test-db/dashboard-password.txt. Ctrl+C stops it."));
} else if (what === "start" || what === "build") {
  const env = { ...process.env, EXPO_PUBLIC_DB: "test", EXPO_PUBLIC_TEST_SUPABASE_URL: target.url, EXPO_PUBLIC_TEST_SUPABASE_ANON_KEY: target.anon };
  for (const k of Object.keys(env)) if (k.startsWith("TEST_SUPABASE_")) delete env[k]; // the app's tools have no use for the secret ones
  // --clear: Expo keeps compiled files between runs, and the address is written into them.
  const args = what === "start" ? ["expo", "start", "--clear"] : ["expo", "export", "-p", "web", "--clear", "--output-dir", join(outDir(), "web")];
  spawn("npx", args, { cwd: join(ROOT, "app-native"), env, stdio: "inherit", shell: process.platform === "win32" }).on("exit", (code) => process.exit(code ?? 1));
} else stop("say what to run: start, build or dashboard");

// The optional recovery address and the forgotten password. The rules (codes, tries, limits) are in the database,
// migration 20261231130000_password_recovery.sql; this function sends the emails and sets the new password.
//
// POST { action: "status" }                                  anyone: { ok: true } when emails can be sent, else "off"
// POST { action: "verify_start", email }                     signed in: sends a code to a new address
// POST { action: "verify_finish", code }                     signed in: confirms it
// POST { action: "reset_start", username }                   anyone: always answers the same, whether or not an email went out
// POST { action: "reset_finish", username, code, password }  anyone holding the code
// Answers { ok: true } or { error: "wait" | "email" | "code" | "password" | "send" | "off" | "signin" | "server" }.
//
// Deployed without the JWT check (config.toml): whoever forgot the password has no session. verify_* check the session here.
// Secrets: BREVO_API_KEY, MAIL_FROM (the sender address confirmed at Brevo). Without them every start answers "off".
import { createClient } from "npm:@supabase/supabase-js@2";
import { mailText } from "./texts.ts";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const answer = (body: unknown) => Response.json(body, { headers: CORS });

// The same rules as the app (EMAIL_RE and PASSWORD_RE in format.ts). Change both together.
const EMAIL_RE = /^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[^\s@<>"',;:.]{2,}$/;
const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z0-9!@#$%^&*()_+\-=.,?]{6,20}$/;

type Mail = { code: string; email: string; username: string; lang: string };
async function send(kind: "verify" | "reset", m: Mail): Promise<boolean> {
  const { subject, text, html } = mailText(kind, m.lang, m.username, m.code);
  const res = await fetch(Deno.env.get("BREVO_URL") || "https://api.brevo.com/v3/smtp/email", {
    method: "POST", signal: AbortSignal.timeout(8000), headers: { "api-key": Deno.env.get("BREVO_API_KEY")!, "content-type": "application/json" },
    body: JSON.stringify({ sender: { name: "מה בי״ם", email: Deno.env.get("MAIL_FROM") }, to: [{ email: m.email }], subject, textContent: text, htmlContent: html }),
  }).catch((e) => { console.error("mail:", e?.message); return null; });
  if (res && !res.ok) console.error("mail:", res.status, (await res.text()).slice(0, 300)); // never the address or the code
  return !!res?.ok;
}

async function handle(req: Request): Promise<Response> {
  const body = await req.json().catch(() => null);
  const str = (k: string, max: number) => (typeof body?.[k] === "string" ? body[k].trim().slice(0, max) : "");
  const action = str("action", 20), code = str("code", 20).replace(/\D/g, "");
  const ip = req.headers.get("cf-connecting-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0];
  const off = !Deno.env.get("BREVO_API_KEY") || !Deno.env.get("MAIL_FROM");

  if (action === "status") return answer(off ? { error: "off" } : { ok: true });
  if (action === "verify_start" || action === "verify_finish") {
    const { data: { user } } = await db.auth.getUser((req.headers.get("authorization") || "").replace(/^Bearer /i, ""));
    if (!user) return answer({ error: "signin" });
    if (action === "verify_finish") {
      const { data, error } = await db.rpc("recovery_finish_verify", { p_user: user.id, p_code: code });
      if (error) throw error;
      return answer(data ? { ok: true, email: data } : { error: "code" });
    }
    if (off) return answer({ error: "off" });
    const email = str("email", 255).toLowerCase();
    if (email.length > 254 || !EMAIL_RE.test(email) || email.endsWith("@mahbaim.app")) return answer({ error: "email" });
    const { data, error } = await db.rpc("recovery_start_verify", { p_user: user.id, p_email: email, p_ip: ip });
    if (error) throw error;
    if (!data || data.error) return answer({ error: "wait" });
    return answer(await send("verify", data) ? { ok: true } : { error: "send" });
  }

  if (action === "reset_start") {
    if (off) return answer({ error: "off" });
    const { data, error } = await db.rpc("recovery_start_reset", { p_username: str("username", 40), p_ip: ip });
    if (error) throw error;
    // Sent after the answer, so neither the answer nor its timing says whether this account has an address.
    if (data) { const work = send("reset", data); (globalThis as any).EdgeRuntime?.waitUntil?.(work); }
    return answer({ ok: true });
  }
  if (action === "reset_finish") {
    const password = typeof body?.password === "string" ? body.password : "";
    if (!PASSWORD_RE.test(password)) return answer({ error: "password" });
    const { data: id, error } = await db.rpc("recovery_finish_reset", { p_username: str("username", 40), p_code: code });
    if (error) throw error;
    if (!id) return answer({ error: "code" });
    const { error: failed } = await db.auth.admin.updateUserById(id, { password }); // also ends every open session of the account
    if (failed) throw failed;
    return answer({ ok: true });
  }
  return new Response("bad request", { status: 400, headers: CORS });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return new Response("not found", { status: 404, headers: CORS });
  try { return await handle(req); } catch (e: any) { console.error(e?.message || e); return answer({ error: "server" }); }
});

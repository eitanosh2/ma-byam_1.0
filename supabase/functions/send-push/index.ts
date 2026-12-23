// Sends a push to people's phones (Expo's push service) and browsers (Web Push).
//
// POST { user_ids, kind, params, data: {screen, params}, tag }  — from the database (notify_push); the text is written here, in each person's language
// POST { user_ids, title, body?, data? }                        — a fixed text
//   Both need the header x-push-secret, which lives in the database's Vault (push_secret).
// GET ?vapid=1 — the public key a browser needs to subscribe. The key pair is made here on the first call and kept in push_config.
//
// Who may be disturbed (switches, mutes, quiet hours) was decided by notify_push() before calling this.
// Message text and meeting places stay out of the push unless the person turned previews on. Dead tokens are deleted.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { outsideText } from "./texts.ts";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function vapid() {
  const read = async () => (await db.from("push_config").select("vapid_public, vapid_private").eq("id", 1).maybeSingle()).data;
  const have = await read();
  if (have) return have;
  const k = webpush.generateVAPIDKeys();
  await db.from("push_config").upsert({ id: 1, vapid_public: k.publicKey, vapid_private: k.privateKey }, { onConflict: "id", ignoreDuplicates: true });
  return (await read())!; // two first calls at once: both use the row that won
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method === "GET") {
    if (!new URL(req.url).searchParams.has("vapid")) return new Response("not found", { status: 404, headers: CORS });
    return Response.json({ key: (await vapid()).vapid_public }, { headers: CORS });
  }
  const { data: allowed } = await db.rpc("push_secret_ok", { p_secret: req.headers.get("x-push-secret") || "" });
  if (allowed !== true) return new Response("forbidden", { status: 403 });
  const { user_ids, kind, params, title, body, data, tag } = await req.json();
  if (!Array.isArray(user_ids) || !user_ids.length || !(kind || title)) return new Response("bad request", { status: 400 });

  const [{ data: tokens }, { data: users }, { data: prefs }] = await Promise.all([
    db.from("push_tokens").select("token, user_id, platform, subscription").in("user_id", user_ids),
    db.from("users").select("id, language").in("id", user_ids),
    db.from("notification_prefs").select("user_id, previews").in("user_id", user_ids),
  ]);
  const lang = new Map((users || []).map((u: any) => [u.id, u.language || "he"]));
  const previews = new Map((prefs || []).map((p: any) => [p.user_id, p.previews]));
  const textFor = (id: string) => (kind ? outsideText(kind, params || {}, lang.get(id) || "he", !!previews.get(id)) : { title, body });
  const dead: string[] = []; let sent = 0;

  const phones = (tokens || []).filter((t: any) => t.platform !== "web");
  for (let i = 0; i < phones.length; i += 100) {
    const chunk = phones.slice(i, i + 100);
    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify(chunk.map((t: any) => ({ to: t.token, ...textFor(t.user_id), data, sound: "default", channelId: "default" }))),
    }).catch(() => null);
    const out = await res?.json().catch(() => ({}));
    (out?.data || []).forEach((r: any, j: number) => {
      if (r.status === "ok") sent++;
      else if (r.details?.error === "DeviceNotRegistered") dead.push(chunk[j].token);
      else console.warn("expo:", r.message);
    });
  }

  const browsers = (tokens || []).filter((t: any) => t.platform === "web" && t.subscription);
  if (browsers.length) {
    const keys = await vapid();
    await Promise.all(browsers.map(async (t: any) => {
      try {
        await webpush.sendNotification(t.subscription, JSON.stringify({ ...textFor(t.user_id), data, tag }), {
          vapidDetails: { subject: "https://eitanosh2.github.io/ma-byam_1.0/", publicKey: keys.vapid_public, privateKey: keys.vapid_private }, TTL: 6 * 3600, timeout: 10000 });
        sent++;
      } catch (e: any) {
        if (e?.statusCode === 404 || e?.statusCode === 410) dead.push(t.token); else console.warn("web push:", e?.statusCode || e?.message);
      }
    }));
  }
  if (dead.length) await db.from("push_tokens").delete().in("token", dead);
  return Response.json({ tokens: (tokens || []).length, sent, dropped: dead.length });
});

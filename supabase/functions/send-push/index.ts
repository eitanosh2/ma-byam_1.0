// Sends a push message to people's phones through Expo's push service.
// POST { user_ids: string[], title: string, body?: string, data?: { screen?: string, params?: object } }
// Protected by the secret PUSH_SECRET (header x-push-secret); call it from a database webhook, a cron job or another function.
// Tokens Expo reports as dead (DeviceNotRegistered) are deleted.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.headers.get("x-push-secret") !== Deno.env.get("PUSH_SECRET")) return new Response("forbidden", { status: 403 });
  const { user_ids, title, body, data } = await req.json();
  if (!Array.isArray(user_ids) || !user_ids.length || !title) return new Response("bad request", { status: 400 });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: rows } = await db.from("push_tokens").select("token").in("user_id", user_ids);
  const tokens = (rows || []).map((r: any) => r.token);
  let sent = 0;
  for (let i = 0; i < tokens.length; i += 100) {
    const chunk = tokens.slice(i, i + 100);
    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify(chunk.map((to: string) => ({ to, title, body, data, sound: "default", channelId: "default" }))),
    });
    const out = await res.json().catch(() => ({}));
    (out.data || []).forEach((t: any, j: number) => {
      if (t.status === "ok") sent++;
      else if (t.details?.error === "DeviceNotRegistered") db.from("push_tokens").delete().eq("token", chunk[j]).then(() => {});
    });
  }
  return Response.json({ tokens: tokens.length, sent });
});

// The optional recovery address, the forgotten password and the problem report from the log-in screen. The work is done by the
// Edge Function recover-account and by migration 20261231130000; without them everything here answers "off".
import { Platform } from "react-native";
import { sb, withTimeout } from "./supabase";

export type RecoveryError = "wait" | "email" | "code" | "password" | "send" | "off" | "signin" | "server";
type Answer = { ok: true; email?: string } | { ok?: false; error: RecoveryError };

async function call(body: Record<string, string>): Promise<Answer> {
  try {
    const { data, error } = await withTimeout(sb.functions.invoke("recover-account", { body }), 15000) as any;
    return error || !data ? { error: "server" } : data;
  } catch { return { error: "server" }; }
}

/** Can the server send emails? Asked once; asked again after a "no", so connecting the email service needs no new version of the app. */
let on: Promise<boolean> | null = null;
export function recoveryOn() {
  const asked: Promise<boolean> = on || (on = call({ action: "status" }).then(a => { if (!a.ok) on = null; return !!a.ok; }));
  return asked;
}

export const startVerify = (email: string) => call({ action: "verify_start", email });
export const finishVerify = (code: string) => call({ action: "verify_finish", code });
export const startReset = (username: string) => call({ action: "reset_start", username });
export const finishReset = (username: string, code: string, password: string) => call({ action: "reset_finish", username, code, password });

/** My confirmed address, null for none. undefined: could not be read. */
export async function myRecoveryEmail(): Promise<string | null | undefined> {
  const { data, error } = await sb.rpc("my_recovery_email");
  return error ? undefined : data;
}
export async function removeRecoveryEmail() { return !(await sb.rpc("remove_recovery_email")).error; }

/** `trouble`: where it got stuck, for the team. Never a password or a code. */
export async function sendSigninReport(username: string, body: string, reply: string, trouble: string) {
  const device = Platform.OS === "web" && typeof navigator !== "undefined" ? navigator.userAgent : `${Platform.OS} ${Platform.Version}`;
  try {
    const { error } = await withTimeout(sb.rpc("send_signin_report", { p_username: username, p_body: body, p_reply_to: reply || null, p_device: `[${trouble}] ${device}`.slice(0, 200) })) as any;
    return !error;
  } catch { return false; }
}

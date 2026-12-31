// The check that whoever signs up is a person: Cloudflare Turnstile, verified by Supabase Auth ("Bot and Abuse Protection").
// Off while the key is null. The key is public. Order when turning it on (HANDOFF): publish the app with the key first, and only then
// switch it on in Supabase, because from that moment every sign-up and log-in without a token is refused.
import { useCallback, useRef } from "react";

export const TURNSTILE_SITE_KEY: string | null = null;
export const TURNSTILE_JS = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/** One token for one request, or undefined when the check is off or gave none in time (the server then decides). */
export type BotCheckRef = { token: () => Promise<string | undefined> };
const WAIT_MS = 20000; // it may ask the person to tick a box

/** Holds the newest token and whoever waits for one. `renew` asks the widget for another: each works once. */
export function useTokens(renew: () => void) {
  const have = useRef<string | undefined>(undefined), waiting = useRef<((v?: string) => void) | null>(null), failed = useRef(false);
  const renewRef = useRef(renew); renewRef.current = renew;
  const give = useCallback((v?: string) => {
    failed.current = false;
    if (v && waiting.current) { const w = waiting.current; waiting.current = null; w(v); renewRef.current(); }
    else have.current = v;
  }, []);
  /** The widget could not load or gave up: nobody should wait for it. */
  const fail = useCallback(() => { failed.current = true; have.current = undefined; waiting.current?.(undefined); waiting.current = null; }, []);
  const token = useCallback(async () => {
    if (!TURNSTILE_SITE_KEY) return undefined;
    if (have.current) { const v = have.current; have.current = undefined; renewRef.current(); return v; }
    if (failed.current) return undefined;
    return new Promise<string | undefined>(done => {
      const timer = setTimeout(() => { waiting.current = null; done(undefined); }, WAIT_MS);
      waiting.current = v => { clearTimeout(timer); done(v); };
    });
  }, []);
  return { give, fail, token };
}

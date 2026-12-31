// WEB implementation of the bot check (lib/botCheck.ts). Takes no room unless Cloudflare wants the person to press something.
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { S } from "@/lib/app";
import { TURNSTILE_JS, TURNSTILE_SITE_KEY, useTokens, type BotCheckRef } from "@/lib/botCheck";

let script: Promise<any> | null = null;
const load = () => script || (script = new Promise((ok, no) => {
  const el = document.createElement("script"); el.src = TURNSTILE_JS; el.async = true;
  el.onload = () => ok((window as any).turnstile); el.onerror = () => { script = null; no(new Error("turnstile")); };
  document.head.appendChild(el);
}));

export const BotCheck = forwardRef<BotCheckRef>((_, ref) => {
  const host = useRef<HTMLDivElement | null>(null), id = useRef<string | null>(null);
  const { give, fail, token } = useTokens(() => { if (id.current) (window as any).turnstile?.reset(id.current); });
  useImperativeHandle(ref, () => ({ token }), [token]);
  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let gone = false;
    load().then(ts => {
      if (gone || !host.current) return;
      id.current = ts.render(host.current, { sitekey: TURNSTILE_SITE_KEY, appearance: "interaction-only", language: S.lang,
        callback: give, "expired-callback": () => give(undefined), "error-callback": () => { fail(); return true; } });
    }).catch(fail);
    return () => { gone = true; if (id.current) (window as any).turnstile?.remove(id.current); id.current = null; };
  }, [give, fail]);
  return TURNSTILE_SITE_KEY ? <div ref={host} style={{ display: "flex", justifyContent: "center" }} /> : null;
});
BotCheck.displayName = "BotCheck";

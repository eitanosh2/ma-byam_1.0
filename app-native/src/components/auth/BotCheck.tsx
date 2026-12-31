// DEVICE implementation of the bot check (lib/botCheck.ts): the same widget inside a WebView, with the project's own site as the
// page origin (the widget works only on the host names listed for it at Cloudflare). One point high unless the person has to press something.
import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview";
import { S } from "@/lib/app";
import { TURNSTILE_JS, TURNSTILE_SITE_KEY, useTokens, type BotCheckRef } from "@/lib/botCheck";

const WV = WebView as any; // its props are typed as never under this React version, as in ActivityMap.tsx
const PAGE_ORIGIN = "https://eitanosh2.github.io/ma-byam_1.0/";
const html = (key: string, lang: string) => `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;background:transparent}#w{display:flex;justify-content:center}</style></head><body><div id="w"></div>
<script>
var post=function(o){window.ReactNativeWebView.postMessage(JSON.stringify(o))}, id=null;
function start(){ id=turnstile.render("#w",{sitekey:${JSON.stringify(key)},appearance:"interaction-only",language:${JSON.stringify(lang)},
  callback:function(t){post({t:"token",v:t})},"expired-callback":function(){post({t:"expired"})},"error-callback":function(){post({t:"fail"});return true},
  "before-interactive-callback":function(){post({t:"show"})},"after-interactive-callback":function(){post({t:"hide"})}}); }
function renew(){ if(id!==null) turnstile.reset(id); }
</script><script src="${TURNSTILE_JS}" onload="start()" onerror="post({t:'fail'})"></script></body></html>`;

export const BotCheck = forwardRef<BotCheckRef>((_, ref) => {
  const web = useRef<any>(null);
  const [open, setOpen] = useState(false);
  const { give, fail, token } = useTokens(() => web.current?.injectJavaScript("renew();true;"));
  useImperativeHandle(ref, () => ({ token }), [token]);
  const source = useMemo(() => ({ html: html(TURNSTILE_SITE_KEY || "", S.lang), baseUrl: PAGE_ORIGIN }), []);
  if (!TURNSTILE_SITE_KEY) return null;
  return (
    <View style={{ height: open ? 72 : 1 }}>
      <WV ref={web} source={source} originWhitelist={["*"]} javaScriptEnabled domStorageEnabled scrollEnabled={false} style={{ backgroundColor: "transparent" }}
        onError={fail} onMessage={(e: any) => {
          let m: any; try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
          if (m.t === "token") give(m.v); else if (m.t === "expired") give(undefined); else if (m.t === "fail") fail();
          else setOpen(m.t === "show");
        }} />
    </View>
  );
});
BotCheck.displayName = "BotCheck";

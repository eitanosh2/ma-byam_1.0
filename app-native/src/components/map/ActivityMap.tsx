// DEVICE implementation (iOS / Android): the same Leaflet map as the web twin (ActivityMap.web.tsx), drawn inside a
// WebView, so the phone and the browser show one map with one look — OpenStreetMap tiles, the same pins, circle and line.
// Native map SDKs were dropped: Google's needs a key outside Expo Go, OSM refuses tile requests from a native app with no
// browser identity, and CARTO now stamps "API key required" over its tiles. Inside a WebView the tiles are fetched by a
// real browser engine, with the project's own site as the page origin.
// If the WebView fails, the caller's `fallback` (venue list + directions link) is shown.
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview";

// react-native-webview 14 types its props as never under this React version; the props used here are its documented ones.
const WV = WebView as any;
import { type ActivityMapProps, JERUSALEM, OSM_TILES, USER_BLUE } from "./types";

const PAGE_ORIGIN = "https://noarappproject.github.io/ma-byam_1.0/";

const html = (interactive: boolean) => `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>html,body,#m{margin:0;height:100%;background:#FFF9E0}.leaflet-control-attribution{font-size:10px}</style>
</head><body><div id="m"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
(function(){
  var post = function(o){ window.ReactNativeWebView.postMessage(JSON.stringify(o)); };
  if (!window.L) { post({type:"fail"}); return; }
  var BLUE = ${JSON.stringify(USER_BLUE)};
  var m = L.map("m", ${JSON.stringify(interactive
    ? { minZoom: 3, zoomControl: false }
    : { minZoom: 3, zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false, tap: false })})
    .setView(${JSON.stringify(JERUSALEM)}, 12);
  m.attributionControl.setPrefix(false);
  ${interactive ? 'L.control.zoom({ position: "bottomleft" }).addTo(m);' : ""}
  L.tileLayer(${JSON.stringify(OSM_TILES)}, { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(m);
  var g = L.layerGroup().addTo(m);
  m.on("click", function(e){ post({type:"map", lat:e.latlng.lat, lng:e.latlng.lng}); });
  var lastFit = "", lastFly = 0;
  var pin = function(color, count){
    return '<div style="width:32px;height:32px;border-radius:50%;background:'+color+';border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.4);display:grid;place-items:center;color:#fff;font:800 13px/1 system-ui,sans-serif">'+(count>1?count:"")+'</div>';
  };
  window.mbRender = function(p){
    g.clearLayers();
    p.pins.forEach(function(x){
      var mk = L.marker([x.lat, x.lng], { icon: L.divIcon({ className:"", html: pin(x.color, x.count), iconSize:[32,32], iconAnchor:[16,16] }), interactive: p.tappable }).addTo(g);
      if (p.tappable) mk.on("click", function(e){ L.DomEvent.stopPropagation(e); post({type:"pin", key:x.key}); });
    });
    var u = p.userLoc;
    if (u) {
      if (u.acc && u.acc < 1500) L.circle([u.lat,u.lng], { radius:u.acc, color:BLUE, weight:1, fillOpacity:.1, interactive:false }).addTo(g);
      L.circleMarker([u.lat,u.lng], { radius:8, color:"#fff", weight:3, fillColor:BLUE, fillOpacity:1, interactive:false }).addTo(g);
      if (p.line && p.pins[0]) L.polyline([[u.lat,u.lng],[p.pins[0].lat,p.pins[0].lng]], { color:BLUE, weight:3, dashArray:"2 8", lineCap:"round", interactive:false }).addTo(g);
    }
    if (p.anchor) L.marker([p.anchor.lat,p.anchor.lng], { interactive:false, icon: L.divIcon({ className:"", iconSize:[32,32], iconAnchor:[16,16],
      html:'<div style="width:32px;height:32px;border-radius:50%;background:#14120B;border:3px solid #fff;display:grid;place-items:center"><div style="width:10px;height:10px;border-radius:50%;background:#fff"></div></div>' }) }).addTo(g);
    var circle = null;
    if (p.circle) circle = L.circle([p.circle.lat,p.circle.lng], { radius:p.circle.radiusKm*1000, color:BLUE, weight:1.5, fillOpacity:.05, interactive:false }).addTo(g);
    m.invalidateSize();
    if (lastFit !== p.fitKey) {
      lastFit = p.fitKey;
      var pad = p.padding == null ? 40 : p.padding;
      if (p.fitCircle && circle) m.fitBounds(circle.getBounds(), { padding:[24,24] });
      else if (p.fitPoints && p.fitPoints.length > 1) m.fitBounds(p.fitPoints, { padding:[pad,pad], maxZoom: p.maxZoom || 15 });
      else if (p.fitPoints && p.fitPoints.length === 1) m.setView(p.fitPoints[0], p.maxZoom || 15);
    }
    var f = p.flyTo;
    if (f && f.nonce !== lastFly) { lastFly = f.nonce; m.flyTo([f.lat,f.lng], Math.max(m.getZoom(), f.zoom)); }
  };
  window.addEventListener("resize", function(){ m.invalidateSize(); });
  post({type:"ready"});
})();
</script></body></html>`;

export default function ActivityMap(p: ActivityMapProps) {
  const web = useRef<any>(null);
  const ready = useRef(false);
  const cb = useRef(p);
  cb.current = p;
  const [failed, setFailed] = useState(false);
  const interactive = p.interactive !== false;
  const [page] = useState(() => html(interactive));

  const state = JSON.stringify({
    pins: p.pins, userLoc: p.userLoc ?? null, anchor: p.anchor ?? null, circle: p.circle ?? null, line: !!p.line,
    tappable: !!p.onPinPress, fitKey: p.fitKey, fitPoints: p.fitPoints ?? null, fitCircle: !!p.fitCircle,
    maxZoom: p.maxZoom ?? null, padding: p.padding ?? null, flyTo: p.flyTo ?? null,
  });
  const push = () => { if (ready.current) web.current?.injectJavaScript(`window.mbRender && window.mbRender(${state}); true;`); };
  useEffect(push, [state]);

  if (failed) return <>{p.fallback ?? null}</>;
  return (
    <View style={{ flex: 1, minHeight: 100, overflow: "hidden" }} accessibilityLabel={p.accessibilityLabel}>
      <WV
        ref={web}
        source={{ html: page, baseUrl: PAGE_ORIGIN }}
        originWhitelist={["*"]}
        javaScriptEnabled
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
        style={{ flex: 1, backgroundColor: "#FFF9E0" }}
        onMessage={(e: any) => {
          let msg: any;
          try { msg = JSON.parse(e.nativeEvent.data); } catch { return; }
          if (msg.type === "ready") { ready.current = true; push(); }
          else if (msg.type === "pin") cb.current.onPinPress?.(msg.key);
          else if (msg.type === "map") cb.current.onMapPress?.(typeof msg.lat === "number" ? { lat: msg.lat, lng: msg.lng } : undefined);
          else if (msg.type === "fail") setFailed(true);
        }}
        onError={() => setFailed(true)}
        // Links (the attribution) open outside the map, never inside it.
        onShouldStartLoadWithRequest={(r: any) => r.url === "about:blank" || r.url.startsWith(PAGE_ORIGIN) || r.url.startsWith("data:")}
      />
    </View>
  );
}

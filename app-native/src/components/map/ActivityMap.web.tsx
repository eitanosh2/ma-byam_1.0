// WEB implementation: Leaflet + OpenStreetMap tiles into a plain DOM node (react-native-web allows DOM in .web files).
// The native twin is ActivityMap.tsx (the same Leaflet map inside a WebView).
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { type ActivityMapProps, JERUSALEM, OSM_TILES, USER_BLUE } from "./types";

const pinHtml = (color: string, count?: number) =>
  `<div style="width:32px;height:32px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.4);display:grid;place-items:center;color:#fff;font:800 13px/1 system-ui,sans-serif">${count && count > 1 ? count : ""}</div>`;

export default function ActivityMap(p: ActivityMapProps) {
  const host = useRef<HTMLDivElement | null>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const cb = useRef(p);
  cb.current = p;
  const [failed, setFailed] = useState(false);
  const lastFit = useRef("");
  const lastFly = useRef(0);

  useEffect(() => {
    if (!host.current) return;
    let raf = 0;
    try {
      const m = L.map(host.current, {
        minZoom: 3, zoomControl: false, attributionControl: true,
        ...(p.interactive === false ? { dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false } : {}),
      } as any).setView(JERUSALEM, 12);
      m.attributionControl.setPrefix(false);
      if (p.interactive !== false) L.control.zoom({ position: "bottomleft" }).addTo(m);
      L.tileLayer(OSM_TILES, { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(m);
      layer.current = L.layerGroup().addTo(m);
      m.on("click", (e: any) => cb.current.onMapPress?.(e?.latlng ? { lat: e.latlng.lat, lng: e.latlng.lng } : undefined));
      map.current = m;
      raf = requestAnimationFrame(() => { if (map.current === m) m.invalidateSize(); });
    } catch { setFailed(true); }
    return () => { cancelAnimationFrame(raf); map.current?.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sig = JSON.stringify([p.pins, p.userLoc, p.anchor, p.circle, p.line]);
  useEffect(() => {
    const m = map.current, g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    for (const pin of p.pins) {
      const mk = L.marker([pin.lat, pin.lng], {
        icon: L.divIcon({ className: "", html: pinHtml(pin.color, pin.count), iconSize: [32, 32], iconAnchor: [16, 16] }),
        interactive: !!p.onPinPress,
      }).addTo(g);
      if (p.onPinPress) mk.on("click", (e: any) => { L.DomEvent.stopPropagation(e); cb.current.onPinPress?.(pin.key); });
    }
    const u = p.userLoc;
    if (u) {
      if (u.acc && u.acc < 1500) L.circle([u.lat, u.lng], { radius: u.acc, color: USER_BLUE, weight: 1, fillOpacity: 0.1, interactive: false }).addTo(g);
      L.circleMarker([u.lat, u.lng], { radius: 8, color: "#fff", weight: 3, fillColor: USER_BLUE, fillOpacity: 1, interactive: false }).addTo(g);
      if (p.line && p.pins[0]) L.polyline([[u.lat, u.lng], [p.pins[0].lat, p.pins[0].lng]], { color: USER_BLUE, weight: 3, dashArray: "2 8", lineCap: "round", interactive: false }).addTo(g);
    }
    if (p.anchor) {
      L.marker([p.anchor.lat, p.anchor.lng], {
        icon: L.divIcon({ className: "", iconSize: [32, 32], iconAnchor: [16, 16],
          html: `<div style="width:32px;height:32px;border-radius:50%;background:#14120B;border:3px solid #fff;display:grid;place-items:center"><div style="width:10px;height:10px;border-radius:50%;background:#fff"></div></div>` }),
        interactive: false,
      }).addTo(g);
    }
    let circle: L.Circle | null = null;
    if (p.circle) circle = L.circle([p.circle.lat, p.circle.lng], { radius: p.circle.radiusKm * 1000, color: USER_BLUE, weight: 1.5, fillOpacity: 0.05, interactive: false }).addTo(g);
    m.invalidateSize();
    if (lastFit.current !== p.fitKey) {
      lastFit.current = p.fitKey;
      const pad = p.padding ?? 40;
      if (p.fitCircle && circle) m.fitBounds(circle.getBounds(), { padding: [24, 24] });
      else if (p.fitPoints && p.fitPoints.length > 1) m.fitBounds(p.fitPoints, { padding: [pad, pad], maxZoom: p.maxZoom ?? 15 });
      else if (p.fitPoints && p.fitPoints.length === 1) m.setView(p.fitPoints[0], p.maxZoom ?? 15);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, p.fitKey]);

  useEffect(() => {
    const f = p.flyTo;
    if (f && map.current && f.nonce !== lastFly.current) { lastFly.current = f.nonce; map.current.flyTo([f.lat, f.lng], Math.max(map.current.getZoom(), f.zoom)); }
  }, [p.flyTo]);

  if (failed) return <>{p.fallback ?? null}</>;
  return (
    <View style={{ flex: 1, minHeight: 100 }} accessibilityLabel={p.accessibilityLabel}>
      <div ref={host} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, direction: "ltr", background: "#FFF9E0" }} />
    </View>
  );
}

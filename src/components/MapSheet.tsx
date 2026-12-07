import { useEffect, useRef } from "react";
import type L from "leaflet";
import { S, useApp, L as getT, isRtl, notify, requestLocation, distanceText, activityById } from "@/lib/app";
import { hasCoords } from "@/lib/format";
import { Icon } from "@/components/shared/Svg";
import { LF, baseTiles, addUserDot, pinIcon } from "@/components/map/leaflet";

export const openMapSheet = (id: string | null) => {
  const a = activityById(id);
  if (!a || !hasCoords(a)) return;
  S.mapSheetId = id; notify();
};
export const closeMapSheet = () => { S.mapSheetId = null; notify(); };

/** Full-screen map of one activity: pin, the user's dot, a dashed line between them, Google Maps directions. */
export default function MapSheet() {
  useApp();
  const id = S.mapSheetId;
  const a = activityById(id);
  const host = useRef<HTMLDivElement>(null);
  const t = getT();
  const loc = S.userLoc;

  useEffect(() => {
    if (!a || !host.current) return;
    const m: L.Map = LF.map(host.current, { minZoom: 7 }).setView([a.lat, a.lng], 15);
    baseTiles(m);
    LF.marker([a.lat, a.lng], { icon: pinIcon(a), interactive: false }).addTo(m);
    const layer = LF.layerGroup().addTo(m);
    addUserDot(layer, loc);
    if (loc) {
      LF.polyline([[loc.lat, loc.lng], [a.lat, a.lng]], { color: "#1F6FEB", weight: 3, dashArray: "2 8", lineCap: "round", interactive: false }).addTo(layer);
      m.fitBounds([[a.lat, a.lng], [loc.lat, loc.lng]], { padding: [60, 60], maxZoom: 16 });
    }
    requestAnimationFrame(() => m.invalidateSize());
    return () => { m.remove(); };
  }, [a?.id, loc?.lat, loc?.lng]);

  // Escape closes the map first and leaves the activity open (capture phase, like the legacy).
  useEffect(() => {
    if (!id) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { closeMapSheet(); e.stopImmediatePropagation(); } };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [id]);

  if (!a) return null;
  const d = distanceText(a);
  const nav = `https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lng}`;
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[140] flex flex-col bg-background">
      <div className="absolute start-3 z-[600]" style={{ top: "calc(12px + env(safe-area-inset-top))" }}>
        <button type="button" aria-label={t.mapClose} onClick={closeMapSheet}
          className="grid size-11 place-items-center rounded-full bg-[hsl(50_100%_96%/0.93)] text-[#111] shadow-lg backdrop-blur">
          <Icon name={isRtl() ? "chevronBack" : "chevron"} />
        </button>
      </div>
      <div ref={host} className="min-h-0 flex-1 [direction:ltr]" />
      <div className="relative z-[600] flex flex-col gap-2 rounded-t-[22px] border-t-[1.5px] border-ink bg-card px-[18px] pt-4"
        style={{ paddingBottom: "calc(18px + env(safe-area-inset-bottom))" }}>
        <span className="font-display text-xs font-bold text-ink-faint">{t.categories[a.category] || a.category}</span>
        <h2 className="display display-md">{a.title}</h2>
        <p className="m-0 flex items-center gap-1.5 text-[13.5px] text-ink-soft"><Icon name="pin" size="sm" /><span>{[a.location_name, a.neighborhood].filter(Boolean).join(" · ")}</span></p>
        <p className="m-0 text-sm text-ink-soft">
          {d ? <b className="font-display text-xl font-extrabold text-primary">{t.distAway(d)}</b>
            : S.locStatus === "denied" ? t.locDenied : S.locStatus === "asking" ? t.locAsking : t.mapNoDistance}
        </p>
        <div className="mt-1 flex flex-wrap justify-end gap-2">
          {!(S.userLoc || S.locStatus === "denied" || S.locStatus === "asking") && (
            <button type="button" onClick={requestLocation} className="rounded-full px-2.5 py-1.5 font-display text-[13px] font-bold text-ink-soft">{t.mapShowDistance}</button>)}
          <a href={nav} target="_blank" rel="noopener" className="inline-flex items-center rounded-full bg-primary px-4 py-2 font-display text-[13px] font-bold text-primary-foreground no-underline">{t.mapNavigate}</a>
        </div>
      </div>
    </div>
  );
}
